/**
 * Naming and template helpers of the DataShare route table.
 *
 * They mirror the conventions of `@factory/core`'s endpoint table but live
 * here so the SDK never has to load the whole core barrel.
 */

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `Shares_Get` becomes `shares_get`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `Shares_Get` becomes `Shares Get`, used in tool descriptions. */
export function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
