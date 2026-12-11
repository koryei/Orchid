/**
 * Compact operation table for the Meshery API (0.4.27).
 *
 * One row per OpenAPI operation: `"METHOD /path tool_name [sdkMethod]"`. Both
 * the SDK client and the MCP server derive everything they expose from this
 * table, so the endpoint surface is declared exactly once.
 */

/** A parsed operation row. */
export interface Row {
  readonly method: string;
  readonly path: string;
  readonly name: string;
  readonly sdk: string;
}

/** Raw operation rows, in OpenAPI document order. */
export const ROWS: readonly string[] = [
  "GET /api/application/ list_applications",
  "POST /api/application/ save_application",
  "DELETE /api/application/deploy delete_application_deploy",
  "POST /api/application/deploy deploy_application",
  "DELETE /api/application/{id} delete_application",
  "GET /api/application/{id} get_application getMesheryApplication",
  "GET /api/filter list_filters",
  "POST /api/filter save_filter",
  "GET /api/filter/file/{id} get_filter_file",
  "DELETE /api/filter/{id} delete_filter",
  "GET /api/filter/{id} get_filter getMesheryFilter",
  "GET /api/oam/{type} list_oam_objects",
  "POST /api/oam/{type} register_oam_object",
  "GET /api/pattern list_patterns",
  "POST /api/pattern save_pattern postPatternFile",
  "DELETE /api/pattern/deploy undeploy_pattern",
  "POST /api/pattern/deploy deploy_pattern",
  "DELETE /api/pattern/{id} delete_pattern",
  "GET /api/pattern/{id} get_pattern",
  "GET /api/perf/profile run_perf_test",
  "GET /api/perf/profile/result list_perf_results",
  "GET /api/perf/profile/result/{id} get_perf_result",
  "GET /api/provider select_provider choiceProvider",
  "GET /api/provider/capabilities get_provider_capabilities",
  "GET /api/provider/extension get_provider_extensions",
  "GET /api/providers list_providers getProvidersList",
  "DELETE /api/system/adapter/manage delete_adapter_config",
  "POST /api/system/adapter/manage save_adapter_config",
  "POST /api/system/adapter/operation run_adapter_operation",
  "GET /api/system/adapters list_system_adapters",
  "DELETE /api/system/kubernetes delete_kubernetes_config deleteK8sConfig",
  "POST /api/system/kubernetes save_kubernetes_config",
  "POST /api/system/kubernetes/contexts list_kubernetes_contexts",
  "GET /api/system/kubernetes/ping ping_kubernetes",
  "GET /api/system/meshsync/grafana get_meshsync_grafana",
  "GET /api/system/meshsync/prometheus get_meshsync_prometheus",
  "GET /api/system/sync sync_session",
  "GET /api/system/version get_system_version",
  "POST /api/telemetry/metrics/board_import import_prometheus_board",
  "POST /api/telemetry/metrics/boards save_prometheus_board",
  "DELETE /api/telemetry/metrics/config delete_prometheus_config",
  "GET /api/telemetry/metrics/config get_prometheus_config",
  "POST /api/telemetry/metrics/config save_prometheus_config",
  "GET /api/telemetry/metrics/grafana/boards list_grafana_boards",
  "POST /api/telemetry/metrics/grafana/boards save_grafana_boards",
  "DELETE /api/telemetry/metrics/grafana/config delete_grafana_config",
  "GET /api/telemetry/metrics/grafana/config get_grafana_config",
  "POST /api/telemetry/metrics/grafana/config save_grafana_config",
  "GET /api/telemetry/metrics/grafana/ping ping_grafana",
  "GET /api/telemetry/metrics/grafana/query query_grafana",
  "GET /api/telemetry/metrics/grafana/scan scan_grafana",
  "GET /api/telemetry/metrics/ping ping_prometheus",
  "GET /api/telemetry/metrics/query query_prometheus",
  "GET /api/telemetry/metrics/static-board get_prometheus_static_board",
  "GET /api/user/login login",
  "GET /api/user/logout logout",
  "GET /api/user/performance/profiles list_performance_profiles",
  "POST /api/user/performance/profiles save_performance_profile",
  "GET /api/user/performance/profiles/results list_all_performance_results",
  "DELETE /api/user/performance/profiles/{id} delete_performance_profile",
  "GET /api/user/performance/profiles/{id} get_performance_profile",
  "GET /api/user/performance/profiles/{id}/results list_profile_results",
  "GET /api/user/performance/profiles/{id}/run run_profile_test",
  "GET /api/user/prefs get_user_prefs",
  "POST /api/user/prefs update_user_prefs",
  "DELETE /api/user/prefs/perf delete_load_preferences",
  "GET /api/user/prefs/perf get_load_preferences",
  "POST /api/user/prefs/perf save_load_preferences",
  "GET /api/user/schedules list_schedules getSchedules",
  "POST /api/user/schedules create_schedule",
  "DELETE /api/user/schedules/{id} delete_schedule",
  "GET /api/user/schedules/{id} get_schedule",
  "GET /api/user/token get_token",
  "POST /api/user/token post_token",
  "GET /provider get_provider_ui",
];

/**
 * Query parameter names accepted by an operation, keyed by its path.
 * Operations absent from this map take a request body instead.
 */
export const QUERY: Readonly<Record<string, readonly string[]>> = {
  "/api/provider": ["provider"],
  "/api/system/adapter/manage": ["adapter"],
  "/api/system/adapter/operation": ["adapter", "query", "customBody", "namespace", "deleteOp"],
  "/api/system/adapters": ["adapter"],
  "/api/telemetry/metrics/grafana/boards": ["dashboardSearch"],
  "/api/user/prefs/perf": ["uuid"],
};

/** camelCase form of a snake_case tool name. */
export function methodName(name: string): string {
  return name.replace(/_(.)/g, (_match, char: string) => char.toUpperCase());
}

/** Splits one raw row into its method, path, tool name and SDK method name. */
export function parseRow(row: string): Row {
  const [method = "", path = "", name = "", sdk] = row.split(" ");
  return { method, path, name, sdk: sdk ?? methodName(name) };
}

/** Every operation of the OpenAPI document. */
export const ENDPOINTS: readonly Row[] = ROWS.map(parseRow);

/** Names of the `{param}` templates appearing in a path. */
export function pathParams(path: string): string[] {
  const found: string[] = [];
  for (const part of path.split("/")) {
    if (part.startsWith("{") && part.endsWith("}")) {
      found.push(part.slice(1, -1));
    }
  }
  return found;
}
