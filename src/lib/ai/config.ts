import "server-only";
import { GoogleGenAI } from "@google/genai";
import { getGeminiEnv } from "@/lib/env/server";
import { AiServiceError } from "./errors";

export const DEFAULT_GEMINI_MODEL = "gemini-helium";
export const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-4-hydrogen";
export const DEFAULT_GEMINI_EMBEDDING_MODEL = "gemini-embedding-2";
export const DEFAULT_GEMINI_EMBEDDING_DIMENSIONS = 768;

export const AI_LIMITS = {
  generationAttemptTimeoutMs: 22_000,
  generationOverallDeadlineMs: 45_000,
  embeddingAttemptTimeoutMs: 10_000,
  maxTransientRetries: 1,
  maxInvalidOutputRetries: 1,
  maxTextFieldChars: 2_500,
  maxEmbeddingInputChars: 3_500,
  /**
   * Best-effort single-instance in-memory throttle per authenticated user.
   * NOT a durable distributed rate limiter (serverless cold starts reset memory).
   */
  userWindowMs: 60_000,
  userMaxRequestsPerWindow: 10,
} as const;

export interface ResolvedGeminiConfig {
  apiKey: string;
  primaryModel: string;
  fallbackModel: string | null;
  embeddingModel: string;
  embeddingDimensions: number;
}

export function normalizeModelId(raw: string): string {
  return raw.trim().replace(/^models\//i, "");
}

export function getResolvedGeminiConfig(): ResolvedGeminiConfig {
  try {
    const env = getGeminiEnv();
    const primaryModel = normalizeModelId(
      env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL
    );
    const rawFallback = env.GEMINI_FALLBACK_MODEL
      ? normalizeModelId(env.GEMINI_FALLBACK_MODEL)
      : DEFAULT_GEMINI_FALLBACK_MODEL;
    const fallbackModel =
      rawFallback && rawFallback !== primaryModel ? rawFallback : null;

    const embeddingModel = normalizeModelId(
      env.GEMINI_EMBEDDING_MODEL || DEFAULT_GEMINI_EMBEDDING_MODEL
    );
    const embeddingDimensions = env.GEMINI_EMBEDDING_DIMENSIONS || DEFAULT_GEMINI_EMBEDDING_DIMENSIONS;

    if (embeddingDimensions !== DEFAULT_GEMINI_EMBEDDING_DIMENSIONS) {
      throw new AiServiceError({
        code: "bad_request",
        message: `Configured GEMINI_EMBEDDING_DIMENSIONS=${embeddingDimensions} does not match deployed pgvector vector(${DEFAULT_GEMINI_EMBEDDING_DIMENSIONS}).`,
        userMessage:
          "AI embedding configuration does not match the database schema.",
      });
    }

    return {
      apiKey: env.GEMINI_API_KEY,
      primaryModel,
      fallbackModel,
      embeddingModel,
      embeddingDimensions,
    };
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw new AiServiceError({
      code: "not_configured",
      message: "Gemini API environment configuration is missing or invalid.",
      userMessage:
        "AI recommendations are not configured in this environment. Manual marketplace features remain available.",
      cause: err,
    });
  }
}

export function getConfiguredEmbeddingModelId(): string {
  const raw = process.env.GEMINI_EMBEDDING_MODEL?.trim();
  return normalizeModelId(raw || DEFAULT_GEMINI_EMBEDDING_MODEL);
}

let cachedClientKey: string | null = null;
let cachedClient: GoogleGenAI | null = null;

/**
 * Lazily instantiates the server-only Gemini SDK client so missing credentials
 * never break builds, startup, authentication, or manual marketplace browsing.
 */
export function getGeminiClient(): {
  client: GoogleGenAI;
  config: ResolvedGeminiConfig;
} {
  const config = getResolvedGeminiConfig();
  if (!cachedClient || cachedClientKey !== config.apiKey) {
    cachedClient = new GoogleGenAI({ apiKey: config.apiKey });
    cachedClientKey = config.apiKey;
  }
  return { client: cachedClient, config };
}

/**
 * Best-effort per-user request throttling in server memory.
 * Documented limitation: resets on cold starts and is per-instance in serverless deployments.
 */
const userRequestBuckets = new Map<string, number[]>();

export function assertUserAiRateLimit(userId: string): void {
  const now = Date.now();
  const windowStart = now - AI_LIMITS.userWindowMs;
  const existing = userRequestBuckets.get(userId) ?? [];
  const recent = existing.filter((ts) => ts > windowStart);

  if (recent.length >= AI_LIMITS.userMaxRequestsPerWindow) {
    userRequestBuckets.set(userId, recent);
    throw new AiServiceError({
      code: "rate_limited",
      message: "User exceeded in-memory AI request throttle.",
      userMessage:
        "You have run several AI analyses in the past minute. Please wait a moment before trying again.",
      retryable: false,
      fallbackEligible: false,
    });
  }

  recent.push(now);
  userRequestBuckets.set(userId, recent);

  // Light housekeeping to keep map bounded on long-lived servers.
  if (userRequestBuckets.size > 500) {
    for (const [key, timestamps] of userRequestBuckets.entries()) {
      const pruned = timestamps.filter((ts) => ts > windowStart);
      if (pruned.length === 0) userRequestBuckets.delete(key);
      else userRequestBuckets.set(key, pruned);
    }
  }
}

export function resetUserAiRateLimitForTests(): void {
  userRequestBuckets.clear();
}
