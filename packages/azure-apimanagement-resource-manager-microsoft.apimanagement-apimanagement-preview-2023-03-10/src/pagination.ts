/**
 * Pagination helpers for Azure Resource Manager `nextLink` traversal.
 *
 * ARM returns absolute `nextLink` URLs. They are only followed when they stay
 * on the configured origin, so a tampered response cannot redirect credentials
 * to a foreign host.
 */

/** Thrown when a `nextLink` points at a different origin than the client. */
export class ForeignNextLinkError extends Error {
  readonly nextLink: string;

  constructor(nextLink: string) {
    super(`Refusing to follow nextLink to a foreign origin: ${nextLink}`);
    this.name = "ForeignNextLinkError";
    this.nextLink = nextLink;
  }
}

/**
 * Resolves `nextLink` against `baseUrl` and validates that the origin matches.
 *
 * @returns the absolute URL to request next, or `undefined` when the page has
 * no further pages.
 */
export function resolveNextLink(baseUrl: string, nextLink: string | undefined): string | undefined {
  if (nextLink === undefined || nextLink.length === 0) {
    return undefined;
  }
  const base: URL = new URL(baseUrl);
  const nextUrl: URL = new URL(nextLink, base);
  if (nextUrl.origin !== base.origin) {
    throw new ForeignNextLinkError(nextLink);
  }
  return nextUrl.toString();
}
