/**
 * Small naming and path helpers of the Opto 22 PAC Control kit: operation id
 * to method/tool names and `{placeholder}` extraction of a path template.
 */

/** Path parameter names of a template, in declaration order. */
export function pathNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `readDeviceDetails` becomes `read_device_details`, the MCP tool name. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `readDeviceDetails` becomes `Read device details`, a tool description. */
export function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** camelCase method name derived from an operationId. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}
