/**
 * OpenAPI path template expansion shared by the SDK client.
 *
 * Kept free of any runtime dependency so it can be tree-shaken into the
 * zero-dependency bundle.
 */

/** Rejects values that could split a header or request line. */
function assertNoInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a value containing CR or LF");
  }
  return value;
}

/**
 * Substitutes `{param}` placeholders in an OpenAPI path template.
 *
 * Resource names such as `accounts/pub-123` legitimately contain slashes, so
 * each segment is percent-encoded individually. Empty, `.` and `..` segments
 * are rejected so a parameter can never traverse outside the template.
 */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = assertNoInjection(String(value));
    return raw
      .split("/")
      .map((segment) => {
        if (segment === "" || segment === "." || segment === "..") {
          throw new Error(`Unsafe path parameter segment "${segment}" for ${key}`);
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}
