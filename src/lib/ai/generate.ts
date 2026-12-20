import "server-only";
import type { Schema } from "@google/genai";
import type { z } from "zod";
import { AI_LIMITS, getGeminiClient, type ResolvedGeminiConfig } from "./config";
import {
  AiServiceError,
  classifyGeminiError,
  logSanitizedAiError,
} from "./errors";

export interface RawGenerationResult {
  text: string;
  finishReason: string | null;
  modelVersion: string | null;
}

export interface StructuredGenerationOptions<T> {
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
  zodSchema: z.ZodType<T>;
  temperature?: number;
  maxOutputTokens?: number;
  thinkingLevel?: "MINIMAL" | "LOW" | "MEDIUM";
  operation?: string;
  /** Optional injection point for deterministic unit tests (no live API calls). */
  provider?: {
    config: Pick<ResolvedGeminiConfig, "primaryModel" | "fallbackModel">;
    callModel: (params: {
      model: string;
      systemInstruction: string;
      prompt: string;
      responseSchema: Schema;
      temperature: number;
      maxOutputTokens: number;
      thinkingLevel: "MINIMAL" | "LOW" | "MEDIUM";
      signal: AbortSignal;
    }) => Promise<RawGenerationResult>;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
  };
}

export interface StructuredGenerationSuccess<T> {
  data: T;
  modelUsed: string;
  attempts: number;
  usedFallback: boolean;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function computeBackoffMs(attemptIndex: number, retryAfterMs: number | null): number {
  if (retryAfterMs !== null && retryAfterMs >= 0) {
    return Math.min(retryAfterMs, 5_000);
  }
  const base = 600 * 2 ** attemptIndex;
  const jitter = Math.floor(Math.random() * 250);
  return Math.min(base + jitter, 3_500);
}

function parseAndValidate<T>(
  raw: RawGenerationResult,
  zodSchema: z.ZodType<T>
): T {
  const finishReason = (raw.finishReason ?? "").toUpperCase();
  if (finishReason === "MAX_TOKENS") {
    throw new AiServiceError({
      code: "invalid_output",
      message: "AI response was truncated (finishReason=MAX_TOKENS).",
      userMessage:
        "The AI response was incomplete. Please try again with slightly shorter context.",
      retryable: false,
      fallbackEligible: false,
    });
  }
  if (
    finishReason &&
    finishReason !== "STOP" &&
    finishReason !== "FINISH_REASON_UNSPECIFIED"
  ) {
    throw new AiServiceError({
      code: "invalid_output",
      message: `AI response blocked or incomplete (finishReason=${finishReason}).`,
      userMessage:
        "The AI service could not generate recommendations for this input. Try revising the description.",
      retryable: false,
      fallbackEligible: false,
    });
  }

  const trimmed = (raw.text ?? "").trim();
  if (!trimmed) {
    throw new AiServiceError({
      code: "invalid_output",
      message: "AI returned an empty response body.",
      userMessage:
        "The AI service returned an empty response. Please try again.",
      retryable: false,
      fallbackEligible: true,
    });
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(trimmed);
  } catch (err) {
    throw new AiServiceError({
      code: "invalid_output",
      message: `AI returned malformed JSON: ${err instanceof Error ? err.message : "parse error"}`,
      userMessage:
        "The AI response could not be validated. Please try again shortly.",
      retryable: false,
      fallbackEligible: false,
      cause: err,
    });
  }

  const validated = zodSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiServiceError({
      code: "invalid_output",
      message: `AI response failed schema validation (${validated.error.issues.length} issue(s)).`,
      userMessage:
        "The AI response did not meet quality validation checks. Please try again.",
      retryable: false,
      fallbackEligible: false,
      cause: validated.error,
    });
  }

  return validated.data;
}

async function runWithTimeout<R>(
  ms: number,
  fn: (signal: AbortSignal) => Promise<R>
): Promise<R> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(
        new AiServiceError({
          code: "timeout",
          message: `Request exceeded timeout of ${ms}ms.`,
          userMessage:
            "The AI service took too long to respond. Please try again shortly.",
          retryable: false,
          fallbackEligible: true,
        })
      );
    }, ms);
  });

  try {
    return await Promise.race([fn(controller.signal), timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Generates strictly schema-validated structured JSON from Gemini using:
 * - Primary model (`GEMINI_MODEL`) + single fallback (`GEMINI_FALLBACK_MODEL`)
 * - `thinkingConfig: { thinkingLevel: "LOW" }` (never deprecated `thinkingBudget`)
 * - Per-attempt abort timeout + overall request deadline
 * - Bounded transient retry with exponential backoff + jitter
 * - At most 1 controlled repair retry for invalid structured output
 */
export async function generateStructuredJson<T>(
  options: StructuredGenerationOptions<T>
): Promise<StructuredGenerationSuccess<T>> {
  const now = options.provider?.now ?? Date.now;
  const sleep = options.provider?.sleep ?? defaultSleep;
  const deadline = now() + AI_LIMITS.generationOverallDeadlineMs;

  let config: Pick<ResolvedGeminiConfig, "primaryModel" | "fallbackModel">;
  let callModel: NonNullable<StructuredGenerationOptions<T>["provider"]>["callModel"];

  if (options.provider) {
    config = options.provider.config;
    callModel = options.provider.callModel;
  } else {
    const initialized = getGeminiClient();
    config = initialized.config;
    callModel = async ({
      model,
      systemInstruction,
      prompt,
      responseSchema,
      temperature,
      maxOutputTokens,
      thinkingLevel,
      signal,
    }) => {
      const response = await initialized.client.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: thinkingLevel as never },
          responseMimeType: "application/json",
          responseSchema,
          temperature,
          maxOutputTokens,
          abortSignal: signal,
        },
      });
      return {
        text: response.text ?? "",
        finishReason: response.candidates?.[0]?.finishReason ?? null,
        modelVersion: response.modelVersion ?? model,
      };
    };
  }

  const temperature = options.temperature ?? 0.25;
  const maxOutputTokens = options.maxOutputTokens ?? 3072;
  const thinkingLevel = options.thinkingLevel ?? "LOW";

  const modelsToTry = [config.primaryModel];
  if (config.fallbackModel && config.fallbackModel !== config.primaryModel) {
    modelsToTry.push(config.fallbackModel);
  }

  let attempts = 0;
  let invalidOutputRetriesUsed = 0;
  let lastError: AiServiceError | null = null;

  for (let modelIndex = 0; modelIndex < modelsToTry.length; modelIndex++) {
    const model = modelsToTry[modelIndex];
    const usedFallback = modelIndex > 0;
    let promptForAttempt = options.prompt;

    for (
      let transientAttempt = 0;
      transientAttempt <= AI_LIMITS.maxTransientRetries;
      transientAttempt++
    ) {
      const remainingMs = deadline - now();
      if (remainingMs <= 500) {
        throw (
          lastError ??
          new AiServiceError({
            code: "timeout",
            message: "AI request exceeded overall deadline.",
            userMessage:
              "The AI service took too long to respond. Please try again shortly.",
          })
        );
      }

      const attemptTimeoutMs = Math.min(
        AI_LIMITS.generationAttemptTimeoutMs,
        remainingMs
      );
      attempts += 1;

      try {
        const raw = await runWithTimeout(attemptTimeoutMs, (signal) =>
          callModel({
            model,
            systemInstruction: options.systemInstruction,
            prompt: promptForAttempt,
            responseSchema: options.responseSchema,
            temperature,
            maxOutputTokens,
            thinkingLevel,
            signal,
          })
        );

        const data = parseAndValidate(raw, options.zodSchema);
        return {
          data,
          modelUsed: raw.modelVersion || model,
          attempts,
          usedFallback,
        };
      } catch (err) {
        const classified = classifyGeminiError(err, {
          model,
          operation: options.operation ?? "generateStructuredJson",
        });
        lastError = classified;

        // Fail fast on permanent errors (auth, bad request, daily quota exhaustion).
        if (
          classified.code === "auth" ||
          classified.code === "bad_request" ||
          classified.code === "quota_exhausted" ||
          classified.code === "not_configured"
        ) {
          logSanitizedAiError("error", "permanent failure", classified);
          throw classified;
        }

        // At most one controlled repair attempt for invalid structured output.
        if (classified.code === "invalid_output") {
          if (invalidOutputRetriesUsed < AI_LIMITS.maxInvalidOutputRetries) {
            invalidOutputRetriesUsed += 1;
            promptForAttempt = `${options.prompt}\n\nIMPORTANT: Your previous response could not be validated against the required JSON schema. Return ONLY complete, valid JSON strictly matching all required fields and bounds.`;
            continue;
          }
          if (classified.fallbackEligible && modelIndex < modelsToTry.length - 1) {
            break;
          }
          throw classified;
        }

        // Transient retry within bounded retry count and overall deadline.
        if (
          classified.retryable &&
          transientAttempt < AI_LIMITS.maxTransientRetries
        ) {
          const delay = computeBackoffMs(
            transientAttempt,
            classified.retryAfterMs
          );
          if (deadline - now() > delay + 1_500) {
            await sleep(delay);
            continue;
          }
        }

        // Otherwise move to fallback model if eligible.
        if (classified.fallbackEligible && modelIndex < modelsToTry.length - 1) {
          logSanitizedAiError(
            "warn",
            "switching to fallback model",
            classified
          );
          break;
        }

        throw classified;
      }
    }
  }

  throw (
    lastError ??
    new AiServiceError({
      code: "provider_error",
      message: "All configured AI generation attempts failed.",
      userMessage:
        "AI recommendations are temporarily unavailable. Manual marketplace features remain available.",
    })
  );
}
