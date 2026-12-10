/**
 * URL, query-string and XML helpers shared by the STS SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * or parameter can never redirect a request to a foreign host (SSRF guard), and
 * CRLF sequences are rejected before they reach a header.
 */

/** A value that can be serialised into a query string. */
export type QueryValue = string | number | boolean | undefined;

/** A flat map of query parameter names to values. */
export type QueryValues = Record<string, QueryValue>;

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Rejects header values containing CR or LF to prevent header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty values are dropped.
 */
export function appendQuery(path: string, params: QueryValues): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Escapes the five XML predefined entities. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Decodes the five XML predefined entities and numeric character references. */
export function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match: string, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");
}

/** Returns the raw inner content of the first `<tag>` element, if present. */
export function tagContent(xml: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(xml);
  return match?.[1];
}

/** Returns the decoded, trimmed text of the first `<tag>` element, if present. */
export function tagText(xml: string, tag: string): string | undefined {
  const content = tagContent(xml, tag);
  if (content === undefined) {
    return undefined;
  }
  return unescapeXml(content.trim());
}

/** Returns the inner content of every `<tag>` element, in document order. */
export function allTagContent(xml: string, tag: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  let match: RegExpExecArray | null = re.exec(xml);
  while (match !== null) {
    out.push(match[1] ?? "");
    match = re.exec(xml);
  }
  return out;
}
