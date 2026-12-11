/**
 * Credential-shaped literal patterns used by {@link redactSecret}.
 *
 * These catch opaque secrets that appear without a `key=value` label - long
 * unbroken runs mixing letters, digits and `-`/`_`, multi-segment hyphenated
 * identifiers, and any JWT - so an error message from a refresh endpoint
 * cannot leak the token it was carrying.
 */
export const OPAQUE_SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Za-z0-9_-]*\d[A-Za-z0-9_-]*[A-Za-z_-][A-Za-z0-9_-]{19,}\b/g,
  /\b(?:[A-Za-z0-9]+[-_]){3,}[A-Za-z0-9]+\b/g,
  /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
];
