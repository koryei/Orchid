/**
 * URL construction for the AdSense Host SDK.
 *
 * Base URLs and path templates are compiled once into a specialized builder
 * function and memoized, path parameters are validated and percent-encoded in a
 * single scan, and query strings are serialized without allocating `URL` or
 * `URLSearchParams` objects on each call.
 */

/** Structural view of a plain parameter object consumed by query serialization. */
type QueryRecord = { readonly [key: string]: unknown };

/** Path parameters keyed by template placeholder name. */
export interface PathParams {
  readonly [key: string]: string;
}

/** A precompiled request URL builder. */
export type UrlBuilder = (pathParams?: PathParams, query?: object) => string;

/** Precompiled shape of a path template such as `/accounts/{accountId}/adclients`. */
interface CompiledTemplate {
  /** Literal chunks; always `paramNames.length + 1` entries. */
  readonly literals: readonly string[];
  /** Path parameter names in declaration order. */
  readonly paramNames: readonly string[];
  /** Fast membership test used to split path params from query params. */
  readonly paramSet: ReadonlySet<string>;
}

/** Precompiled shape of a base URL string. */
interface CompiledBase {
  /** `origin` followed by the normalized base path, ready for concatenation. */
  readonly root: string;
  readonly origin: string;
}

const TEMPLATE_CACHE_LIMIT = 256;
const BASE_CACHE_LIMIT = 64;
const BUILDER_CACHE_LIMIT = 256;
const templateCache = new Map<string, CompiledTemplate>();
const baseCache = new Map<string, CompiledBase>();
const builderCache = new Map<string, UrlBuilder>();

let memoBaseKey = "";
let memoBase: CompiledBase | undefined;
let memoTemplateKey = "";
let memoTemplate: CompiledTemplate | undefined;
let memoBuilderKey = "";
let memoBuilder: UrlBuilder | undefined;

/**
 * Compile a base URL once per distinct string. The single-entry memo in front of
 * the map keeps repeated requests to the same base allocation- and hash-free.
 */
function compileBase(baseUrl: string): CompiledBase {
  if (baseUrl === memoBaseKey && memoBase !== undefined) return memoBase;
  let compiled = baseCache.get(baseUrl);
  if (compiled === undefined) {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsed.protocol}`);
    }
    const pathname = parsed.pathname;
    let end = pathname.length;
    while (end > 0 && pathname.charCodeAt(end - 1) === 47) end -= 1;
    const prefix = end === pathname.length ? pathname : pathname.slice(0, end);
    if (prefix.length > 0 && prefix.charCodeAt(0) !== 47) {
      throw new Error(`Unsupported base path: ${prefix}`);
    }
    if (prefix.includes("/../") || prefix.endsWith("/..")) {
      throw new Error("Base URL path must not traverse upwards");
    }
    compiled = { root: `${parsed.origin}${prefix}`, origin: parsed.origin };
    if (baseCache.size >= BASE_CACHE_LIMIT) baseCache.clear();
    baseCache.set(baseUrl, compiled);
  }
  memoBaseKey = baseUrl;
  memoBase = compiled;
  return compiled;
}

/**
 * Compile a path template into literal chunks plus parameter names, so request
 * paths never re-run a regular expression or a replacement callback.
 */
function compileTemplate(template: string): CompiledTemplate {
  if (template === memoTemplateKey && memoTemplate !== undefined) return memoTemplate;
  let compiled = templateCache.get(template);
  if (compiled === undefined) {
    const literals: string[] = [];
    const paramNames: string[] = [];
    let cursor = 0;
    let open = template.indexOf("{", cursor);
    while (open >= 0) {
      const close = template.indexOf("}", open + 1);
      if (close <= open + 1) break;
      literals.push(template.slice(cursor, open));
      paramNames.push(template.slice(open + 1, close));
      cursor = close + 1;
      open = template.indexOf("{", cursor);
    }
    literals.push(template.slice(cursor));
    for (let i = 0; i < literals.length; i++) {
      const literal = literals[i] as string;
      if (literal.includes("/../") || literal.endsWith("/..")) {
        throw new Error("Path template must not traverse upwards");
      }
    }
    compiled = { literals, paramNames, paramSet: new Set(paramNames) };
    if (templateCache.size >= TEMPLATE_CACHE_LIMIT) templateCache.clear();
    templateCache.set(template, compiled);
  }
  memoTemplateKey = template;
  memoTemplate = compiled;
  return compiled;
}

/** Characters left untouched by `encodeURIComponent` (unreserved plus sub-delimiters). */
function isUnreserved(c: number): boolean {
  if (c >= 48 && c <= 57) return true;
  if (c >= 65 && c <= 90) return true;
  if (c >= 97 && c <= 122) return true;
  return c === 45 || c === 46 || c === 95 || c === 126 || c === 33 || c === 42 || c === 39 || c === 40 || c === 41;
}

/** ASCII characters left untouched by the form-urlencoded serializer. */
function isFormSafe(c: number): boolean {
  if (c >= 48 && c <= 57) return true;
  if (c >= 65 && c <= 90) return true;
  if (c >= 97 && c <= 122) return true;
  return c === 42 || c === 45 || c === 46 || c === 95;
}

const HEX = "0123456789ABCDEF";

/**
 * Validate and percent-encode one path segment.
 *
 * A single scan rejects traversal, separators and control characters, and only
 * allocates a new string when the value contains a character needing escaping.
 */
function encodePathSegment(value: string): string {
  if (value.length === 0) throw new Error("Unsafe path parameter: empty");
  let previousWasDot = false;
  let needsEncoding = false;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c === 46) {
      if (previousWasDot) throw new Error(`Unsafe path parameter: ${value}`);
      previousWasDot = true;
    } else {
      previousWasDot = false;
    }
    if (c === 47 || c === 92 || c === 10 || c === 13 || c === 0) {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    if (!isUnreserved(c)) needsEncoding = true;
  }
  return needsEncoding ? encodeURIComponent(value) : value;
}

/** Slow path for values containing non-ASCII code points. */
function encodeQueryComponentSlow(value: string): string {
  let out = "";
  for (const ch of value) {
    const cp = ch.codePointAt(0) as number;
    if (cp < 128) {
      out += isFormSafe(cp) ? ch : cp === 32 ? "+" : `%${HEX[(cp >> 4) & 15]}${HEX[cp & 15]}`;
    } else {
      out += encodeURIComponent(ch);
    }
  }
  return out;
}

/**
 * Percent-encode one query component exactly like `URLSearchParams`
 * (`application/x-www-form-urlencoded`), returning the input untouched when it
 * contains no character needing escaping.
 */
function encodeQueryComponent(value: string): string {
  let out = "";
  let last = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c < 128 && isFormSafe(c)) continue;
    if (c > 127) return encodeQueryComponentSlow(value);
    if (last !== i) out += value.slice(last, i);
    out += c === 32 ? "+" : `%${HEX[(c >> 4) & 15]}${HEX[c & 15]}`;
    last = i + 1;
  }
  return last === 0 ? value : out + value.slice(last);
}

/** Serialize query parameters without allocating `URLSearchParams`. */
function serializeQuery(query?: object): string {
  if (query === undefined || query === null) return "";
  const record = query as QueryRecord;
  let out = "";
  let separator = "?";
  for (const key in record) {
    const value = record[key];
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out += `${separator}${encodeQueryComponent(key)}=${encodeQueryComponent(String(value))}`;
      separator = "&";
    } else if (Array.isArray(value)) {
      const items = value as readonly unknown[];
      const encodedKey = encodeQueryComponent(key);
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item === undefined || item === null) continue;
        out += `${separator}${encodedKey}=${encodeQueryComponent(String(item))}`;
        separator = "&";
      }
    }
  }
  return out;
}

/**
 * Compile the (base URL, path template) pair into a specialized builder whose
 * literals are already joined with the origin, so a request only pays for
 * parameter validation, encoding and string concatenation.
 */
function compileBuilder(baseUrl: string, template: string): UrlBuilder {
  const base = compileBase(baseUrl);
  const compiled = compileTemplate(template);
  const literals = compiled.literals;
  const paramNames = compiled.paramNames;
  const count = paramNames.length;
  const first = literals[0] as string;
  const head = first.length === 0 || first.charCodeAt(0) === 47 ? `${base.root}${first}` : `${base.root}/${first}`;

  return (pathParams?: PathParams, query?: object): string => {
    let out = head;
    for (let i = 0; i < count; i++) {
      const name = paramNames[i] as string;
      const value = pathParams?.[name];
      if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
      out += encodePathSegment(value);
      out += literals[i + 1] as string;
    }
    return out + serializeQuery(query);
  };
}

function getBuilder(baseUrl: string, pathTemplate: string): UrlBuilder {
  const key = `${baseUrl}\u0000${pathTemplate}`;
  if (key === memoBuilderKey && memoBuilder !== undefined) return memoBuilder;
  let builder = builderCache.get(key);
  if (builder === undefined) {
    builder = compileBuilder(baseUrl, pathTemplate);
    if (builderCache.size >= BUILDER_CACHE_LIMIT) builderCache.clear();
    builderCache.set(key, builder);
  }
  memoBuilderKey = key;
  memoBuilder = builder;
  return builder;
}

/**
 * Resolve a path template plus query parameters into an absolute request URL.
 *
 * Returns the serialized URL as a string because that is exactly what `fetch`
 * consumes, so no `URL` object is allocated per request. Base URLs and templates
 * are compiled once, path parameters are validated and percent-encoded, and the
 * base path is proven at compile time to stay inside the configured origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: object
): string {
  return getBuilder(baseUrl, pathTemplate)(pathParams, query);
}

/**
 * Return the ordered path parameter names of a template, letting callers split
 * path parameters from query parameters without re-scanning on every request.
 */
export function pathParamNames(pathTemplate: string): readonly string[] {
  return compileTemplate(pathTemplate).paramNames;
}

/** Membership test for one path parameter of a template. */
export function isPathParam(pathTemplate: string, key: string): boolean {
  return compileTemplate(pathTemplate).paramSet.has(key);
}
