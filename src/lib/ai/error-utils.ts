/**
 * Pure, testable Gemini error parsing, redaction, and classification helpers.
 * Free of `server-only` so both server modules and Node unit tests share exact logic.
 */

export type AiErrorCode =
  | "not_configured"
  | "auth"
  | "bad_request"
  | "model_unavailable"
  | "rate_limited"
  | "quota_exhausted"
  | "timeout"
  | "invalid_output"
  | "embedding_invalid"
  | "provider_error";

export interface SanitizedProviderErrorDetails {
  httpStatus: number | null;
  providerCode: number | null;
  providerStatus: string | null;
  reason: string | null;
  message: string;
  model: string | null;
  operation: string | null;
}

export function redactSensitiveText(input: string, knownSecrets: string[] = []): string {
  let out = input;
  for (const secret of knownSecrets) {
    if (secret && secret.length >= 6) {
      out = out.split(secret).join("[REDACTED_SECRET]");
    }
  }
  return out
    .replace(/([?&]key=)[^&\s"'<>]+/gi, "$1[REDACTED]")
    .replace(/(x-goog-api-key["']?\s*[:=]\s*["']?)[^\s"',}]+/gi, "$1[REDACTED]")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, "$1[REDACTED]")
    .replace(/\bAIza[0-9A-Za-z_\-]{20,}\b/g, "[REDACTED_KEY]")
    .replace(/\bAQ\.[0-9A-Za-z_\-]{20,}\b/g, "[REDACTED_KEY]")
    .slice(0, 480);
}

export function parseRetryAfterMs(headerValue: unknown): number | null {
  if (typeof headerValue !== "string") return null;
  const trimmed = headerValue.trim();
  if (!trimmed) return null;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 15_000);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const delta = dateMs - Date.now();
    return delta > 0 ? Math.min(delta, 15_000) : 0;
  }
  return null;
}

interface ParsedGoogleErrorBody {
  providerCode: number | null;
  providerStatus: string | null;
  providerMessage: string | null;
  reason: string | null;
}

export function parseGoogleErrorPayload(rawMessage: string): ParsedGoogleErrorBody {
  const jsonStart = rawMessage.indexOf("{");
  if (jsonStart === -1) {
    return {
      providerCode: null,
      providerStatus: null,
      providerMessage: null,
      reason: null,
    };
  }
  try {
    const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
      error?: {
        code?: unknown;
        status?: unknown;
        message?: unknown;
        details?: Array<{ reason?: unknown; "@type"?: unknown }>;
      };
    };
    const err = parsed?.error;
    if (!err || typeof err !== "object") {
      return {
        providerCode: null,
        providerStatus: null,
        providerMessage: null,
        reason: null,
      };
    }
    const reasonEntry = Array.isArray(err.details)
      ? err.details.find((d) => typeof d?.reason === "string" && d.reason.trim())
      : undefined;

    return {
      providerCode: typeof err.code === "number" ? err.code : null,
      providerStatus: typeof err.status === "string" ? err.status : null,
      providerMessage: typeof err.message === "string" ? err.message : null,
      reason: typeof reasonEntry?.reason === "string" ? reasonEntry.reason : null,
    };
  } catch {
    return {
      providerCode: null,
      providerStatus: null,
      providerMessage: null,
      reason: null,
    };
  }
}

export interface ClassificationResult {
  code: AiErrorCode;
  userMessage: string;
  retryable: boolean;
  fallbackEligible: boolean;
  status: number | null;
  retryAfterMs: number | null;
  details: SanitizedProviderErrorDetails;
}

export function classifyProviderErrorInput(input: {
  name?: string;
  message: string;
  status?: number | null;
  retryAfterMs?: number | null;
  model?: string | null;
  operation?: string | null;
  knownSecrets?: string[];
}): ClassificationResult {
  const rawMessage = input.message ?? "";
  const parsed = parseGoogleErrorPayload(rawMessage);
  const status = input.status ?? parsed.providerCode ?? null;
  const effectiveMessage = parsed.providerMessage || rawMessage;
  const sanitizedMessage = redactSensitiveText(
    effectiveMessage,
    input.knownSecrets
  );
  const lower = effectiveMessage.toLowerCase();
  const reasonUpper = (parsed.reason ?? "").toUpperCase();
  const providerStatusUpper = (parsed.providerStatus ?? "").toUpperCase();

  const details: SanitizedProviderErrorDetails = {
    httpStatus: status,
    providerCode: parsed.providerCode,
    providerStatus: parsed.providerStatus,
    reason: parsed.reason,
    message: sanitizedMessage,
    model: input.model ?? null,
    operation: input.operation ?? null,
  };

  if (
    input.name === "AbortError" ||
    lower.includes("aborted") ||
    lower.includes("timed out") ||
    lower.includes("timeout")
  ) {
    return {
      code: "timeout",
      userMessage:
        "The AI service took too long to respond. Please try again shortly.",
      retryable: false,
      fallbackEligible: true,
      status,
      retryAfterMs: null,
      details,
    };
  }

  // Strictly distinguish actual credential/auth failures from HTTP 400 invalid request errors.
  const isApiKeyAuthError =
    status === 401 ||
    status === 403 ||
    reasonUpper === "API_KEY_INVALID" ||
    reasonUpper === "API_KEY_EXPIRED" ||
    reasonUpper === "API_KEY_SERVICE_BLOCKED" ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("api key expired") ||
    providerStatusUpper === "UNAUTHENTICATED" ||
    providerStatusUpper === "PERMISSION_DENIED";

  if (isApiKeyAuthError) {
    return {
      code: "auth",
      userMessage:
        "AI recommendations are currently unavailable due to a service configuration issue.",
      retryable: false,
      fallbackEligible: false,
      status,
      retryAfterMs: null,
      details,
    };
  }

  if (
    status === 404 ||
    lower.includes("model not found") ||
    lower.includes("model is not supported") ||
    lower.includes("not found for api version")
  ) {
    return {
      code: "model_unavailable",
      userMessage:
        "The configured AI model is temporarily unavailable. Please try again later.",
      retryable: false,
      fallbackEligible: true,
      status,
      retryAfterMs: null,
      details,
    };
  }

  if (
    status === 400 ||
    providerStatusUpper === "INVALID_ARGUMENT" ||
    providerStatusUpper === "FAILED_PRECONDITION" ||
    lower.includes("invalid_argument") ||
    lower.includes("failed_precondition") ||
    lower.includes("bad request")
  ) {
    return {
      code: "bad_request",
      userMessage:
        "The request could not be processed by the AI service. Please review your input and try again.",
      retryable: false,
      fallbackEligible: false,
      status,
      retryAfterMs: null,
      details,
    };
  }

  if (
    status === 429 ||
    providerStatusUpper === "RESOURCE_EXHAUSTED" ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    const looksDailyQuota =
      lower.includes("per day") ||
      lower.includes("perday") ||
      lower.includes("daily quota") ||
      lower.includes("generatecontentinputtokenspermodelperday") ||
      lower.includes("billing");

    if (looksDailyQuota) {
      return {
        code: "quota_exhausted",
        userMessage:
          "Daily AI usage quota has been reached. Manual marketplace browsing and listing management remain fully available.",
        retryable: false,
        fallbackEligible: false,
        status: status ?? 429,
        retryAfterMs: input.retryAfterMs ?? null,
        details,
      };
    }

    return {
      code: "rate_limited",
      userMessage:
        "AI requests are temporarily rate-limited. Please wait a moment and try again.",
      retryable: true,
      fallbackEligible: true,
      status: status ?? 429,
      retryAfterMs: input.retryAfterMs ?? null,
      details,
    };
  }

  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    providerStatusUpper === "UNAVAILABLE" ||
    providerStatusUpper === "INTERNAL" ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("high demand") ||
    lower.includes("fetch failed") ||
    lower.includes("network")
  ) {
    return {
      code: "provider_error",
      userMessage:
        "The AI provider is temporarily unavailable. Manual marketplace features remain fully available.",
      retryable: true,
      fallbackEligible: true,
      status,
      retryAfterMs: input.retryAfterMs ?? null,
      details,
    };
  }

  return {
    code: "provider_error",
    userMessage:
      "Unable to generate AI recommendations right now. Please try again later.",
    retryable: false,
    fallbackEligible: false,
    status,
    retryAfterMs: null,
    details,
  };
}
