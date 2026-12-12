/**
 * HTTP plumbing shared by the GitLab v3 client: defaults, header sanitising,
 * retry backoff, path-parameter encoding and query/form serialisation.
 */
import type { QueryValue } from "./types";

/** Default API root from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://gitlab.com/api";
/** Statuses worth retrying (rate limit and transient gateway errors). */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
/** Matches `{name}` placeholders inside a path template. */
export const PATH_PARAM = /\{([^}]+)\}/g;

/** Reject CR/LF in a header value (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Encode one path parameter, refusing traversal, separators and control characters. */
export function encodePathParam(name: string, value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter for ${name}: ${raw}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Control character in path parameter ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Append query values, repeating a key for arrays and skipping nullish ones. */
export function appendQuery(
  url: URL,
  query: Record<string, QueryValue | readonly QueryValue[]> | undefined
): void {
  if (!query) {
    return;
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) {
          url.searchParams.append(key, String(item));
        }
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

/** Serialise a body record as `application/x-www-form-urlencoded`. */
export function toForm(body: Record<string, QueryValue | readonly QueryValue[]>): URLSearchParams {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) {
          form.append(key, String(item));
        }
      }
    } else {
      form.set(key, String(value));
    }
  }
  return form;
}

/** Names of the `{param}` placeholders of a path template, in order. */
export function pathParamsOf(pathTemplate: string): readonly string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}
