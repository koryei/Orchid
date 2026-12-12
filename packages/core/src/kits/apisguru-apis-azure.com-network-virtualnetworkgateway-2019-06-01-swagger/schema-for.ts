/** Per-operation input schema of the Virtual Network Gateway MCP tools. */
import { z } from "zod";
import { GATEWAY_PATHS } from "./endpoints";
import {
  ipsecParametersSchema,
  resetSharedKeySchema,
  resourceBodySchema,
  scopeSchema,
  scopeWith,
  sharedKeySchema,
  tagsSchema,
  vpnClientParametersSchema,
  vpnDeviceScriptSchema,
} from "./schemas";

/** Path templates whose body is a VPN client package/profile request. */
const VPN_CLIENT_TEMPLATES: readonly string[] = [GATEWAY_PATHS.generateClientPackage, GATEWAY_PATHS.generateProfile];

/** Input schema of one operation, keyed by its table path template. */
export function schemaFor(template: string, operationId: string): z.ZodTypeAny {
  if (template === GATEWAY_PATHS.advertisedRoutes) {
    return scopeWith(template, { peer: z.string().min(1).describe("IP address of the peer") });
  }
  if (template === GATEWAY_PATHS.bgpPeerStatus) {
    return scopeWith(template, { peer: z.string().min(1).optional().describe("IP address of the peer to query") });
  }
  if (template === GATEWAY_PATHS.reset) {
    return scopeWith(template, {
      gatewayVip: z.string().min(1).optional().describe("Gateway VIP for active-active gateways"),
    });
  }
  if (operationId.endsWith("_UpdateTags")) {
    return scopeSchema(template).merge(tagsSchema);
  }
  if (template === GATEWAY_PATHS.sharedKey && operationId.endsWith("_SetSharedKey")) {
    return scopeWith(template, { body: sharedKeySchema });
  }
  if (template === GATEWAY_PATHS.sharedKeyReset) {
    return scopeWith(template, { body: resetSharedKeySchema });
  }
  if (template === GATEWAY_PATHS.vpnDeviceScript) {
    return scopeWith(template, { body: vpnDeviceScriptSchema });
  }
  if (VPN_CLIENT_TEMPLATES.includes(template)) {
    return scopeWith(template, { body: vpnClientParametersSchema });
  }
  if (template === GATEWAY_PATHS.setIpsecParams) {
    return scopeWith(template, { body: ipsecParametersSchema });
  }
  if (operationId.endsWith("_CreateOrUpdate")) {
    return scopeWith(template, { body: resourceBodySchema });
  }
  return scopeSchema(template);
}
