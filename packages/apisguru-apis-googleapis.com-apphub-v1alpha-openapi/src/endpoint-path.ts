/**
 * Path-template utilities shared by the SDK manifest and the MCP tools.
 */
import { MAX_PATH_PARAM, SecurityError, sanitize } from "./hardening";

const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

/** Names of the `{placeholder}` slots of a path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** True when a value tries to escape its template slot or carry a URL scheme. */
export function isHostileSegment(value: string): boolean {
  if (value.length > MAX_PATH_PARAM) {
    return true;
  }
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    const lowered = current.toLowerCase();
    if (
      lowered.includes("..") ||
      lowered.includes("\\") ||
      lowered.includes("://") ||
      lowered.includes("%2f") ||
      lowered.includes("%5c") ||
      lowered.includes("%00") ||
      lowered.includes("\u0000")
    ) {
      return true;
    }
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return true;
    }
    if (next === current) {
      return false;
    }
    current = next;
  }
  return true;
}

/** Percent-encode a path parameter after validating it. */
export function encodePathSegment(value: string, label: string): string {
  sanitize(value, `path parameter ${label}`);
  if (isHostileSegment(value)) {
    throw new SecurityError(`Invalid path parameter ${label}: traversal blocked`);
  }
  return encodeURIComponent(value);
}

/** Expand a template with already-validated parameters. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(PLACEHOLDER, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new SecurityError(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(value, key);
  });
}
