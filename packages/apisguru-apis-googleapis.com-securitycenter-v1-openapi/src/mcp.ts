/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Security
 * Command Center API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link SecurityCenterClient}.
 */
import { z } from "zod";
import { SecurityCenterClient } from "./client";
import type { QueryValue } from "./client";

/** A single MCP tool exposing one Security Command Center operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: SecurityCenterClient) => Promise<unknown>;
}

/** Declarative description of one endpoint-backed tool. */
interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly pathParams: Record<string, z.ZodString>;
  readonly query?: Record<string, z.ZodTypeAny>;
  readonly body?: z.ZodTypeAny;
}

// ---- shared primitives ----------------------------------------------------

const resourceName = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .describe(`${label}, for example projects/123/sources/456/findings/789`);

const nameParam = resourceName("Relative resource name");
const parentParam = resourceName("Parent resource name");
const resourceParam = resourceName("Resource name for the IAM policy");

const pageSize = z.number().int().positive().max(1000).optional().describe("Maximum results per page");
const pageToken = z.string().optional().describe("Continuation token from a previous response");
const filter = z.string().optional().describe("Filter expression applied to the collection");
const orderBy = z.string().optional().describe("SQL-like sort expression");
const readTime = z.string().optional().describe("RFC 3339 reference time for the query");
const compareDuration = z.string().optional().describe("Google duration used for state-change comparison");
const fieldMask = z.string().optional().describe("Comma separated list of response fields to include");
const updateMask = z.string().optional().describe("Comma separated list of mutable fields to update");

const googleGlobals = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Response data format"),
  prettyPrint: z.boolean().optional().describe("Indent the JSON response"),
  fields: z.string().optional().describe("Selector for a partial response"),
  quotaUser: z.string().optional().describe("Opaque quota identifier for the caller"),
};

const jsonBody = (label: string): z.ZodTypeAny =>
  z.record(z.string(), z.unknown()).describe(`${label} request body as a JSON object`);

const paging = { pageSize, pageToken };

// ---- tool factory ---------------------------------------------------------

function endpointTool(spec: ToolSpec): McpTool {
  const shape: Record<string, z.ZodTypeAny> = { ...spec.pathParams };
  shape.query = z
    .object({ ...googleGlobals, ...(spec.query ?? {}) })
    .strict()
    .optional()
    .describe("Query parameters");
  if (spec.body) {
    shape.body = spec.body.optional();
  }
  const inputSchema = z.object(shape).strict();
  const pathKeys = Object.keys(spec.pathParams);
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema,
    handler: async (args: unknown, client: SecurityCenterClient): Promise<unknown> => {
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const key of pathKeys) {
        pathParams[key] = String(parsed[key]);
      }
      const query = parsed.query as Record<string, QueryValue> | undefined;
      return client.request(spec.method, spec.path, { pathParams, query, body: parsed.body });
    },
  };
}

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  endpointTool({
    name: "delete_custom_module",
    description: "Deletes a resident SecurityHealthAnalytics custom module and all of its descendants.",
    method: "DELETE",
    path: "/v1/{name}",
    pathParams: { name: nameParam.describe("Custom module name") },
    query: { ...googleGlobals },
  }),
  endpointTool({
    name: "get_effective_custom_module",
    description: "Retrieves an effective SecurityHealthAnalytics custom module at a hierarchy level.",
    method: "GET",
    path: "/v1/{name}",
    pathParams: { name: nameParam.describe("Effective custom module name") },
    query: { ...paging, filter },
  }),
  endpointTool({
    name: "patch_external_system",
    description: "Updates the external SIEM/SOAR system record attached to a finding.",
    method: "PATCH",
    path: "/v1/{name}",
    pathParams: { name: nameParam.describe("External system resource name") },
    query: { updateMask },
    body: jsonBody("GoogleCloudSecuritycenterV1ExternalSystem"),
  }),
  endpointTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    pathParams: { name: nameParam.describe("Operation name to cancel") },
    query: { ...googleGlobals },
  }),
  endpointTool({
    name: "set_finding_mute",
    description: "Updates the mute state of a finding.",
    method: "POST",
    path: "/v1/{name}:setMute",
    pathParams: { name: nameParam.describe("Finding name") },
    query: { ...googleGlobals },
    body: jsonBody("SetMuteRequest"),
  }),
  endpointTool({
    name: "set_finding_state",
    description: "Updates the active/inactive state of a finding.",
    method: "POST",
    path: "/v1/{name}:setState",
    pathParams: { name: nameParam.describe("Finding name") },
    query: { ...googleGlobals },
    body: jsonBody("SetFindingStateRequest"),
  }),
  endpointTool({
    name: "list_assets",
    description: "Lists an organization's, folder's or project's Security Command Center assets.",
    method: "GET",
    path: "/v1/{parent}/assets",
    pathParams: { parent: parentParam },
    query: { ...paging, filter, orderBy, readTime, compareDuration, fieldMask },
  }),
  endpointTool({
    name: "group_assets",
    description: "Filters assets and groups them by the requested properties.",
    method: "POST",
    path: "/v1/{parent}/assets:group",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("GroupAssetsRequest"),
  }),
  endpointTool({
    name: "run_asset_discovery",
    description: "Runs asset discovery for an organization, tracked as a long-running operation.",
    method: "POST",
    path: "/v1/{parent}/assets:runDiscovery",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("RunAssetDiscoveryRequest"),
  }),
  endpointTool({
    name: "list_attack_paths",
    description: "Lists attack paths for simulation results or valued resources.",
    method: "GET",
    path: "/v1/{parent}/attackPaths",
    pathParams: { parent: parentParam },
    query: { ...paging, filter },
  }),
  endpointTool({
    name: "list_big_query_exports",
    description: "Lists BigQuery export configurations under a parent.",
    method: "GET",
    path: "/v1/{parent}/bigQueryExports",
    pathParams: { parent: parentParam },
    query: { ...paging },
  }),
  endpointTool({
    name: "create_big_query_export",
    description: "Creates a BigQuery export configuration delivering findings to a dataset.",
    method: "POST",
    path: "/v1/{parent}/bigQueryExports",
    pathParams: { parent: parentParam },
    query: { bigQueryExportId: z.string().optional().describe("Client supplied unique export identifier") },
    body: jsonBody("GoogleCloudSecuritycenterV1BigQueryExport"),
  }),
  endpointTool({
    name: "list_custom_modules",
    description: "Lists resident and inherited SecurityHealthAnalytics custom modules.",
    method: "GET",
    path: "/v1/{parent}/customModules",
    pathParams: { parent: parentParam },
    query: { ...paging },
  }),
  endpointTool({
    name: "create_custom_module",
    description: "Creates a resident SecurityHealthAnalytics custom module and its inherited copies.",
    method: "POST",
    path: "/v1/{parent}/customModules",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("GoogleCloudSecuritycenterV1SecurityHealthAnalyticsCustomModule"),
  }),
  endpointTool({
    name: "list_descendant_custom_modules",
    description: "Lists all resident SecurityHealthAnalytics custom modules under a parent and its descendants.",
    method: "GET",
    path: "/v1/{parent}/customModules:listDescendant",
    pathParams: { parent: parentParam },
    query: { ...paging },
  }),
  endpointTool({
    name: "simulate_custom_module",
    description: "Simulates a SecurityHealthAnalytics custom module against a resource.",
    method: "POST",
    path: "/v1/{parent}/customModules:simulate",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("SimulateSecurityHealthAnalyticsCustomModuleRequest"),
  }),
  endpointTool({
    name: "list_effective_custom_modules",
    description: "Lists effective SecurityHealthAnalytics custom modules for a parent.",
    method: "GET",
    path: "/v1/{parent}/effectiveCustomModules",
    pathParams: { parent: parentParam },
    query: { ...paging },
  }),
  endpointTool({
    name: "list_findings",
    description: "Lists findings for an organization, folder, project or source.",
    method: "GET",
    path: "/v1/{parent}/findings",
    pathParams: { parent: parentParam },
    query: { ...paging, filter, orderBy, readTime, compareDuration, fieldMask },
  }),
  endpointTool({
    name: "create_finding",
    description: "Creates a finding under an existing source.",
    method: "POST",
    path: "/v1/{parent}/findings",
    pathParams: { parent: parentParam },
    query: { findingId: z.string().optional().describe("Client supplied unique finding identifier") },
    body: jsonBody("Finding"),
  }),
  endpointTool({
    name: "bulk_mute_findings",
    description: "Kicks off a long-running operation that bulk mutes findings matching a filter.",
    method: "POST",
    path: "/v1/{parent}/findings:bulkMute",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("BulkMuteFindingsRequest"),
  }),
  endpointTool({
    name: "group_findings",
    description: "Filters findings and groups them by the requested properties.",
    method: "POST",
    path: "/v1/{parent}/findings:group",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("GroupFindingsRequest"),
  }),
  endpointTool({
    name: "list_mute_configs",
    description: "Lists mute configurations under a parent.",
    method: "GET",
    path: "/v1/{parent}/muteConfigs",
    pathParams: { parent: parentParam },
    query: { ...paging },
  }),
  endpointTool({
    name: "create_mute_config",
    description: "Creates a mute configuration for findings.",
    method: "POST",
    path: "/v1/{parent}/muteConfigs",
    pathParams: { parent: parentParam },
    query: { muteConfigId: z.string().optional().describe("Client supplied unique mute config identifier") },
    body: jsonBody("GoogleCloudSecuritycenterV1MuteConfig"),
  }),
  endpointTool({
    name: "list_notification_configs",
    description: "Lists Pub/Sub notification configurations under a parent.",
    method: "GET",
    path: "/v1/{parent}/notificationConfigs",
    pathParams: { parent: parentParam },
    query: { ...paging },
  }),
  endpointTool({
    name: "create_notification_config",
    description: "Creates a Pub/Sub notification configuration.",
    method: "POST",
    path: "/v1/{parent}/notificationConfigs",
    pathParams: { parent: parentParam },
    query: { configId: z.string().optional().describe("Client supplied unique notification config identifier") },
    body: jsonBody("NotificationConfig"),
  }),
  endpointTool({
    name: "list_resource_value_configs",
    description: "Lists resource value configurations used by attack path simulations.",
    method: "GET",
    path: "/v1/{parent}/resourceValueConfigs",
    pathParams: { parent: parentParam },
    query: { ...paging },
  }),
  endpointTool({
    name: "batch_create_resource_value_configs",
    description: "Creates multiple resource value configurations for an organization.",
    method: "POST",
    path: "/v1/{parent}/resourceValueConfigs:batchCreate",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("BatchCreateResourceValueConfigsRequest"),
  }),
  endpointTool({
    name: "list_sources",
    description: "Lists every source belonging to an organization, folder or project.",
    method: "GET",
    path: "/v1/{parent}/sources",
    pathParams: { parent: parentParam },
    query: { ...paging },
  }),
  endpointTool({
    name: "create_source",
    description: "Creates a finding source.",
    method: "POST",
    path: "/v1/{parent}/sources",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("Source"),
  }),
  endpointTool({
    name: "list_valued_resources",
    description: "Lists valued resources for a set of simulation results.",
    method: "GET",
    path: "/v1/{parent}/valuedResources",
    pathParams: { parent: parentParam },
    query: { ...paging, filter, orderBy },
  }),
  endpointTool({
    name: "validate_event_threat_detection_custom_module",
    description: "Validates an Event Threat Detection custom module configuration.",
    method: "POST",
    path: "/v1/{parent}:validateCustomModule",
    pathParams: { parent: parentParam },
    query: { ...googleGlobals },
    body: jsonBody("ValidateEventThreatDetectionCustomModuleRequest"),
  }),
  endpointTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy on a source.",
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    pathParams: { resource: resourceParam },
    query: { ...googleGlobals },
    body: jsonBody("GetIamPolicyRequest"),
  }),
  endpointTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a source.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    pathParams: { resource: resourceParam },
    query: { ...googleGlobals },
    body: jsonBody("SetIamPolicyRequest"),
  }),
  endpointTool({
    name: "test_iam_permissions",
    description: "Returns the permissions the caller holds on a source.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    pathParams: { resource: resourceParam },
    query: { ...googleGlobals },
    body: jsonBody("TestIamPermissionsRequest"),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: SecurityCenterClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
