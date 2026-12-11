/**
 * Compact operation table of the Azure Network Watcher API.
 *
 * Every OpenAPI operation is one short row of `"<METHOD> <path>"` strings, so
 * the SDK manifest, the typed client methods and the MCP tool catalogue are all
 * derived from this single source instead of being written out by hand.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const W = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const M = `${W}/connectionMonitors/{connectionMonitorName}`;
const C = `${W}/packetCaptures/{packetCaptureName}`;
const P = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const G = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";

/** `"METHOD path"` rows, one per OpenAPI operation. */
export const ROUTES: readonly string[] = [
  `GET ${P}`,
  `GET ${G}`,
  `DELETE ${W}`,
  `GET ${W}`,
  `PATCH ${W}`,
  `PUT ${W}`,
  `POST ${W}/availableProvidersList`,
  `POST ${W}/azureReachabilityReport`,
  `POST ${W}/configureFlowLog`,
  `GET ${W}/connectionMonitors`,
  `DELETE ${M}`,
  `GET ${M}`,
  `PUT ${M}`,
  `POST ${M}/query`,
  `POST ${M}/start`,
  `POST ${M}/stop`,
  `POST ${W}/connectivityCheck`,
  `POST ${W}/ipFlowVerify`,
  `POST ${W}/networkConfigurationDiagnostic`,
  `POST ${W}/nextHop`,
  `GET ${W}/packetCaptures`,
  `DELETE ${C}`,
  `GET ${C}`,
  `PUT ${C}`,
  `POST ${C}/queryStatus`,
  `POST ${C}/stop`,
  `POST ${W}/queryFlowLogStatus`,
  `POST ${W}/queryTroubleshootResult`,
  `POST ${W}/securityGroupView`,
  `POST ${W}/topology`,
  `POST ${W}/troubleshoot`,
];

/**
 * Documented `operationId` of each row, in the same order as {@link ROUTES}.
 * Azure documents duplicates for a few `POST` actions, so the index is used to
 * keep every entry unique and stable.
 */
export const OPERATION_IDS: readonly string[] = [
  "NetworkWatchers_ListAll",
  "NetworkWatchers_List",
  "NetworkWatchers_Delete",
  "NetworkWatchers_Get",
  "NetworkWatchers_UpdateTags",
  "NetworkWatchers_CreateOrUpdate",
  "NetworkWatchers_ListAvailableProviders",
  "NetworkWatchers_GetAzureReachabilityReport",
  "NetworkWatchers_SetFlowLogConfiguration",
  "ConnectionMonitors_List",
  "ConnectionMonitors_Delete",
  "ConnectionMonitors_Get",
  "ConnectionMonitors_CreateOrUpdate",
  "ConnectionMonitors_Query",
  "ConnectionMonitors_Start",
  "ConnectionMonitors_Stop",
  "NetworkWatchers_CheckConnectivity",
  "NetworkWatchers_VerifyIPFlow",
  "NetworkWatchers_GetNetworkConfigurationDiagnostic",
  "NetworkWatchers_GetNextHop",
  "PacketCaptures_List",
  "PacketCaptures_Delete",
  "PacketCaptures_Get",
  "PacketCaptures_Create",
  "PacketCaptures_GetStatus",
  "PacketCaptures_Stop",
  "NetworkWatchers_GetFlowLogStatus",
  "NetworkWatchers_GetTroubleshootingResult",
  "NetworkWatchers_GetVMSecurityRules",
  "NetworkWatchers_GetTopology",
  "NetworkWatchers_GetTroubleshooting",
];

/** Split a `"METHOD path"` row into its method and path. */
export function splitRoute(row: string): { method: string; path: string } {
  const at = row.indexOf(" ");
  return { method: row.slice(0, at), path: row.slice(at + 1) };
}

/** Placeholder names of a path template, in order of appearance. */
export function pathParams(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Every operation of the OpenAPI document, derived from {@link ROUTES}. */
export const ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row, index) => {
  const { method, path } = splitRoute(row);
  return { method, path, operationId: OPERATION_IDS[index] ?? `${method}_${path}` };
});
