/**
 * Page iteration for Azure Resource Manager list operations.
 *
 * ARM list operations return a page of `value` entries plus an opaque
 * `nextLink`. {@link iteratePages} walks those pages lazily, validating each
 * `nextLink` origin through {@link resolveNextLink} before it is requested.
 */
import { resolveNextLink } from "./pagination";

/** One page of an ARM list response. */
export interface Page<T> {
  value?: T[];
  nextLink?: string;
  count?: number;
}

/** Fetches one page from an absolute URL. */
export type PageFetcher<T> = (url: string) => Promise<Page<T>>;

/**
 * Yields every item of every page, starting from `firstPageUrl`.
 *
 * @throws ForeignNextLinkError when a page points at another origin.
 */
export async function* iteratePages<T>(
  baseUrl: string,
  firstPageUrl: string,
  fetchPage: PageFetcher<T>
): AsyncGenerator<T, void, undefined> {
  let nextUrl: string | undefined = firstPageUrl;
  while (nextUrl !== undefined) {
    const page: Page<T> = await fetchPage(nextUrl);
    for (const item of page.value ?? []) {
      yield item;
    }
    nextUrl = resolveNextLink(baseUrl, page.nextLink);
  }
}

/** Collects every item of every page into an array. */
export async function collectPages<T>(
  baseUrl: string,
  firstPageUrl: string,
  fetchPage: PageFetcher<T>
): Promise<T[]> {
  const items: T[] = [];
  for await (const item of iteratePages(baseUrl, firstPageUrl, fetchPage)) {
    items.push(item);
  }
  return items;
}
