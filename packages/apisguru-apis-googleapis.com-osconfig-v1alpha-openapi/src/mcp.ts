import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancelOperationRequest,
  type ClientOptions,
  type OSPolicyAssignment,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Google OS Config API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-osconfig-v1alpha-openapi";
const SERVER_VERSION = "0.0.1";

const jsonObject = z.record(z.string(), z.unknown());

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota purposes identifier"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
} as const;

const nameField = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/{project}/locations/{location}/osPolicyAssignments/{id}");

const parentField = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. projects/{project}/locations/{location}");

const pagingFields = {
  pageSize: z.number().int().nonnegative().optional().describe("Maximum number of results to return"),
  pageToken: z.string().min(1).optional().describe("Pagination token from a previous call"),
} as const;

const filterField = z.string().min(1).optional().describe("Filter expression (AIP-160) for the listing");

const viewField = z
  .enum(["INVENTORY_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .optional()
  .describe("Inventory view indicating what information should be included");

const deleteSchema = z.object({ name: nameField, ...commonFields }).strict();

const getOperationSchema = z.object({ name: nameField, view: viewField, ...commonFields }).strict();

const patchSchema = z
  .object({
    name: nameField,
    updateMask: z.string().min(1).optional().describe("Field mask selecting the fields to update"),
    body: jsonObject.optional().describe("OSPolicyAssignment resource to apply"),
    ...commonFields,
  })
  .strict();

const cancelSchema = z
  .object({
    name: nameField,
    body: jsonObject.optional().describe("CancelOperationRequest payload"),
    ...commonFields,
  })
  .strict();

const listRevisionsSchema = z.object({ name: nameField, ...pagingFields, ...commonFields }).strict();

const listInstanceOSPoliciesCompliancesSchema = z
  .object({ parent: parentField, filter: filterField, ...pagingFields, ...commonFields })
  .strict();

const listInventoriesSchema = z
  .object({ parent: parentField, filter: filterField, view: viewField, ...pagingFields, ...commonFields })
  .strict();

const listOSPolicyAssignmentsSchema = z
  .object({ parent: parentField, ...pagingFields, ...commonFields })
  .strict();

const createSchema = z
  .object({
    parent: parentField,
    osPolicyAssignmentId: z.string().min(1).optional().describe("Logical name of the OS policy assignment"),
    body: jsonObject.optional().describe("OSPolicyAssignment resource to create"),
    ...commonFields,
  })
  .strict();

const listReportsSchema = z
  .object({ parent: parentField, filter: filterField, ...pagingFields, ...commonFields })
  .strict();

const listVulnerabilityReportsSchema = z
  .object({ parent: parentField, filter: filterField, ...pagingFields, ...commonFields })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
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
      name: "os_policy_assignments_delete",
      description: "Delete an OS policy assignment and all of its revisions via DELETE /v1alpha/{name}.",
      method: "DELETE",
      path: "/v1alpha/{name}",
      operationId: "osconfig.projects.locations.osPolicyAssignments.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, (parsed) => client.deleteOSPolicyAssignment({ ...parsed })),
    },
    {
      name: "operations_get",
      description: "Get the latest state of a long-running operation via GET /v1alpha/{name}.",
      method: "GET",
      path: "/v1alpha/{name}",
      operationId: "osconfig.projects.locations.osPolicyAssignments.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) => run(getOperationSchema, input, (parsed) => client.getOperation({ ...parsed })),
    },
    {
      name: "os_policy_assignments_patch",
      description: "Update an existing OS policy assignment via PATCH /v1alpha/{name}.",
      method: "PATCH",
      path: "/v1alpha/{name}",
      operationId: "osconfig.projects.locations.osPolicyAssignments.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, (parsed) =>
          client.patchOSPolicyAssignment({
            ...parsed,
            body: parsed.body as OSPolicyAssignment | undefined,
          })
        ),
    },
    {
      name: "operations_cancel",
      description: "Start asynchronous cancellation of a long-running operation via POST /v1alpha/{name}:cancel.",
      method: "POST",
      path: "/v1alpha/{name}:cancel",
      operationId: "osconfig.projects.locations.osPolicyAssignments.operations.cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, (parsed) =>
          client.cancelOperation({
            ...parsed,
            body: parsed.body as CancelOperationRequest | undefined,
          })
        ),
    },
    {
      name: "os_policy_assignments_list_revisions",
      description: "List OS policy assignment revisions via GET /v1alpha/{name}:listRevisions.",
      method: "GET",
      path: "/v1alpha/{name}:listRevisions",
      operationId: "osconfig.projects.locations.osPolicyAssignments.listRevisions",
      inputSchema: listRevisionsSchema,
      handler: (input) =>
        run(listRevisionsSchema, input, (parsed) => client.listOSPolicyAssignmentRevisions({ ...parsed })),
    },
    {
      name: "instance_os_policies_compliances_list",
      description:
        "List OS policies compliance data for all VM instances in a zone via GET /v1alpha/{parent}/instanceOSPoliciesCompliances.",
      method: "GET",
      path: "/v1alpha/{parent}/instanceOSPoliciesCompliances",
      operationId: "osconfig.projects.locations.instanceOSPoliciesCompliances.list",
      inputSchema: listInstanceOSPoliciesCompliancesSchema,
      handler: (input) =>
        run(listInstanceOSPoliciesCompliancesSchema, input, (parsed) =>
          client.listInstanceOSPoliciesCompliances({ ...parsed })
        ),
    },
    {
      name: "inventories_list",
      description: "List inventory data for all VM instances in a zone via GET /v1alpha/{parent}/inventories.",
      method: "GET",
      path: "/v1alpha/{parent}/inventories",
      operationId: "osconfig.projects.locations.instances.inventories.list",
      inputSchema: listInventoriesSchema,
      handler: (input) =>
        run(listInventoriesSchema, input, (parsed) => client.listInventories({ ...parsed })),
    },
    {
      name: "os_policy_assignments_list",
      description: "List OS policy assignments under a parent via GET /v1alpha/{parent}/osPolicyAssignments.",
      method: "GET",
      path: "/v1alpha/{parent}/osPolicyAssignments",
      operationId: "osconfig.projects.locations.osPolicyAssignments.list",
      inputSchema: listOSPolicyAssignmentsSchema,
      handler: (input) =>
        run(listOSPolicyAssignmentsSchema, input, (parsed) =>
          client.listOSPolicyAssignments({ ...parsed })
        ),
    },
    {
      name: "os_policy_assignments_create",
      description: "Create an OS policy assignment via POST /v1alpha/{parent}/osPolicyAssignments.",
      method: "POST",
      path: "/v1alpha/{parent}/osPolicyAssignments",
      operationId: "osconfig.projects.locations.osPolicyAssignments.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed) =>
          client.createOSPolicyAssignment({
            ...parsed,
            body: parsed.body as OSPolicyAssignment | undefined,
          })
        ),
    },
    {
      name: "os_policy_assignment_reports_list",
      description: "List OS policy assignment reports for VM instances via GET /v1alpha/{parent}/reports.",
      method: "GET",
      path: "/v1alpha/{parent}/reports",
      operationId: "osconfig.projects.locations.instances.osPolicyAssignments.reports.list",
      inputSchema: listReportsSchema,
      handler: (input) =>
        run(listReportsSchema, input, (parsed) => client.listOSPolicyAssignmentReports({ ...parsed })),
    },
    {
      name: "vulnerability_reports_list",
      description: "List vulnerability reports for all VM instances via GET /v1alpha/{parent}/vulnerabilityReports.",
      method: "GET",
      path: "/v1alpha/{parent}/vulnerabilityReports",
      operationId: "osconfig.projects.locations.instances.vulnerabilityReports.list",
      inputSchema: listVulnerabilityReportsSchema,
      handler: (input) =>
        run(listVulnerabilityReportsSchema, input, (parsed) =>
          client.listVulnerabilityReports({ ...parsed })
        ),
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
