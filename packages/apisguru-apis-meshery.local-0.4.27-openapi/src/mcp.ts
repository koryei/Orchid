/**
 * Semantic MCP (Model Context Protocol) server surface for the Meshery API
 * (0.4.27).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link MesheryClient}.
 */
import { z } from "zod";
import { MesheryClient } from "./client";

/** A single MCP tool exposing one Meshery API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: MesheryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly call: (client: MesheryClient, input: z.infer<S>) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler validates untrusted
 * input against the tool's schema before calling the SDK client.
 */
function op<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (args: unknown, client: MesheryClient): Promise<unknown> =>
      spec.call(client, spec.inputSchema.parse(args)),
  };
}

// ---- shared input schemas --------------------------------------------------

const noArgs = z.object({}).strict();

const idArgs = z
  .object({ id: z.string().min(1).describe("Resource identifier") })
  .strict();

const typeArgs = z
  .object({ type: z.string().min(1).describe("OAM object type: trait, scope or workload") })
  .strict();

const bodyArgs = z
  .object({ body: z.unknown().optional().describe("Request body, as documented by the OpenAPI operation") })
  .strict();

const requiredBodyArgs = z
  .object({ body: z.unknown().describe("Request body, as documented by the OpenAPI operation") })
  .strict();

const adapterQuery = z
  .object({ adapter: z.string().optional().describe("Adapter location/name") })
  .strict();

const uuidQuery = z
  .object({ uuid: z.string().optional().describe("UUID of the stored load test preference") })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  op({
    name: "list_applications",
    description: "Returns requests for all Meshery Applications.",
    method: "GET",
    path: "/api/application/",
    inputSchema: noArgs,
    call: (c) => c.getApplicationFileRequest(),
  }),
  op({
    name: "save_application",
    description: "Save an attached Meshery Application File.",
    method: "POST",
    path: "/api/application/",
    inputSchema: bodyArgs,
    call: (c, i) => c.postApplicationFileRequest(i.body),
  }),
  op({
    name: "delete_application_deploy",
    description: "Delete a deployed application file with the request.",
    method: "DELETE",
    path: "/api/application/deploy",
    inputSchema: bodyArgs,
    call: (c, i) => c.deleteApplicationFile(i.body),
  }),
  op({
    name: "deploy_application",
    description: "Deploy an attached application file with the request.",
    method: "POST",
    path: "/api/application/deploy",
    inputSchema: bodyArgs,
    call: (c, i) => c.postDeployApplicationFile(i.body),
  }),
  op({
    name: "delete_application",
    description: "Deletes a Meshery application file with the given id.",
    method: "DELETE",
    path: "/api/application/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.deleteMesheryApplicationFile(i.id),
  }),
  op({
    name: "get_application",
    description: "Fetches the Meshery Application saved by the current user with the given id.",
    method: "GET",
    path: "/api/application/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.getMesheryApplication(i.id),
  }),
  op({
    name: "list_filters",
    description: "Returns all the Meshery Filters saved by the current user.",
    method: "GET",
    path: "/api/filter",
    inputSchema: noArgs,
    call: (c) => c.getFilterFile(),
  }),
  op({
    name: "save_filter",
    description: "Used to save or update a Meshery Filter.",
    method: "POST",
    path: "/api/filter",
    inputSchema: bodyArgs,
    call: (c, i) => c.postFilterFile(i.body),
  }),
  op({
    name: "get_filter_file",
    description: "Returns the Meshery Filter file saved by the current user with the given id.",
    method: "GET",
    path: "/api/filter/file/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.getFilterFiles(i.id),
  }),
  op({
    name: "delete_filter",
    description: "Deletes a Meshery filter with the given id.",
    method: "DELETE",
    path: "/api/filter/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.deleteMesheryFilter(i.id),
  }),
  op({
    name: "get_filter",
    description: "Fetches the Meshery Filter with the given id.",
    method: "GET",
    path: "/api/filter/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.getMesheryFilter(i.id),
  }),
  op({
    name: "list_oam_objects",
    description: "Getting list of workloads, traits or scopes registered by an adapter.",
    method: "GET",
    path: "/api/oam/{type}",
    inputSchema: typeArgs,
    call: (c, i) => c.getOamObjects(i.type),
  }),
  op({
    name: "register_oam_object",
    description: "Adding a workload, trait or scope for adapter capability registration.",
    method: "POST",
    path: "/api/oam/{type}",
    inputSchema: z.object({ type: z.string().min(1), body: z.unknown().optional() }).strict(),
    call: (c, i) => c.postOamObjects(i.type, i.body),
  }),
  op({
    name: "list_patterns",
    description: "Returns the list of all the patterns saved by the current user with their details.",
    method: "GET",
    path: "/api/pattern",
    inputSchema: noArgs,
    call: (c) => c.getPatternFiles(),
  }),
  op({
    name: "save_pattern",
    description: "Edit or update a Meshery pattern.",
    method: "POST",
    path: "/api/pattern",
    inputSchema: bodyArgs,
    call: (c, i) => c.postPatternFile(i.body),
  }),
  op({
    name: "undeploy_pattern",
    description: "Delete a deployed pattern with the request.",
    method: "DELETE",
    path: "/api/pattern/deploy",
    inputSchema: bodyArgs,
    call: (c, i) => c.deleteDeployPattern(i.body),
  }),
  op({
    name: "deploy_pattern",
    description: "Deploy an attached pattern with the request.",
    method: "POST",
    path: "/api/pattern/deploy",
    inputSchema: bodyArgs,
    call: (c, i) => c.postDeployPattern(i.body),
  }),
  op({
    name: "delete_pattern",
    description: "Deletes a Meshery pattern with the given id.",
    method: "DELETE",
    path: "/api/pattern/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.deleteMesheryPattern(i.id),
  }),
  op({
    name: "get_pattern",
    description: "Fetches the pattern with the given id.",
    method: "GET",
    path: "/api/pattern/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.getMesheryPattern(i.id),
  }),
  op({
    name: "run_perf_test",
    description: "Runs the load test with the given parameters.",
    method: "GET",
    path: "/api/perf/profile",
    inputSchema: bodyArgs,
    call: (c, i) => c.runPerfTest(i.body),
  }),
  op({
    name: "list_perf_results",
    description: "Returns pages of all the perf results from the Remote Provider.",
    method: "GET",
    path: "/api/perf/profile/result",
    inputSchema: noArgs,
    call: (c) => c.getAllPerfResults(),
  }),
  op({
    name: "get_perf_result",
    description: "Returns an individual result from the provider.",
    method: "GET",
    path: "/api/perf/profile/result/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.getSinglePerfResult(i.id),
  }),
  op({
    name: "select_provider",
    description: "Update the choice of provider in the system.",
    method: "GET",
    path: "/api/provider",
    inputSchema: z.object({ provider: z.string().optional() }).strict(),
    call: (c, i) => c.choiceProvider({ provider: i.provider }),
  }),
  op({
    name: "get_provider_capabilities",
    description: "Returns the capabilities.json for the provider.",
    method: "GET",
    path: "/api/provider/capabilities",
    inputSchema: noArgs,
    call: (c) => c.getProviderCapabilities(),
  }),
  op({
    name: "get_provider_extensions",
    description: "Serves React components from the provider package.",
    method: "GET",
    path: "/api/provider/extension",
    inputSchema: noArgs,
    call: (c) => c.getReactComponents(),
  }),
  op({
    name: "list_providers",
    description: "Returns the available list of providers.",
    method: "GET",
    path: "/api/providers",
    inputSchema: noArgs,
    call: (c) => c.getProvidersList(),
  }),
  op({
    name: "delete_adapter_config",
    description: "Used to delete adapter configuration.",
    method: "DELETE",
    path: "/api/system/adapter/manage",
    inputSchema: adapterQuery,
    call: (c, i) => c.deleteAdapterConfig({ adapter: i.adapter }),
  }),
  op({
    name: "save_adapter_config",
    description: "Used to persist adapter configuration.",
    method: "POST",
    path: "/api/system/adapter/manage",
    inputSchema: bodyArgs,
    call: (c, i) => c.postAdapterConfig(i.body),
  }),
  op({
    name: "run_adapter_operation",
    description: "Used to send operations to the adapters.",
    method: "POST",
    path: "/api/system/adapter/operation",
    inputSchema: z
      .object({
        adapter: z.string().optional(),
        query: z.string().optional(),
        customBody: z.string().optional(),
        namespace: z.string().optional(),
        deleteOp: z.string().optional(),
      })
      .strict(),
    call: (c, i) =>
      c.postAdapterOperation({
        adapter: i.adapter,
        query: i.query,
        customBody: i.customBody,
        namespace: i.namespace,
        deleteOp: i.deleteOp,
      }),
  }),
  op({
    name: "list_system_adapters",
    description: "Fetches and returns all adapters and pings them.",
    method: "GET",
    path: "/api/system/adapters",
    inputSchema: adapterQuery,
    call: (c, i) => c.getSystemAdapters({ adapter: i.adapter }),
  }),
  op({
    name: "delete_kubernetes_config",
    description: "Used to delete the Kubernetes config from the system.",
    method: "DELETE",
    path: "/api/system/kubernetes",
    inputSchema: noArgs,
    call: (c) => c.deleteK8sConfig(),
  }),
  op({
    name: "save_kubernetes_config",
    description: "Used to add a Kubernetes config to the system.",
    method: "POST",
    path: "/api/system/kubernetes",
    inputSchema: bodyArgs,
    call: (c, i) => c.postK8sConfig(i.body),
  }),
  op({
    name: "list_kubernetes_contexts",
    description: "Returns the context list for a given Kubernetes config.",
    method: "POST",
    path: "/api/system/kubernetes/contexts",
    inputSchema: bodyArgs,
    call: (c, i) => c.postK8sContexts(i.body),
  }),
  op({
    name: "ping_kubernetes",
    description: "Fetches the server version to simulate a ping.",
    method: "GET",
    path: "/api/system/kubernetes/ping",
    inputSchema: noArgs,
    call: (c) => c.getKubernetesPing(),
  }),
  op({
    name: "get_meshsync_grafana",
    description: "Fetches Prometheus and Grafana service details.",
    method: "GET",
    path: "/api/system/meshsync/grafana",
    inputSchema: noArgs,
    call: (c) => c.meshSyncGrafana(),
  }),
  op({
    name: "get_meshsync_prometheus",
    description: "Fetches Prometheus service details.",
    method: "GET",
    path: "/api/system/meshsync/prometheus",
    inputSchema: noArgs,
    call: (c) => c.meshSyncPrometheus(),
  }),
  op({
    name: "sync_session",
    description: "Used to send session data to the UI for an initial sync.",
    method: "GET",
    path: "/api/system/sync",
    inputSchema: noArgs,
    call: (c) => c.systemSync(),
  }),
  op({
    name: "get_system_version",
    description: "Returns the running Meshery version.",
    method: "GET",
    path: "/api/system/version",
    inputSchema: noArgs,
    call: (c) => c.getSystemVersion(),
  }),
  op({
    name: "import_prometheus_board",
    description: "Used for importing a Grafana board for Prometheus.",
    method: "POST",
    path: "/api/telemetry/metrics/board_import",
    inputSchema: bodyArgs,
    call: (c, i) => c.postPrometheusBoardImport(i.body),
  }),
  op({
    name: "save_prometheus_board",
    description: "Used to persist the selected board and panels.",
    method: "POST",
    path: "/api/telemetry/metrics/boards",
    inputSchema: requiredBodyArgs,
    call: (c, i) => c.postPrometheusBoard(i.body),
  }),
  op({
    name: "delete_prometheus_config",
    description: "Used for deleting the Prometheus configuration.",
    method: "DELETE",
    path: "/api/telemetry/metrics/config",
    inputSchema: noArgs,
    call: (c) => c.deletePrometheusConfig(),
  }),
  op({
    name: "get_prometheus_config",
    description: "Used for fetching the Prometheus configuration.",
    method: "GET",
    path: "/api/telemetry/metrics/config",
    inputSchema: noArgs,
    call: (c) => c.getPrometheusConfig(),
  }),
  op({
    name: "save_prometheus_config",
    description: "Used for persisting the Prometheus configuration.",
    method: "POST",
    path: "/api/telemetry/metrics/config",
    inputSchema: bodyArgs,
    call: (c, i) => c.postPrometheusConfig(i.body),
  }),
  op({
    name: "list_grafana_boards",
    description: "Used for fetching Grafana boards and panels.",
    method: "GET",
    path: "/api/telemetry/metrics/grafana/boards",
    inputSchema: z.object({ dashboardSearch: z.string().optional() }).strict(),
    call: (c, i) => c.getGrafanaBoards({ dashboardSearch: i.dashboardSearch }),
  }),
  op({
    name: "save_grafana_boards",
    description: "Used to persist Grafana boards and panel selections.",
    method: "POST",
    path: "/api/telemetry/metrics/grafana/boards",
    inputSchema: bodyArgs,
    call: (c, i) => c.postGrafanaBoards(i.body),
  }),
  op({
    name: "delete_grafana_config",
    description: "Used for deleting the Grafana configuration.",
    method: "DELETE",
    path: "/api/telemetry/metrics/grafana/config",
    inputSchema: noArgs,
    call: (c) => c.deleteGrafanaConfig(),
  }),
  op({
    name: "get_grafana_config",
    description: "Used for fetching the Grafana configuration.",
    method: "GET",
    path: "/api/telemetry/metrics/grafana/config",
    inputSchema: noArgs,
    call: (c) => c.getGrafanaConfig(),
  }),
  op({
    name: "save_grafana_config",
    description: "Used for persisting the Grafana configuration.",
    method: "POST",
    path: "/api/telemetry/metrics/grafana/config",
    inputSchema: requiredBodyArgs,
    call: (c, i) => c.postGrafanaConfig(i.body),
  }),
  op({
    name: "ping_grafana",
    description: "Used to initiate a Grafana ping.",
    method: "GET",
    path: "/api/telemetry/metrics/grafana/ping",
    inputSchema: noArgs,
    call: (c) => c.getGrafanaPing(),
  }),
  op({
    name: "query_grafana",
    description: "Used for handling Grafana queries.",
    method: "GET",
    path: "/api/telemetry/metrics/grafana/query",
    inputSchema: noArgs,
    call: (c) => c.getGrafanaQuery(),
  }),
  op({
    name: "scan_grafana",
    description: "Fetches and returns Grafana.",
    method: "GET",
    path: "/api/telemetry/metrics/grafana/scan",
    inputSchema: noArgs,
    call: (c) => c.getGrafana(),
  }),
  op({
    name: "ping_prometheus",
    description: "Used to ping Prometheus.",
    method: "GET",
    path: "/api/telemetry/metrics/ping",
    inputSchema: noArgs,
    call: (c) => c.getPrometheusPing(),
  }),
  op({
    name: "query_prometheus",
    description: "Used for Prometheus queries.",
    method: "GET",
    path: "/api/telemetry/metrics/query",
    inputSchema: noArgs,
    call: (c) => c.getPrometheusQuery(),
  }),
  op({
    name: "get_prometheus_static_board",
    description: "Used to fetch the static board.",
    method: "GET",
    path: "/api/telemetry/metrics/static-board",
    inputSchema: noArgs,
    call: (c) => c.getPrometheusStaticBoard(),
  }),
  op({
    name: "login",
    description: "Redirects the user for auth or issues a session.",
    method: "GET",
    path: "/api/user/login",
    inputSchema: noArgs,
    call: (c) => c.getUserLogin(),
  }),
  op({
    name: "logout",
    description: "Redirects the user for auth or issues a session on logout.",
    method: "GET",
    path: "/api/user/logout",
    inputSchema: noArgs,
    call: (c) => c.getUserLogout(),
  }),
  op({
    name: "list_performance_profiles",
    description: "Returns the list of all the performance profiles saved by the current user.",
    method: "GET",
    path: "/api/user/performance/profiles",
    inputSchema: noArgs,
    call: (c) => c.getPerformanceProfiles(),
  }),
  op({
    name: "save_performance_profile",
    description: "Save a performance profile using the current provider's persistence mechanism.",
    method: "POST",
    path: "/api/user/performance/profiles",
    inputSchema: bodyArgs,
    call: (c, i) => c.savePerformanceProfile(i.body),
  }),
  op({
    name: "list_all_performance_results",
    description: "Returns pages of all the performance results from the Remote Provider.",
    method: "GET",
    path: "/api/user/performance/profiles/results",
    inputSchema: noArgs,
    call: (c) => c.getAllPerformanceResults(),
  }),
  op({
    name: "delete_performance_profile",
    description: "Deletes a performance profile with the given id.",
    method: "DELETE",
    path: "/api/user/performance/profiles/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.deletePerformanceProfile(i.id),
  }),
  op({
    name: "get_performance_profile",
    description: "Returns a single performance profile with the given id.",
    method: "GET",
    path: "/api/user/performance/profiles/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.getSinglePerformanceProfile(i.id),
  }),
  op({
    name: "list_profile_results",
    description: "Fetches pages of results from the Remote Provider for the given profile id.",
    method: "GET",
    path: "/api/user/performance/profiles/{id}/results",
    inputSchema: idArgs,
    call: (c, i) => c.getProfileResults(i.id),
  }),
  op({
    name: "run_profile_test",
    description: "Runs the load test for the given performance profile id.",
    method: "GET",
    path: "/api/user/performance/profiles/{id}/run",
    inputSchema: idArgs,
    call: (c, i) => c.runPerformanceTest(i.id),
  }),
  op({
    name: "get_user_prefs",
    description: "Returns the User Load Test Preferences.",
    method: "GET",
    path: "/api/user/prefs",
    inputSchema: noArgs,
    call: (c) => c.getUserTestPrefs(),
  }),
  op({
    name: "update_user_prefs",
    description: "Updates the User Load Test Preferences.",
    method: "POST",
    path: "/api/user/prefs",
    inputSchema: bodyArgs,
    call: (c, i) => c.postUserTestPrefs(i.body),
  }),
  op({
    name: "delete_load_preferences",
    description: "Used for deleting load test preferences.",
    method: "DELETE",
    path: "/api/user/prefs/perf",
    inputSchema: uuidQuery,
    call: (c, i) => c.deleteLoadPreferences({ uuid: i.uuid }),
  }),
  op({
    name: "get_load_preferences",
    description: "Used for fetching load test preferences.",
    method: "GET",
    path: "/api/user/prefs/perf",
    inputSchema: uuidQuery,
    call: (c, i) => c.getLoadPreferences({ uuid: i.uuid }),
  }),
  op({
    name: "save_load_preferences",
    description: "Used for persisting load test preferences.",
    method: "POST",
    path: "/api/user/prefs/perf",
    inputSchema: bodyArgs,
    call: (c, i) => c.postLoadPreferences(i.body),
  }),
  op({
    name: "list_schedules",
    description: "Returns the list of all the schedules saved by the current user.",
    method: "GET",
    path: "/api/user/schedules",
    inputSchema: noArgs,
    call: (c) => c.getSchedules(),
  }),
  op({
    name: "create_schedule",
    description: "Save a schedule using the current provider's persistence mechanism.",
    method: "POST",
    path: "/api/user/schedules",
    inputSchema: bodyArgs,
    call: (c, i) => c.postSchedules(i.body),
  }),
  op({
    name: "delete_schedule",
    description: "Deletes a schedule with the given id.",
    method: "DELETE",
    path: "/api/user/schedules/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.deleteSchedules(i.id),
  }),
  op({
    name: "get_schedule",
    description: "Fetches and returns the schedule with the given id.",
    method: "GET",
    path: "/api/user/schedules/{id}",
    inputSchema: idArgs,
    call: (c, i) => c.getSingleSchedule(i.id),
  }),
  op({
    name: "get_token",
    description: "Returns the token from the actual provider in a file.",
    method: "GET",
    path: "/api/user/token",
    inputSchema: noArgs,
    call: (c) => c.getTokenProvider(),
  }),
  op({
    name: "post_token",
    description: "Receives the token from the actual provider.",
    method: "POST",
    path: "/api/user/token",
    inputSchema: bodyArgs,
    call: (c, i) => c.postTokenProvider(i.body),
  }),
  op({
    name: "get_provider_ui",
    description: "Serves the provider UI.",
    method: "GET",
    path: "/provider",
    inputSchema: noArgs,
    call: (c) => c.getProvider(),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: MesheryClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
