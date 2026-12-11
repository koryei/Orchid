/**
 * URL construction for the SDK: path-template expansion plus query-string
 * serialization, shared by every operation of the table.
 */
import { MAX_QUERY_VALUE_LENGTH, encodePathParam } from "./http";
import type { PathParams, QueryValue } from "./row";

/** `{placeholder}` matcher of OpenAPI path templates. */
export const PLACEHOLDER = /\{([^}]+)\}/g;

/** CRLF and NUL, rejected in query values. */
export const CONTROL = /[\u0000\r\n]/;

/** camelCase option names mapped to their wire (query-string) names. */
export const WIRE: Readonly<Record<string, string>> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

/** `{placeholder}` names of a path template. */
export function pathKeys(path: string): readonly string[] {
  return Array.from(path.matchAll(PLACEHOLDER), (match) => match[1] ?? "");
}

/** Expand `{param}` placeholders and build a same-origin URL. */
export function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: PathParams = {},
  query: Readonly<Record<string, QueryValue>> = {}
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Credentials in the base URL are not allowed");
  }
  const expanded = path.replace(PLACEHOLDER, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(key, value);
  });
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}/${expanded.replace(/^\/+/, "")}`);
  if (url.origin !== base.origin) {
    throw new Error("Origin mismatch");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (text.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    if (CONTROL.test(text)) {
      throw new Error(`Invalid control character in query parameter: ${key}`);
    }
    url.searchParams.set(WIRE[key] ?? key, text);
  }
  return url;
}
