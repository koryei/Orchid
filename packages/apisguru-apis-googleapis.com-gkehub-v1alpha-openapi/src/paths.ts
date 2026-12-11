function encodePart(part: string): string {
  // A dot segment would be collapsed by URL normalisation and could walk out
  // of the template's own path, so hostile values are refused outright.
  if (part === "." || part === "..") {
    throw new Error("Refusing to interpolate a dot path segment");
  }
  return encodeURIComponent(part);
}

function encodeSegment(value: string): string {
  return value.split("/").map(encodePart).join("/");
}

/**
 * Fills `{name}` placeholders in an OpenAPI path template.
 * Every placeholder must be provided; missing ones raise an error.
 * Slashes inside a value are preserved (Google resource names are
 * multi-segment paths), while every other character (including CR/LF) is
 * percent-encoded. Dot segments are rejected so a value can never traverse
 * out of the template's own path.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}
