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

/** Semantic MCP server exposing every operation of the ApplicationSecurityGroups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationsecuritygroup-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription id that forms part of the request URI");
const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group");
const applicationSecurityGroupName = z
  .string()
  .min(1)
  .describe("Name of the application security group");

const itemShape = {
  resourceGroupName,
  applicationSecurityGroupName,
  subscriptionId: subscriptionId.optional().describe("Overrides the client-wide subscription id"),
};

const securityGroupProperties = z
  .object({
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const applicationSecurityGroup = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: securityGroupProperties.optional(),
  })
  .strict()
  .describe("Application security group resource payload");

const listAllSchema = z
  .object({
    subscriptionId: subscriptionId.optional().describe("Overrides the client-wide subscription id"),
  })
  .strict();

const listSchema = z.object({ resourceGroupName, subscriptionId }).strict();

const getSchema = z.object(itemShape).strict();

const createOrUpdateSchema = z
  .object({ ...itemShape, body: applicationSecurityGroup })
  .strict();

const deleteSchema = z.object(itemShape).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
        "Gets all application security groups in a subscription (ApplicationSecurityGroups_ListAll).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      operationId: "ApplicationSecurityGroups_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.listAllApplicationSecurityGroups({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "application_security_groups_list",
      description:
        "Gets all the application security groups in a resource group (ApplicationSecurityGroups_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      operationId: "ApplicationSecurityGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.listApplicationSecurityGroups(parsed.resourceGroupName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "application_security_groups_get",
      description:
        "Gets information about the specified application security group (ApplicationSecurityGroups_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.getApplicationSecurityGroup(
            parsed.resourceGroupName,
            parsed.applicationSecurityGroupName,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "application_security_groups_create_or_update",
      description:
        "Creates or updates an application security group (ApplicationSecurityGroups_CreateOrUpdate).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.createOrUpdateApplicationSecurityGroup(
            parsed.resourceGroupName,
            parsed.applicationSecurityGroupName,
            parsed.body,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "application_security_groups_delete",
      description: "Deletes the specified application security group (ApplicationSecurityGroups_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.deleteApplicationSecurityGroup(
            parsed.resourceGroupName,
            parsed.applicationSecurityGroupName,
            { subscriptionId: parsed.subscriptionId }
          )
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
