/** Replace `{name}` placeholders in an OpenAPI path template with encoded values. */
export function fillPath<Values extends object>(template: string, values: Values): string {
  const lookup = values as Record<string, string | number | undefined>;
  return template.replace(/\{([^}]+)\}/g, (match: string, name: string) => {
    const value = lookup[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}
