/**
 * Compact endpoint table: one short row per OpenAPI operation.
 *
 * Everything else (the SDK methods, `SDK_ENDPOINTS`, the MCP tool catalogue
 * and its Zod schemas) is derived from these rows.
 */

import type { EndpointSpec } from "./types";

/** One row of the endpoint table. */
export interface EndpointRow {
  /** HTTP method. */
  readonly method: string;
  /** OpenAPI path template with `{name}` placeholders. */
  readonly path: string;
  /** OpenAPI operation id. */
  readonly operationId: string;
  /** Name of the generated SDK method. */
  readonly alias: string;
  /** Extra arguments: `b` = JSON body, `q` = `$expand` query, empty = none. */
  readonly kind: "" | "b" | "q";
}

const S = "/subscriptions/{subscriptionId}";
const N = "/providers/Microsoft.Network";
const GW = `${S}/resourceGroups/{resourceGroupName}${N}/applicationGateways`;
const GWN = `${GW}/{applicationGatewayName}`;
const SSL = `${S}${N}/applicationGatewayAvailableSslOptions/default`;
const OP = "ApplicationGateways_";

function row(method: string, path: string, name: string, alias: string, kind: "" | "b" | "q" = ""): EndpointRow {
  return { method, path, operationId: `${OP}${name}`, alias, kind };
}

/** Every operation of the Application Gateway API, in document order. */
export const ENDPOINTS: readonly EndpointRow[] = [
  row("GET", SSL, "ListAvailableSslOptions", "listAvailableSslOptions"),
  row("GET", `${SSL}/predefinedPolicies`, "ListAvailableSslPredefinedPolicies", "listAvailableSslPredefinedPolicies"),
  row(
    "GET",
    `${SSL}/predefinedPolicies/{predefinedPolicyName}`,
    "GetSslPredefinedPolicy",
    "getSslPredefinedPolicy"
  ),
  row("GET", `${S}${N}/applicationGatewayAvailableWafRuleSets`, "ListAvailableWafRuleSets", "listAvailableWafRuleSets"),
  row("GET", `${S}${N}/applicationGateways`, "ListAll", "listAllApplicationGateways"),
  row("GET", GW, "List", "listApplicationGateways"),
  row("DELETE", GWN, "Delete", "deleteApplicationGateway"),
  row("GET", GWN, "Get", "getApplicationGateway"),
  row("PATCH", GWN, "UpdateTags", "updateApplicationGatewayTags", "b"),
  row("PUT", GWN, "CreateOrUpdate", "createOrUpdateApplicationGateway", "b"),
  row("POST", `${GWN}/backendhealth`, "BackendHealth", "backendHealth", "q"),
  row("POST", `${GWN}/start`, "Start", "startApplicationGateway"),
  row("POST", `${GWN}/stop`, "Stop", "stopApplicationGateway"),
];

/** Public endpoint manifest (100% of the OpenAPI document). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(
  ({ method, path, operationId }): EndpointSpec => ({ method, path, operationId })
);

/** Names of the `{placeholder}` segments of a path template. */
export function pathParams(template: string): readonly string[] {
  return (template.match(/\{[A-Za-z0-9_]+\}/g) ?? []).map((token) => token.slice(1, -1));
}
