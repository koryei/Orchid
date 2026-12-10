/** Expansion of OpenAPI path templates into concrete request paths. */

const PATH_PARAM = /\{([^}]+)\}/g;

/**
 * Replace every `{param}` placeholder in `path` with the encoded value from
 * `params`.
 *
 * Rejects missing parameters, CRLF/header-injection sequences, backslashes and
 * `.`/`..` traversal segments so a caller-supplied value can never escape the
 * endpoint it was bound to.
 */
export function expandPath(path: string, params: Record<string, string> = {}): string {
  return path.replace(PATH_PARAM, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (/[\r\n]/.test(value)) {
      throw new Error("Invalid CRLF sequence in path parameter");
    }
    if (value.includes("\\") || /(^|\/)\.\.?($|\/)/.test(value)) {
      throw new Error("Path traversal blocked");
    }
    return encodeURIComponent(value);
  });
}
