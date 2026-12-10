function encodeSegment(value: string): string {
  return value
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

/**
 * Fills `{name}` placeholders in an OpenAPI path template.
 * Every placeholder must be provided; missing ones raise an error.
 * Slashes inside a value are preserved (Google resource names are
 * multi-segment paths), while every other character is percent-encoded.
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
