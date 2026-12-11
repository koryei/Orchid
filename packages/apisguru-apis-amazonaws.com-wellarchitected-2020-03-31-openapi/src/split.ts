/**
 * Splits one flat input object into path parameters, query parameters and the
 * remaining JSON body according to a {@link FieldMap}.
 *
 * The body is built on a null prototype so a hostile `__proto__` key from
 * untrusted JSON survives as an own property and is rejected by
 * `assertBoundedValue` instead of silently rewriting the object prototype.
 */
import type { FieldMap } from "./transport";
import type { QueryParams } from "./url";

/** Result of splitting one flat input object. */
export interface SplitInput {
  pathParams: Record<string, unknown>;
  query: QueryParams;
  body: Record<string, unknown> | undefined;
}

/** Splits one flat input object into path parameters, query and body. */
export function splitInput(input: Record<string, unknown>, fields: FieldMap): SplitInput {
  const pathParams: Record<string, unknown> = {};
  const query: QueryParams = {};
  const body: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  let bodyCount = 0;
  for (const [key, value] of Object.entries(input)) {
    if (fields.p.includes(key)) {
      pathParams[key] = value as string | number | boolean | undefined;
      continue;
    }
    if (fields.q.includes(key)) {
      query[key] = value as QueryParams[string];
      continue;
    }
    body[key] = value;
    bodyCount += 1;
  }
  return { pathParams, query, body: bodyCount === 0 ? undefined : body };
}
