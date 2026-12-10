/**
 * Path-template interpolation for the VTEX Payments Gateway SDK.
 *
 * Replaces every `{name}` placeholder with the matching encoded parameter and
 * refuses to build a URL when a required parameter is missing or empty.
 */
export function fillPath<P extends object>(template: string, params: P): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name} in ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}
