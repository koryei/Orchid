/**
 * ARM path templates shared by the SDK client and the MCP server so both
 * always describe exactly the same set of OpenAPI operations.
 */
import { assertSafePath, assertSafePathSegment } from "./guard";

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const PROVIDER = "providers/Microsoft.Network";
const NETWORK_WATCHERS = `${RESOURCE_GROUPS}/${PROVIDER}/networkWatchers`;
const NETWORK_WATCHER = `${NETWORK_WATCHERS}/{networkWatcherName}`;
const CONNECTION_MONITORS = `${NETWORK_WATCHER}/connectionMonitors`;
const CONNECTION_MONITOR = `${CONNECTION_MONITORS}/{connectionMonitorName}`;
const PACKET_CAPTURES = `${NETWORK_WATCHER}/packetCaptures`;
const PACKET_CAPTURE = `${PACKET_CAPTURES}/{packetCaptureName}`;

/** Every path template of the Network Watcher OpenAPI document. */
export const API_PATHS = {
  watchersBySubscription: `${SUBSCRIPTIONS}/${PROVIDER}/networkWatchers`,
  watchersByResourceGroup: NETWORK_WATCHERS,
  watcher: NETWORK_WATCHER,
  availableProvidersList: `${NETWORK_WATCHER}/availableProvidersList`,
  azureReachabilityReport: `${NETWORK_WATCHER}/azureReachabilityReport`,
  configureFlowLog: `${NETWORK_WATCHER}/configureFlowLog`,
  connectionMonitors: CONNECTION_MONITORS,
  connectionMonitor: CONNECTION_MONITOR,
  connectionMonitorQuery: `${CONNECTION_MONITOR}/query`,
  connectionMonitorStart: `${CONNECTION_MONITOR}/start`,
  connectionMonitorStop: `${CONNECTION_MONITOR}/stop`,
  connectivityCheck: `${NETWORK_WATCHER}/connectivityCheck`,
  ipFlowVerify: `${NETWORK_WATCHER}/ipFlowVerify`,
  nextHop: `${NETWORK_WATCHER}/nextHop`,
  packetCaptures: PACKET_CAPTURES,
  packetCapture: PACKET_CAPTURE,
  packetCaptureQueryStatus: `${PACKET_CAPTURE}/queryStatus`,
  packetCaptureStop: `${PACKET_CAPTURE}/stop`,
  queryFlowLogStatus: `${NETWORK_WATCHER}/queryFlowLogStatus`,
  queryTroubleshootResult: `${NETWORK_WATCHER}/queryTroubleshootResult`,
  securityGroupView: `${NETWORK_WATCHER}/securityGroupView`,
  topology: `${NETWORK_WATCHER}/topology`,
  troubleshoot: `${NETWORK_WATCHER}/troubleshoot`,
} as const;

/** Base shape of the parameters accepted by an operation. */
export interface PathParams {
  /** `api-version` query parameter; defaults to the client value. */
  readonly apiVersion?: string;
}

const PLACEHOLDER = /\{(\w+)\}/g;

/** Every `{placeholder}` name declared by a path template. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Replace every `{placeholder}` of a path template with a validated, encoded
 * value. Hostile values (traversal, encoded slashes, CRLF) are rejected.
 */
export function fillPath(template: string, params: PathParams): string {
  assertSafePath(template);
  const values = new Map<string, string>(
    Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  );
  return template.replace(PLACEHOLDER, (_match: string, key: string) => {
    const value = values.get(key);
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return assertSafePathSegment(key, value);
  });
}
