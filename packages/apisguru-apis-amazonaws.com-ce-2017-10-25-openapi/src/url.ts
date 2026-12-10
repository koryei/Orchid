/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard), walk out
 * of the service root (path traversal guard) or smuggle control characters
 * into the request line (CRLF guard).
 */
import { UnsafeInputError, hasControlChars } from "./security";

/** Maximum number of percent-decoding rounds applied to a path before validation. */
const MAX_DECODE_ROUNDS = 3;

function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Rejects paths containing traversal segments (`..`), encoded slashes or
 * backslashes, or control characters.
 *
 * @throws UnsafeInputError when the path is hostile.
 */
export function assertSafePath(path: string): void {
  if (hasControlChars(path)) {
    throw new UnsafeInputError("Refusing to build a URL from a path with control characters");
  }
  if (path.includes("\\") || decodeFully(path).includes("\\")) {
    throw new UnsafeInputError(
      "Refusing to send a request to a foreign origin: path contains backslashes"
    );
  }
  const decoded = decodeFully(path);
  if (decoded.split(/[?#]/)[0]?.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new UnsafeInputError("Refusing to build a URL from a path with traversal segments");
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * traversal or backslash-smuggled paths that would escape the base origin.
 *
 * @throws UnsafeInputError when the path is hostile.
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//")) {
    throw new UnsafeInputError("Refusing to send a request to a foreign origin");
  }
  assertSafePath(relative);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new UnsafeInputError("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
