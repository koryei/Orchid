/**
 * Argument mapping for the table-generated client methods: positional
 * parameters are the path parameters in template order, followed by an
 * optional query object (GET) or form object (everything else).
 */
import type { RequestOptions } from "./core";

/** Builds the transport options of one generated method call. */
export function mapArguments(method: string, names: readonly string[], args: readonly unknown[]): RequestOptions {
  const opts: RequestOptions = {};
  if (names.length > 0) {
    const pathParams: Record<string, string> = {};
    names.forEach((key, index) => {
      const value = args[index];
      if (value !== undefined) {
        pathParams[key] = String(value);
      }
    });
    opts.pathParams = pathParams;
  }
  const extra = args[names.length];
  if (extra !== undefined) {
    if (method === "GET") {
      opts.query = extra as object;
    } else {
      opts.form = extra as object;
    }
  }
  return opts;
}
