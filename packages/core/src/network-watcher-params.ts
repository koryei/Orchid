/**
 * Expands `{name}` placeholders of a route template with sanitized values.
 */

/** Placeholder names (`subscriptionId`, ...) used by a path template. */
export function watcherParamNames(template: string): readonly string[] {
  return Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] as string);
}
