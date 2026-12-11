/** `VirtualNetworkGateways_Get` becomes `virtualNetworkGatewaysGet`. */
export function methodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action}`;
}
