/**
 * Route-table driver: materialises one method per operation of a
 * `"METHOD /path operationId"` table on a target object, so a package never
 * writes a method body by hand.
 */
import type { RequestDispatcher } from "./transport";
import type { PathParams, QueryValue, RequestParams } from "./types";
import {
  bodyKindOf,
  camelCase,
  contentTypeOf,
  methodArgs,
  parseRoute,
  pathParamsOf,
  queryArgsOf,
} from "./routes";

/** Encode the token-exchange form body. */
function encodeForm(value: unknown): string {
  const encoded = new URLSearchParams();
  for (const [key, entry] of Object.entries(value as Record<string, string | undefined>)) {
    if (entry !== undefined) encoded.set(key, entry);
  }
  return encoded.toString();
}

/** Attach the positional body/raw body of one operation to its params. */
function applyBody(params: RequestParams, operationId: string, value: unknown): void {
  const kind = bodyKindOf(operationId);
  if (kind === "form") {
    params.rawBody = encodeForm(value);
  } else if (kind === "file") {
    const form = new FormData();
    form.set("archive_file", value as Blob, "archive.tar.gz");
    params.rawBody = form;
  } else if (kind === "raw") {
    params.rawBody = value as BodyInit;
  } else if (kind === "json") {
    params.body = value;
  }
  const contentType = contentTypeOf(operationId);
  if (contentType !== undefined) params.contentType = contentType;
}

/** Materialise every operation method described by the route table. */
export function install(target: object, rows: readonly string[]): void {
  const methods = target as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
  for (const row of rows) {
    const spec = parseRoute(row);
    const pathNames = pathParamsOf(spec.path);
    const queryArgs = queryArgsOf(spec.operationId);
    const hasBody = bodyKindOf(spec.operationId) !== undefined;
    methods[camelCase(spec.operationId)] = function dispatch(
      this: RequestDispatcher,
      ...args: unknown[]
    ): Promise<unknown> {
      let index = 0;
      const pathParams: PathParams = {};
      for (const name of pathNames) {
        pathParams[name] = args[index++] as string | number | boolean;
      }
      const query: Record<string, QueryValue> = {};
      for (const [arg, key] of queryArgs) {
        const value = args[index++] as QueryValue;
        if (value !== undefined) query[key] = value;
      }
      let body: unknown;
      if (hasBody) body = args[index++];
      const extra = args[index];
      const params: RequestParams = extra === undefined ? {} : { ...(extra as RequestParams) };
      params.pathParams = { ...params.pathParams, ...pathParams };
      params.query = { ...params.query, ...query };
      if (hasBody) applyBody(params, spec.operationId, body);
      return this.request(spec.method, spec.path, params);
    };
  }
}

/** Argument names of every generated method, in declaration order. */
export function methodSignatures(rows: readonly string[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const row of rows) {
    const spec = parseRoute(row);
    out[camelCase(spec.operationId)] = methodArgs(spec);
  }
  return out;
}
