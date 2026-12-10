/**
 * Path-template filling for REST-style endpoints such as
 * `/signing-profiles/{profileName}`.
 */

/**
 * Substitutes every `{name}` placeholder of `template` with the URI-encoded
 * value from `params`.
 *
 * @throws Error when a placeholder has no non-empty value.
 */
export function fillPath(
  template: string,
  params: Record<string, string | number | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Names of the placeholders of a path template, in order of appearance. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
