/**
 * Endpoint path templates for the Azure Network management API, shared by the
 * SDK client and its callers.
 */
import { sanitizePathParam } from "./security";

/** Root of every ARM network resource path. */
export const NETWORK_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

/** Virtual network gateway connection collection. */
export const CONNECTIONS = `${NETWORK_PREFIX}/connections`;

/** A single virtual network gateway connection. */
export const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;

/** Local network gateway collection. */
export const LOCAL_GATEWAYS = `${NETWORK_PREFIX}/localNetworkGateways`;

/** A single local network gateway. */
export const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;

/** Virtual network gateway collection. */
export const GATEWAYS = `${NETWORK_PREFIX}/virtualNetworkGateways`;

/** A single virtual network gateway. */
export const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/**
 * Substitute `{name}` placeholders in an endpoint template.
 *
 * Values are validated and percent-encoded by {@link sanitizePathParam}, so a
 * hostile value can never introduce a dot segment, an encoded separator or a
 * control character into the resolved path.
 *
 * @throws when the template is protocol-relative or a placeholder has no
 * non-empty value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  if (template.startsWith("//")) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return sanitizePathParam(name, value);
  });
}
