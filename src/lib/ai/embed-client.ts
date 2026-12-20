import "server-only";
import { AI_LIMITS, getGeminiClient } from "./config";
import {
  AiServiceError,
  classifyGeminiError,
  logSanitizedAiError,
} from "./errors";
import {
  EMBEDDING_DIMENSIONS,
  formatPgVectorLiteral,
  validateEmbeddingVector,
} from "./embeddings";

export interface GeneratedEmbeddingResult {
  vector: number[];
  pgVector: string;
  modelId: string;
  dimensions: number;
  norm: number;
}

export interface EmbedProvider {
  modelId: string;
  dimensions: number;
  embed: (params: {
    model: string;
    contents: string;
    outputDimensionality: number;
    signal: AbortSignal;
  }) => Promise<unknown>;
}

/**
 * Generates and strictly validates a 768-dimensional unit-normalized embedding
 * using `gemini-embedding-2` without legacy `taskType` configuration.
 * Never truncates, pads, or silently persists invalid vectors.
 */
export async function generateEmbedding(
  formattedText: string,
  provider?: EmbedProvider
): Promise<GeneratedEmbeddingResult> {
  const cleaned = formattedText.trim();
  if (!cleaned) {
    throw new AiServiceError({
      code: "bad_request",
      message: "Embedding input text cannot be empty.",
      userMessage: "Add more material details before generating an embedding.",
    });
  }

  let modelId: string;
  let dimensions: number;
  let embedFn: EmbedProvider["embed"];

  if (provider) {
    modelId = provider.modelId;
    dimensions = provider.dimensions;
    embedFn = provider.embed;
  } else {
    const { client, config } = getGeminiClient();
    modelId = config.embeddingModel;
    dimensions = config.embeddingDimensions;
    embedFn = async ({ model, contents, outputDimensionality, signal }) => {
      const response = await client.models.embedContent({
        model,
        contents,
        config: {
          outputDimensionality,
          abortSignal: signal,
        },
      });
      return response.embeddings?.[0]?.values ?? null;
    };
  }

  if (dimensions !== EMBEDDING_DIMENSIONS) {
    throw new AiServiceError({
      code: "embedding_invalid",
      message: `Embedding dimension config ${dimensions} does not match required ${EMBEDDING_DIMENSIONS}.`,
      userMessage: "AI embedding configuration is incompatible with search.",
    });
  }

  let lastError: AiServiceError | null = null;
  for (let attempt = 0; attempt <= 1; attempt++) {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const values = await Promise.race([
        embedFn({
          model: modelId,
          contents: cleaned,
          outputDimensionality: dimensions,
          signal: controller.signal,
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(
              new AiServiceError({
                code: "timeout",
                message: `Embedding request exceeded ${AI_LIMITS.embeddingAttemptTimeoutMs}ms.`,
                userMessage: "Semantic search indexing timed out.",
                retryable: false,
              })
            );
          }, AI_LIMITS.embeddingAttemptTimeoutMs);
        }),
      ]);

      const check = validateEmbeddingVector(values, dimensions);
      if (!check.ok) {
        throw new AiServiceError({
          code: "embedding_invalid",
          message: check.reason,
          userMessage: "Generated search embedding failed integrity checks.",
          retryable: false,
        });
      }

      return {
        vector: check.vector,
        pgVector: formatPgVectorLiteral(check.vector),
        modelId,
        dimensions,
        norm: check.norm,
      };
    } catch (err) {
      const classified = classifyGeminiError(err, {
        model: modelId,
        operation: "generateEmbedding",
      });
      lastError = classified;
      if (
        classified.code === "embedding_invalid" ||
        classified.code === "auth" ||
        classified.code === "bad_request" ||
        classified.code === "quota_exhausted" ||
        classified.code === "not_configured" ||
        !classified.retryable ||
        attempt === 1
      ) {
        logSanitizedAiError("error", "embedding failure", classified);
        throw classified;
      }
      await new Promise((r) => setTimeout(r, 400 + Math.floor(Math.random() * 200)));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  throw lastError ?? new AiServiceError({
    code: "provider_error",
    message: "Embedding generation failed.",
    userMessage: "Semantic search indexing is temporarily unavailable.",
  });
}
