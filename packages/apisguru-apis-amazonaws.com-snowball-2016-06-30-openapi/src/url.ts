/**
 * Origin-locked URL construction for the Snowball SDK.
 *
 * Every request URL is derived from a configured base origin, so a malicious
 * path or path parameter can never redirect a request to a foreign host.
 */

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

/** Query parameter bag accepted by {@link appendQuery}. */
export type QueryParams = Record<string, QueryValue>;

/**
 * Parsed OpenAPI path template.
 *
 * Snowball documents encode the operation in the path fragment, e.g.
 * `/#X-Amz-Target=AWSIESnowballJobManagementService.CancelJob`. Tokens of the
 * form `key=value` are fixed request parameters while bare tokens name
 * parameters whose values must be supplied by the caller.
 */
export interface TemplateSpec {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Parameters whose values are fixed by the template itself. */
  readonly fixed: Readonly<Record<string, string>>;
  /** Parameter names that the caller must supply a value for. */
  readonly requiredKeys: readonly string[];
}

/** Splits an OpenAPI path template into its HTTP path and query parameters. */
export function parseTemplate(template: string): TemplateSpec {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, fixed: {}, requiredKeys: [] };
  }
  const fixed: Record<string, string> = {};
  const requiredKeys: string[] = [];
  for (const rawToken of template.slice(hashAt + 1).split("&")) {
    const token = rawToken.trim();
    if (token.length === 0) {
      continue;
    }
    const eqAt = token.indexOf("=");
    if (eqAt < 0) {
      requiredKeys.push(token);
      continue;
    }
    fixed[token.slice(0, eqAt)] = token.slice(eqAt + 1);
  }
  return { path: template.slice(0, hashAt), fixed, requiredKeys };
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads. Slashes are encoded rather than rejected so
 * ARNs and job identifiers stay usable.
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
  params: Record<string, string | number | boolean | undefined>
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
 * Appends query parameters to `path`. `undefined`, `null` and empty string
 * values are dropped; array values are appended once per element.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const queryString = search.toString();
  if (queryString.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${queryString}${tail}`;
}
