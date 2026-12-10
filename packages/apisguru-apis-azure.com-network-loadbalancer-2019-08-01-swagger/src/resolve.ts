/**
 * Paged result helpers for Azure Resource Manager list operations.
 *
 * Azure list responses carry a `nextLink` that must be followed to drain a
 * collection. These helpers keep that logic out of the transport layer.
 */

/** Paged Azure list response. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** A function that fetches one page for a given absolute URL. */
export type PageFetcher<T> = (url: string) => Promise<ListResult<T>>;

/** Follow `nextLink` until a page omits it, returning every item in order. */
export async function collectAllPages<T>(firstPage: ListResult<T>, fetchPage: PageFetcher<T>): Promise<T[]> {
  const items: T[] = [...(firstPage.value ?? [])];
  let next = firstPage.nextLink;
  const seen = new Set<string>();
  while (next !== undefined && next.length > 0 && !seen.has(next)) {
    seen.add(next);
    const page = await fetchPage(next);
    items.push(...(page.value ?? []));
    next = page.nextLink;
  }
  return items;
}

/** True when a list response still has more pages to fetch. */
export function hasMorePages(result: ListResult<unknown>): boolean {
  return result.nextLink !== undefined && result.nextLink.length > 0;
}
