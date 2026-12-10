import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DenyAssignment,
  type DenyAssignmentListResult,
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

/** Semantic MCP server exposing every operation of the Azure Deny Assignments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-authorization-authorization-denyassignmentgetcalls-2018-07-01-prev";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/denyAssignments";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/denyAssignments";
const RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/denyAssignments";
const BY_ID_PATH = "/{denyAssignmentId}";
const SCOPE_PATH = "/{scope}/providers/Microsoft.Authorization/denyAssignments";
const SCOPE_ID_PATH = "/{scope}/providers/Microsoft.Authorization/denyAssignments/{denyAssignmentId}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2018-07-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "OData filter. Use $filter=atScope() for all deny assignments at or above the scope, " +
      "$filter=denyAssignmentName eq '{name}' to search by name, $filter=principalId eq '{id}' " +
      "for a principal, or $filter=gdprExportPrincipalId eq '{id}' for GDPR export"
  );

const scopeSchema = z
  .string()
  .min(1)
  .describe("The scope of the deny assignments, e.g. subscriptions/subId");

const denyAssignmentIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the deny assignment, or a fully qualified deny assignment ID");

const listSubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, filter: filterSchema, apiVersion: apiVersionSchema })
  .strict();

const listResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: z.string().min(1).describe("The namespace of the resource provider"),
    parentResourcePath: z.string().min(1).describe("The parent resource identity"),
    resourceType: z.string().min(1).describe("The resource type of the resource"),
    resourceName: z.string().min(1).describe("The name of the resource to get deny assignments for"),
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getByIdSchema = z
  .object({ denyAssignmentId: denyAssignmentIdSchema, apiVersion: apiVersionSchema })
  .strict();

const listScopeSchema = z
  .object({ scope: scopeSchema, filter: filterSchema, apiVersion: apiVersionSchema })
  .strict();

const getSchema = z
  .object({
    scope: scopeSchema,
    denyAssignmentId: denyAssignmentIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "deny_assignments_list",
      description: `Gets all deny assignments for the subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "DenyAssignments_List",
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(listSubscriptionSchema, input, async (parsed): Promise<DenyAssignmentListResult> =>
          client.denyAssignmentsList({
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "deny_assignments_list_for_resource_group",
      description: `Gets deny assignments for a resource group from GET ${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "DenyAssignments_ListForResourceGroup",
      inputSchema: listResourceGroupSchema,
      handler: (input) =>
        run(listResourceGroupSchema, input, async (parsed): Promise<DenyAssignmentListResult> =>
          client.denyAssignmentsListForResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "deny_assignments_list_for_resource",
      description: `Gets deny assignments for a resource from GET ${RESOURCE_PATH}.`,
      method: "GET",
      path: RESOURCE_PATH,
      operationId: "DenyAssignments_ListForResource",
      inputSchema: listResourceSchema,
      handler: (input) =>
        run(listResourceSchema, input, async (parsed): Promise<DenyAssignmentListResult> =>
          client.denyAssignmentsListForResource({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceProviderNamespace: parsed.resourceProviderNamespace,
            parentResourcePath: parsed.parentResourcePath,
            resourceType: parsed.resourceType,
            resourceName: parsed.resourceName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "deny_assignments_get_by_id",
      description: `Gets a deny assignment by its fully qualified ID from GET ${BY_ID_PATH}.`,
      method: "GET",
      path: BY_ID_PATH,
      operationId: "DenyAssignments_GetById",
      inputSchema: getByIdSchema,
      handler: (input) =>
        run(getByIdSchema, input, async (parsed): Promise<DenyAssignment> =>
          client.denyAssignmentsGetById({
            denyAssignmentId: parsed.denyAssignmentId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "deny_assignments_list_for_scope",
      description: `Gets deny assignments for a scope from GET ${SCOPE_PATH}.`,
      method: "GET",
      path: SCOPE_PATH,
      operationId: "DenyAssignments_ListForScope",
      inputSchema: listScopeSchema,
      handler: (input) =>
        run(listScopeSchema, input, async (parsed): Promise<DenyAssignmentListResult> =>
          client.denyAssignmentsListForScope({
            scope: parsed.scope,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "deny_assignments_get",
      description: `Gets the specified deny assignment from GET ${SCOPE_ID_PATH}.`,
      method: "GET",
      path: SCOPE_ID_PATH,
      operationId: "DenyAssignments_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DenyAssignment> =>
          client.denyAssignmentsGet({
            scope: parsed.scope,
            denyAssignmentId: parsed.denyAssignmentId,
            apiVersion: parsed.apiVersion,
          })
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
