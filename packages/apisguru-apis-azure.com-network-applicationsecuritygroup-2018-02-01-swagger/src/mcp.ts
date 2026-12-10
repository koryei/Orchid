import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationSecurityGroup,
  type ApplicationSecurityGroupListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Network Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationsecuritygroup-2018-02-01-swagger";
const SERVER_VERSION = "2018-02-01";

const subscription = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription identifier; falls back to the client configuration");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query value, e.g. 2018-02-01");

const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group, e.g. rg1");

const applicationSecurityGroupName = z
  .string()
  .min(1)
  .describe("The name of the application security group, e.g. test-asg");

const propertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("Provisioning state of the resource"),
    resourceGuid: z.string().optional().describe("Unique resource GUID"),
  })
  .strict()
  .describe("Application security group properties");

const applicationSecurityGroupSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("Read-only entity tag"),
    properties: propertiesSchema.optional(),
  })
  .strict()
  .describe("An application security group in a resource group");

const listAllSchema = z
  .object({ subscriptionId: subscription, apiVersion })
  .strict();

const listSchema = z
  .object({ subscriptionId: subscription, resourceGroupName, apiVersion })
  .strict();

const getSchema = z
  .object({ subscriptionId: subscription, resourceGroupName, applicationSecurityGroupName, apiVersion })
  .strict();

const deleteSchema = z
  .object({ subscriptionId: subscription, resourceGroupName, applicationSecurityGroupName, apiVersion })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscription,
    resourceGroupName,
    applicationSecurityGroupName,
    apiVersion,
    body: applicationSecurityGroupSchema.describe(
      "Parameters supplied to the create or update ApplicationSecurityGroup operation"
    ),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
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
      name: "application_security_groups_list_all",
      description:
        "Gets all application security groups in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      operationId: "ApplicationSecurityGroups_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.listAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_security_groups_list",
      description:
        "Gets all the application security groups in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      operationId: "ApplicationSecurityGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.list({
            resourceGroupName: parsed.resourceGroupName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_security_groups_get",
      description:
        "Gets information about the specified application security group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.get({
            resourceGroupName: parsed.resourceGroupName,
            applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_security_groups_create_or_update",
      description:
        "Creates or updates an application security group (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.createOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "application_security_groups_delete",
      description:
        "Deletes the specified application security group (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.delete({
            resourceGroupName: parsed.resourceGroupName,
            applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            subscriptionId: parsed.subscriptionId,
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

export type { ClientOptions };
