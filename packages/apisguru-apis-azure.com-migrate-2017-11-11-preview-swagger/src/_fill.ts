/**
 * Shared Web-Standards-only helpers for the Azure Migrate SDK.
 */

/** Substitutes `{name}` placeholders in an OpenAPI path template. */
export function fillPath(template: string, params: object): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value: unknown = Reflect.get(params, key);
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** Rejects header values containing CRLF (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}
