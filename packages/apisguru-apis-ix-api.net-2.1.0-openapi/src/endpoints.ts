import type { EndpointSpec } from "./api";

/**
 * One row per OpenAPI operation: `"METHOD /path operationId"`.
 *
 * Keeping the table as plain strings is what makes the SDK tiny: every route,
 * its path parameters and its operation id are recovered by splitting the row
 * instead of being typed out again as objects or per-endpoint methods.
 */
const ROWS: readonly string[] = [
  "GET /accounts accounts_list",
  "POST /accounts accounts_create",
  "DELETE /accounts/{id} accounts_destroy",
  "GET /accounts/{id} accounts_read",
  "PATCH /accounts/{id} accounts_partial_update",
  "PUT /accounts/{id} accounts_update",
  "POST /auth/refresh auth_token_refresh",
  "POST /auth/token auth_token_create",
  "GET /connections connections_list",
  "GET /connections/{id} connections_read",
  "GET /contacts contacts_list",
  "POST /contacts contacts_create",
  "DELETE /contacts/{id} contacts_destroy",
  "GET /contacts/{id} contacts_read",
  "PATCH /contacts/{id} contacts_partial_update",
  "PUT /contacts/{id} contacts_update",
  "GET /devices devices_list",
  "GET /devices/{id} devices_read",
  "GET /facilities facilities_list",
  "GET /facilities/{id} facilities_read",
  "GET /health api_health_read",
  "GET /implementation api_implementation_read",
  "GET /ips ips_list",
  "POST /ips ips_create",
  "GET /ips/{id} ips_read",
  "PATCH /ips/{id} ips_partial_update",
  "PUT /ips/{id} ips_update",
  "GET /macs macs_list",
  "POST /macs macs_create",
  "DELETE /macs/{id} macs_destroy",
  "GET /macs/{id} macs_read",
  "GET /member-joining-rules member_joining_rules_list",
  "POST /member-joining-rules member_joining_rules_create",
  "DELETE /member-joining-rules/{id} member_joining_rules_destroy",
  "GET /member-joining-rules/{id} member_joining_rules_read",
  "PATCH /member-joining-rules/{id} member_joining_rules_partial_update",
  "PUT /member-joining-rules/{id} member_joining_rules_update",
  "GET /metro-area-networks metro_area_networks_list",
  "GET /metro-area-networks/{id} metro_area_networks_read",
  "GET /metro-areas metro_areas_list",
  "GET /metro-areas/{id} metro_areas_read",
  "GET /network-feature-configs network_feature_configs_list",
  "POST /network-feature-configs network_feature_configs_create",
  "DELETE /network-feature-configs/{id} network_feature_configs_destroy",
  "GET /network-feature-configs/{id} network_feature_configs_read",
  "PATCH /network-feature-configs/{id} network_feature_configs_partial_update",
  "PUT /network-feature-configs/{id} network_feature_configs_update",
  "GET /network-features network_features_list",
  "GET /network-features/{id} network_features_read",
  "GET /network-service-configs network_service_configs_list",
  "POST /network-service-configs network_service_configs_create",
  "DELETE /network-service-configs/{id} network_service_configs_destroy",
  "GET /network-service-configs/{id} network_service_configs_read",
  "PATCH /network-service-configs/{id} network_service_configs_partial_update",
  "PUT /network-service-configs/{id} network_service_configs_update",
  "GET /network-service-configs/{id}/cancellation-policy network_service_config_cancellation_policy_read",
  "GET /network-services network_services_list",
  "POST /network-services network_services_create",
  "DELETE /network-services/{id} network_services_destroy",
  "GET /network-services/{id} network_services_read",
  "PATCH /network-services/{id} network_services_partial_update",
  "PUT /network-services/{id} network_services_update",
  "GET /network-services/{id}/cancellation-policy network_service_cancellation_policy_read",
  "DELETE /network-services/{id}/change-request network_service_change_request_destroy",
  "GET /network-services/{id}/change-request network_service_change_request_read",
  "POST /network-services/{id}/change-request network-service-change-request_create",
  "GET /pops pops_list",
  "GET /pops/{id} pops_read",
  "GET /ports ports_list",
  "GET /ports/{id} ports_read",
  "GET /product-offerings product_offerings_list",
  "GET /product-offerings/{id} product_offerings_read",
  "GET /role-assignments role_assignments_list",
  "POST /role-assignments role_assignments_create",
  "DELETE /role-assignments/{assignment_id} role_assignments_destroy",
  "GET /role-assignments/{assignment_id} role_assignments_read",
  "GET /roles roles_list",
  "GET /roles/{id} roles_read",
];

/** Parse one row into its OpenAPI operation descriptor. */
export function parseRow(row: string): EndpointSpec {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
}

/** 100% of the operations defined in the IX-API OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(parseRow);

/** `{name}` placeholders of a route, in declaration order. */
export function pathParams(path: string): readonly string[] {
  const found: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !found.includes(name)) {
      found.push(name);
    }
  }
  return found;
}

/** `accounts_read` -> `accountsRead`, `network-service-change-request_create` -> ... */
export function methodName(operationId: string): string {
  const camel = operationId.replace(/[^A-Za-z0-9]+(.)?/g, (_all, next: string | undefined) =>
    next === undefined ? "" : next.toUpperCase()
  );
  return camel.replace(/^[A-Z]/, (first) => first.toLowerCase());
}
