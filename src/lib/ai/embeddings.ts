/**
 * Pure deterministic embedding helpers shared by server code and Node unit tests.
 * Uses verified `gemini-embedding-2` prompt prefixes (NO legacy `taskType` parameter).
 */

export const EMBEDDING_DIMENSIONS = 768;
export const MAX_EMBEDDING_INPUT_CHARS = 3_500;

function cleanPart(value: string | null | undefined, maxLen: number): string {
  if (!value) return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export function buildDocumentEmbeddingText(
  title: string,
  bodyParts: Array<string | null | undefined>
): string {
  const safeTitle = cleanPart(title, 180) || "none";
  const body = bodyParts
    .map((p) => cleanPart(p, 900))
    .filter(Boolean)
    .join(". ");
  return `title: ${safeTitle} | text: ${body}`.slice(0, MAX_EMBEDDING_INPUT_CHARS);
}

export function buildQueryEmbeddingText(queryText: string): string {
  const cleaned = cleanPart(queryText, 2_000);
  return `task: search result | query: ${cleaned}`.slice(
    0,
    MAX_EMBEDDING_INPUT_CHARS
  );
}

export function buildWasteListingEmbeddingText(input: {
  title: string;
  materialName: string;
  materialCategory: string;
  description: string;
}): string {
  return buildDocumentEmbeddingText(input.title, [
    `Material: ${cleanPart(input.materialName, 140)}`,
    `Category: ${cleanPart(input.materialCategory, 100)}`,
    cleanPart(input.description, 2_000),
  ]);
}

export function buildBuyerRequirementEmbeddingText(input: {
  title: string;
  requestedMaterial: string;
  materialCategory?: string | null;
  intendedApplication: string;
  description: string;
  acceptableAlternatives?: readonly string[];
}): string {
  const alts =
    input.acceptableAlternatives && input.acceptableAlternatives.length > 0
      ? `Acceptable alternatives: ${input.acceptableAlternatives
          .slice(0, 12)
          .map((a) => cleanPart(a, 60))
          .filter(Boolean)
          .join(", ")}`
      : null;

  return buildDocumentEmbeddingText(input.title, [
    `Requested material: ${cleanPart(input.requestedMaterial, 140)}`,
    input.materialCategory
      ? `Category: ${cleanPart(input.materialCategory, 100)}`
      : null,
    `Intended application: ${cleanPart(input.intendedApplication, 400)}`,
    cleanPart(input.description, 1_800),
    alts,
  ]);
}

export function buildMaterialKnowledgeEmbeddingText(input: {
  canonicalName: string;
  category: string;
  aliases?: readonly string[];
  description?: string | null;
}): string {
  return buildDocumentEmbeddingText(input.canonicalName, [
    `Category: ${cleanPart(input.category, 100)}`,
    input.aliases && input.aliases.length > 0
      ? `Aliases: ${input.aliases.slice(0, 15).join(", ")}`
      : null,
    cleanPart(input.description, 1_800),
  ]);
}

export function validateEmbeddingVector(
  values: unknown,
  expectedDimensions = EMBEDDING_DIMENSIONS
): { ok: true; vector: number[]; norm: number } | { ok: false; reason: string } {
  if (!Array.isArray(values)) {
    return { ok: false, reason: "Embedding response is not a numeric array." };
  }
  if (values.length !== expectedDimensions) {
    return {
      ok: false,
      reason: `Embedding dimension mismatch: expected ${expectedDimensions}, received ${values.length}.`,
    };
  }
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v !== "number" || !Number.isFinite(v)) {
      return {
        ok: false,
        reason: `Embedding contains non-finite value at index ${i}.`,
      };
    }
    sumSq += v * v;
  }
  const norm = Math.sqrt(sumSq);
  if (!Number.isFinite(norm) || norm <= 0) {
    return { ok: false, reason: "Embedding vector norm must be positive." };
  }
  return { ok: true, vector: values as number[], norm };
}

export function formatPgVectorLiteral(vector: readonly number[]): string {
  return `[${vector.join(",")}]`;
}
