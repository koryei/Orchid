import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Assured Workloads API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-assuredworkloads-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().min(1).max(40).optional().describe("Quota identifier for the caller"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const jsonObject: z.ZodType<JsonObject> = z.record(z.unknown());

const deleteWorkloadSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Workload name: organizations/{org}/locations/{location}/workloads/{workload}"),
    etag: z.string().min(1).optional().describe("Etag that must match the server's etag"),
  })
  .strict();

const getViolationSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Violation resource name"),
  })
  .strict();

const patchWorkloadSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Workload resource name"),
    updateMask: z.string().min(1).optional().describe("Comma separated list of fields to update"),
    body: jsonObject.describe("Partial Workload payload"),
  })
  .strict();

const listOperationsSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Operation parent resource name"),
    filter: z.string().min(1).optional().describe("Standard list filter"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum page size"),
    pageToken: z.string().min(1).optional().describe("Token from a previous response"),
  })
  .strict();

const acknowledgeViolationSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Violation resource name to acknowledge"),
    body: jsonObject.describe("Acknowledge payload with comment and acknowledgeType"),
  })
  .strict();

const enableResourceMonitoringSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Workload resource name"),
  })
  .strict();

const mutatePartnerPermissionsSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Workload resource name"),
    body: jsonObject.describe("MutatePartnerPermissions request payload"),
  })
  .strict();

const restrictAllowedResourcesSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Workload resource name"),
    body: jsonObject.describe("RestrictAllowedResources request payload with restrictionType"),
  })
  .strict();

const listViolationsSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("Workload parent: organizations/{org}/locations/{location}/workloads/{workload}"),
    filter: z.string().min(1).optional().describe("Custom filter on violation properties"),
    intervalEndTime: z.string().min(1).optional().describe("End of the time window (RFC 3339)"),
    intervalStartTime: z.string().min(1).optional().describe("Start of the time window (RFC 3339)"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Page size"),
    pageToken: z.string().min(1).optional().describe("Token from a previous response"),
  })
  .strict();

const listWorkloadsSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("Parent resource: organizations/{org}/locations/{location}"),
    filter: z.string().min(1).optional().describe("Filter on workload properties"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Page size"),
    pageToken: z.string().min(1).optional().describe("Token from a previous response"),
  })
  .strict();

const createWorkloadSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("Parent resource: organizations/{org}/locations/{location}"),
    externalId: z.string().min(1).optional().describe("Billing breakdown identifier"),
    body: jsonObject.describe("Workload to create"),
  })
  .strict();

const analyzeWorkloadMoveSchema = z
  .object({
    ...commonShape,
    target: z.string().min(1).describe("Destination workload resource name"),
    assetTypes: z.array(z.string().min(1)).optional().describe("Asset types to analyze"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Page size"),
    pageToken: z.string().min(1).optional().describe("Token from a previous response"),
    project: z.string().min(1).optional().describe("Source project resource name"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_workload",
      description: "Delete a workload whose direct children are already deleted (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "assuredworkloads.organizations.locations.workloads.delete",
      inputSchema: deleteWorkloadSchema,
      handler: (input) => run(deleteWorkloadSchema, input, (parsed) => client.deleteWorkload(parsed)),
    },
    {
      name: "get_violation",
      description: "Retrieve a single Assured Workload violation by resource name (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "assuredworkloads.organizations.locations.workloads.violations.get",
      inputSchema: getViolationSchema,
      handler: (input) => run(getViolationSchema, input, (parsed) => client.getViolation(parsed)),
    },
    {
      name: "patch_workload",
      description: "Update a workload's display name or labels (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "assuredworkloads.organizations.locations.workloads.patch",
      inputSchema: patchWorkloadSchema,
      handler: (input) => run(patchWorkloadSchema, input, (parsed) => client.patchWorkload(parsed)),
    },
    {
      name: "list_operations",
      description: "List long-running operations for a resource (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "assuredworkloads.organizations.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) => run(listOperationsSchema, input, (parsed) => client.listOperations(parsed)),
    },
    {
      name: "acknowledge_violation",
      description: "Permanently acknowledge a compliance violation with a justification (POST /v1/{name}:acknowledge).",
      method: "POST",
      path: "/v1/{name}:acknowledge",
      operationId: "assuredworkloads.organizations.locations.workloads.violations.acknowledge",
      inputSchema: acknowledgeViolationSchema,
      handler: (input) => run(acknowledgeViolationSchema, input, (parsed) => client.acknowledgeViolation(parsed)),
    },
    {
      name: "enable_resource_monitoring",
      description: "Enable resource violation monitoring for a workload (POST /v1/{name}:enableResourceMonitoring).",
      method: "POST",
      path: "/v1/{name}:enableResourceMonitoring",
      operationId: "assuredworkloads.organizations.locations.workloads.enableResourceMonitoring",
      inputSchema: enableResourceMonitoringSchema,
      handler: (input) => run(enableResourceMonitoringSchema, input, (parsed) => client.enableResourceMonitoring(parsed)),
    },
    {
      name: "mutate_partner_permissions",
      description: "Update partner permission settings of a workload (PATCH /v1/{name}:mutatePartnerPermissions).",
      method: "PATCH",
      path: "/v1/{name}:mutatePartnerPermissions",
      operationId: "assuredworkloads.organizations.locations.workloads.mutatePartnerPermissions",
      inputSchema: mutatePartnerPermissionsSchema,
      handler: (input) => run(mutatePartnerPermissionsSchema, input, (parsed) => client.mutatePartnerPermissions(parsed)),
    },
    {
      name: "restrict_allowed_resources",
      description: "Restrict the list of resources allowed in a workload (POST /v1/{name}:restrictAllowedResources).",
      method: "POST",
      path: "/v1/{name}:restrictAllowedResources",
      operationId: "assuredworkloads.organizations.locations.workloads.restrictAllowedResources",
      inputSchema: restrictAllowedResourcesSchema,
      handler: (input) => run(restrictAllowedResourcesSchema, input, (parsed) => client.restrictAllowedResources(parsed)),
    },
    {
      name: "list_violations",
      description: "List violations in a workload, optionally across workloads with '-' (GET /v1/{parent}/violations).",
      method: "GET",
      path: "/v1/{parent}/violations",
      operationId: "assuredworkloads.organizations.locations.workloads.violations.list",
      inputSchema: listViolationsSchema,
      handler: (input) => run(listViolationsSchema, input, (parsed) => client.listViolations(parsed)),
    },
    {
      name: "list_workloads",
      description: "List Assured Workloads under a CRM node (GET /v1/{parent}/workloads).",
      method: "GET",
      path: "/v1/{parent}/workloads",
      operationId: "assuredworkloads.organizations.locations.workloads.list",
      inputSchema: listWorkloadsSchema,
      handler: (input) => run(listWorkloadsSchema, input, (parsed) => client.listWorkloads(parsed)),
    },
    {
      name: "create_workload",
      description: "Create an Assured Workload and return its long-running operation (POST /v1/{parent}/workloads).",
      method: "POST",
      path: "/v1/{parent}/workloads",
      operationId: "assuredworkloads.organizations.locations.workloads.create",
      inputSchema: createWorkloadSchema,
      handler: (input) => run(createWorkloadSchema, input, (parsed) => client.createWorkload(parsed)),
    },
    {
      name: "analyze_workload_move",
      description: "Analyze a hypothetical move of a source resource into a target workload (GET /v1/{target}:analyzeWorkloadMove).",
      method: "GET",
      path: "/v1/{target}:analyzeWorkloadMove",
      operationId: "assuredworkloads.organizations.locations.workloads.analyzeWorkloadMove",
      inputSchema: analyzeWorkloadMoveSchema,
      handler: (input) => run(analyzeWorkloadMoveSchema, input, (parsed) => client.analyzeWorkloadMove(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
