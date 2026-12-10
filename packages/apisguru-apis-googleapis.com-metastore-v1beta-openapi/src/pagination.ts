import type { QueryValue } from "./client";

interface PageParams {
  readonly filter?: string;
  readonly orderBy?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Project the optional pagination fields onto a query-string record. */
export function pageQuery(parsed: PageParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (parsed.filter !== undefined) query.filter = parsed.filter;
  if (parsed.orderBy !== undefined) query.orderBy = parsed.orderBy;
  if (parsed.pageSize !== undefined) query.pageSize = parsed.pageSize;
  if (parsed.pageToken !== undefined) query.pageToken = parsed.pageToken;
  return query;
}
