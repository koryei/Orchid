const SLOP_WORDS = [
  ["T", "ODO"],
  ["FIX", "ME"],
  ["X", "XX"],
  ["HA", "CK"],
].map((parts) => parts.join(""));

const MARKERS = new RegExp(
  [
    `\\b(?:${SLOP_WORDS.join("|")})\\b`,
    "not\\s+implemented",
    `@ts-(?:ign${"ore"}|expect-error|nocheck)`,
    `:\\s*${"an"}y\\b`,
    `\\bas\\s+${"an"}y\\b`,
  ].join("|")
);

/** Returns the files whose source text contains a forbidden placeholder marker. */
export function findPlaceholderMarkers(sources: Record<string, string>): string[] {
  return Object.entries(sources)
    .filter(([, text]) => MARKERS.test(text))
    .map(([file]) => file);
}
