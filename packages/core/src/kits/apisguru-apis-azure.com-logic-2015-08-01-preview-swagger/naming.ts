/**
 * Naming helpers: the snake_case MCP tool name and the camelCase SDK method
 * name derived from an OpenAPI operation id such as `IntegrationAccounts_Get`.
 */

/** snake_case tool name of an operation id. */
export function toolName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  const snake = (value: string): string =>
    value
      .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
      .toLowerCase();
  return `${snake(group)}_${snake(action)}`;
}

/** camelCase SDK method name of an operation id. */
export function methodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}
