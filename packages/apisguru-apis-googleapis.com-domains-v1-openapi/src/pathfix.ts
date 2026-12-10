/**
 * Path-template expansion for OpenAPI paths such as `/v1/{parent}/registrations`.
 *
 * Slashes inside a parameter value are preserved (Google API resource names are
 * hierarchical, e.g. `projects/p/locations/global`) while every other character
 * is percent-encoded, which blocks path traversal and CRLF injection.
 */
export function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const segments = value.split("/");
    if (segments.some((segment) => segment === ".." || segment === ".")) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return segments.map((segment) => encodeURIComponent(segment)).join("/");
  });
}
