/**
 * Path-template helpers: splitting a template into path/headers/query keys,
 * filling `{name}` placeholders and encoding individual path parameters.
 *
 * They are kept out of the client entry so the shipped SDK bundle only carries
 * what the transport layer actually needs.
 */
import type { TemplateParts } from "./types";

/**
 * Splits a path template such as `/#X-Amz-Target=SWBExternalService.ListInstances`
 * into its HTTP path, header pairs and query keys.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, queryKeys: [], headers: {} };
  }
  const headers: Record<string, string> = {};
  const queryKeys: string[] = [];
  for (const part of template.slice(hashAt + 1).split("&")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      headers[part.slice(0, eq)] = part.slice(eq + 1);
    } else if (part.length > 0) {
      queryKeys.push(part);
    }
  }
  return { path: template.slice(0, hashAt), queryKeys, headers };
}

const TRAVERSAL = /(^|[/\\])\.\.?([/\\]|$)/;
const CONTROL_CHARS = /[\r\n\t\\\0]/;

function hasTraversal(raw: string): boolean {
  if (TRAVERSAL.test(raw)) {
    return true;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return true;
  }
  return decoded !== raw && (TRAVERSAL.test(decoded) || CONTROL_CHARS.test(decoded));
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads (including percent-encoded ones).
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (CONTROL_CHARS.test(raw) || hasTraversal(raw)) {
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
