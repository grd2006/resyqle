import "server-only";
import {
  classifyProviderErrorInput,
  parseRetryAfterMs,
  type AiErrorCode,
  type SanitizedProviderErrorDetails,
} from "./error-utils";

export type { AiErrorCode, SanitizedProviderErrorDetails };

export class AiServiceError extends Error {
  readonly code: AiErrorCode;
  readonly retryable: boolean;
  readonly fallbackEligible: boolean;
  readonly status: number | null;
  readonly retryAfterMs: number | null;
  readonly userMessage: string;
  readonly details: SanitizedProviderErrorDetails | null;

  constructor(options: {
    code: AiErrorCode;
    message: string;
    userMessage: string;
    retryable?: boolean;
    fallbackEligible?: boolean;
    status?: number | null;
    retryAfterMs?: number | null;
    details?: SanitizedProviderErrorDetails | null;
    cause?: unknown;
  }) {
    super(options.message, { cause: options.cause });
    this.name = "AiServiceError";
    this.code = options.code;
    this.userMessage = options.userMessage;
    this.retryable = options.retryable ?? false;
    this.fallbackEligible = options.fallbackEligible ?? false;
    this.status = options.status ?? null;
    this.retryAfterMs = options.retryAfterMs ?? null;
    this.details = options.details ?? null;
  }
}

function extractStatus(err: unknown): number | null {
  if (!err || typeof err !== "object") return null;
  const record = err as Record<string, unknown>;
  if (typeof record.status === "number") return record.status;
  if (typeof record.statusCode === "number") return record.statusCode;
  return null;
}

function extractRetryAfter(err: unknown): number | null {
  if (!err || typeof err !== "object") return null;
  const record = err as Record<string, unknown>;
  const headers = record.headers as
    | { get?: (name: string) => string | null; [k: string]: unknown }
    | undefined;
  if (headers) {
    if (typeof headers.get === "function") {
      return parseRetryAfterMs(headers.get("retry-after"));
    }
    const raw = headers["retry-after"] ?? headers["Retry-After"];
    if (raw) return parseRetryAfterMs(raw);
  }
  return null;
}

export function classifyGeminiError(
  err: unknown,
  context?: { model?: string; operation?: string }
): AiServiceError {
  if (err instanceof AiServiceError) return err;

  const knownSecrets: string[] = [];
  if (process.env.GEMINI_API_KEY) knownSecrets.push(process.env.GEMINI_API_KEY);
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    knownSecrets.push(process.env.SUPABASE_SERVICE_ROLE_KEY);
  }

  const classified = classifyProviderErrorInput({
    name: err instanceof Error ? err.name : undefined,
    message: err instanceof Error ? err.message : String(err),
    status: extractStatus(err),
    retryAfterMs: extractRetryAfter(err),
    model: context?.model ?? null,
    operation: context?.operation ?? null,
    knownSecrets,
  });

  return new AiServiceError({
    code: classified.code,
    message: classified.details.message,
    userMessage: classified.userMessage,
    retryable: classified.retryable,
    fallbackEligible: classified.fallbackEligible,
    status: classified.status,
    retryAfterMs: classified.retryAfterMs,
    details: classified.details,
    cause: err,
  });
}

export function logSanitizedAiError(
  severity: "warn" | "error",
  label: string,
  err: AiServiceError
): void {
  const payload = {
    code: err.code,
    httpStatus: err.details?.httpStatus ?? err.status,
    providerCode: err.details?.providerCode ?? null,
    providerStatus: err.details?.providerStatus ?? null,
    reason: err.details?.reason ?? null,
    model: err.details?.model ?? null,
    operation: err.details?.operation ?? null,
    message: err.details?.message ?? err.message,
  };
  const logger = severity === "warn" ? console.warn : console.error;
  logger(`[Resyqle AI] ${label}:`, JSON.stringify(payload));
}

export function getSafeAiErrorMessage(err: unknown): string {
  if (err instanceof AiServiceError) return err.userMessage;
  return classifyGeminiError(err).userMessage;
}
