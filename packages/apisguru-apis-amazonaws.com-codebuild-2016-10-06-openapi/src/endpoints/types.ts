/** One operation row: operation id, required request key, pagination flags. */
export type OperationRow = readonly [operationId: string, requiredKey: string, flags: number];

/** Paginates with `maxResults` and `nextToken`. */
export const PAGE_FULL = 1;
/** Paginates with `nextToken` only. */
export const PAGE_TOKEN = 2;

/** Pagination keys of an operation, derived from its flags. */
export function pagingKeys(flags: number): readonly string[] {
  if (flags === PAGE_FULL) {
    return ["maxResults", "nextToken"];
  }
  return flags === PAGE_TOKEN ? ["nextToken"] : [];
}
