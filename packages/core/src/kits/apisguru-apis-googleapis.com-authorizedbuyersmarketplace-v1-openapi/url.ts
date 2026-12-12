/**
 * URL construction for the SDK: path-template expansion plus query-string
 * serialization, shared by every operation of the table.
 *
 * Templates are compiled once and cached, base URLs are parsed once, and the
 * hot path returns a plain string so callers that only need to hand a URL to
 * `fetch` never pay for a `URL` parse.
 */
import { MAX_QUERY_VALUE_LENGTH, encodePathParam } from "./http";
import type { PathParams, QueryValue } from "./types";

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

const EMPTY_PARAMS: PathParams = {};
const EMPTY_QUERY: Readonly<Record<string, QueryValue>> = {};
const LEADING_SLASHES = /^\/+/;

/** One path template split into literal parts and placeholder names. */
interface CompiledPath {
  readonly parts: readonly string[];
  readonly keys: readonly string[];
}

const PATH_CACHE = new Map<string, CompiledPath>();

function compile(path: string): CompiledPath {
  const cached = PATH_CACHE.get(path);
  if (cached !== undefined) {
    return cached;
  }
  const parts: string[] = [];
  const keys: string[] = [];
  let last = 0;
  PLACEHOLDER.lastIndex = 0;
  let match = PLACEHOLDER.exec(path);
  while (match !== null) {
    parts.push(path.slice(last, match.index));
    keys.push(match[1] ?? "");
    last = match.index + match[0].length;
    match = PLACEHOLDER.exec(path);
  }
  parts.push(path.slice(last));
  const compiled: CompiledPath = { parts, keys };
  PATH_CACHE.set(path, compiled);
  return compiled;
}

/** `{placeholder}` names of a path template. */
export function pathKeys(path: string): readonly string[] {
  return compile(path).keys;
}

/** Validated, pre-parsed form of one base URL. */
interface Base {
  readonly origin: string;
  readonly root: string;
}

const BASE_CACHE = new Map<string, Base>();

function baseOf(baseUrl: string): Base {
  const cached = BASE_CACHE.get(baseUrl);
  if (cached !== undefined) {
    return cached;
  }
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Credentials in the base URL are not allowed");
  }
  const base: Base = { origin: url.origin, root: url.pathname.replace(/\/+$/, "") };
  BASE_CACHE.set(baseUrl, base);
  return base;
}

function encodeQueryPart(text: string): string {
  const encoded = encodeURIComponent(text);
  return encoded.indexOf("+") < 0 ? encoded : encoded.replace(/\+/g, "%2B");
}

function queryString(query: Readonly<Record<string, QueryValue>>): string {
  let out = "";
  for (const key in query) {
    const value = query[key];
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
    out += out === "" ? "?" : "&";
    out += encodeQueryPart(WIRE[key] ?? key);
    out += "=";
    out += encodeQueryPart(text);
  }
  return out;
}

/** Expand `{param}` placeholders of a template with encoded values. */
export function expandPath(path: string, pathParams: PathParams): string {
  const { parts, keys } = compile(path);
  if (keys.length === 0) {
    return parts[0] ?? path;
  }
  let out = parts[0] ?? "";
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index] ?? "";
    const value = pathParams[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    out += encodePathParam(key, value) + (parts[index + 1] ?? "");
  }
  return out;
}

/** Serialized absolute URL of one call, validated against the base origin. */
export function buildUrlString(
  baseUrl: string,
  path: string,
  pathParams: PathParams = EMPTY_PARAMS,
  query: Readonly<Record<string, QueryValue>> = EMPTY_QUERY
): string {
  const base = baseOf(baseUrl);
  const expanded = expandPath(path, pathParams).replace(LEADING_SLASHES, "");
  const head = base.root === "" ? "/" : `${base.root}/`;
  return base.origin + head + expanded + queryString(query);
}

/** Expand `{param}` placeholders and build a same-origin URL. */
export function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: PathParams = EMPTY_PARAMS,
  query: Readonly<Record<string, QueryValue>> = EMPTY_QUERY
): URL {
  return new URL(buildUrlString(baseUrl, path, pathParams, query));
}
