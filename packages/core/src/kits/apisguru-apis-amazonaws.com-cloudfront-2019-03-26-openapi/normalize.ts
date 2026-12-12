/**
 * Normalises the `(params, body, options)` call shape used by the generated
 * operation methods into one flat input object plus transport options.
 */
import { hasBody, pathParamNames } from "./dispatch";
import type { OperationSpec } from "./table";
import type { JsonObject, RequestOptions } from "./types";

/** One call normalised into the flat input plus transport options. */
export interface NormalizedCall {
  readonly input: JsonObject;
  readonly options: RequestOptions;
}

/** True when an argument carries transport options rather than a JSON payload. */
function looksLikeOptions(value: JsonObject): boolean {
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every((key) => key === "headers" || key === "signal");
}

/**
 * Normalises one operation call.
 *
 * For write operations the second argument is the JSON body, unless it only
 * carries `headers`/`signal`. A write operation with no path parameters and a
 * single argument receives that argument as its body.
 */
export function normalizeCall(
  spec: OperationSpec,
  input: JsonObject = {},
  bodyOrOptions?: JsonObject,
  options?: RequestOptions
): NormalizedCall {
  if (bodyOrOptions !== undefined && options !== undefined) {
    return { input: { ...input, body: bodyOrOptions }, options };
  }
  if (bodyOrOptions === undefined) {
    if (hasBody(spec.method) && pathParamNames(spec.path).length === 0) {
      return { input: { body: input }, options: {} };
    }
    return { input, options: {} };
  }
  if (looksLikeOptions(bodyOrOptions)) {
    return { input, options: bodyOrOptions as RequestOptions };
  }
  if (hasBody(spec.method)) {
    return { input: { ...input, body: bodyOrOptions }, options: {} };
  }
  return { input, options: bodyOrOptions as RequestOptions };
}
