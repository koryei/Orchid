/** Splits camelCase identifiers into snake_case MCP tool names. */

/** `MetaData` is one word in the tool vocabulary, not two. */
const WORD_FIXES: readonly (readonly [RegExp, string])[] = [[/MetaData/g, "Metadata"]];

/** `getArtifactMetaData` becomes `get_artifact_metadata`. */
export function toolName(operationId: string): string {
  let normalized = operationId;
  for (const [pattern, replacement] of WORD_FIXES) {
    normalized = normalized.replace(pattern, replacement);
  }
  return normalized
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}
