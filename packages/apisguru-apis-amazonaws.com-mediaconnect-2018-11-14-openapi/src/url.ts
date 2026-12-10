/**
 * Origin-locked URL construction for the MediaConnect SDK.
 *
 * Every request URL is derived from a configured base origin, so a hostile
 * path or path parameter can never redirect a request to a foreign host.
 */

/** Query value types understood by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined | null | readonly (string | number)[];

/** Query parameter bag understood by {@link appendQuery}. */
export type QueryParams = { [key: string]: QueryValue };

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the fragment, e.g. `#tagKeys`. */
  readonly fragmentKeys: string[];
}

/**
 * Splits an OpenAPI path template such as `/tags/{resourceArn}#tagKeys` into
 * the HTTP path (`/tags/{resourceArn}`) and the query keys named by the
 * fragment (`["tagKeys"]`). The fragment is documentation in the OpenAPI
 * document; on the wire those values travel as query parameters.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, fragmentKeys: [] };
  }
  const fragmentKeys = template
    .slice(hashAt + 1)
    .split("&")
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
  return { path: template.slice(0, hashAt), fragmentKeys };
}

/**
 * Reports whether a required query value is absent. `undefined`, `null`,
 * empty strings and empty arrays all count as missing.
 */
export function isMissingQueryValue(value: unknown): boolean {
  if (value === undefined || value === null || value === "") {
    return true;
  }
  return Array.isArray(value) && value.length === 0;
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads. Slashes are encoded rather than rejected so
 * ARNs stay usable.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || /(^|[/\\])\.\.?([/\\]|$)/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: { [key: string]: string | number | boolean | undefined }
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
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

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element.
 *
 * Accepts any plain object so typed request shapes need no index signature.
 */
export function appendQuery(path: string, params: object): string {
  const search = new URLSearchParams();
  for (const [key, raw] of Object.entries(params as Record<string, unknown>)) {
    if (raw === undefined || raw === null || raw === "") {
      continue;
    }
    if (Array.isArray(raw)) {
      for (const item of raw as unknown[]) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(raw));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}
