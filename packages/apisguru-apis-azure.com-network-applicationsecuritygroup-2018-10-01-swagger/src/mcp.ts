import { z } from "zod";
import {
  ApplicationSecurityGroupsClient,
  ApiError,
  type ApplicationSecurityGroup,
  type ApplicationSecurityGroupListResult,
  type DeleteResult,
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

/** Semantic MCP server exposing every operation of the Application Security Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationsecuritygroup-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const applicationSecurityGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the application security group.");

const applicationSecurityGroupSchema: z.ZodType<ApplicationSecurityGroup> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .object({
        provisioningState: z
          .string()
          .optional()
          .describe("The provisioning state of the application security group resource."),
        resourceGuid: z
          .string()
          .optional()
          .describe("The resource GUID property of the application security group resource."),
      })
      .strict()
      .optional()
      .describe("Application security group properties."),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const itemKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationSecurityGroupName: applicationSecurityGroupNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationSecurityGroupName: applicationSecurityGroupNameSchema,
    body: applicationSecurityGroupSchema.describe(
      "Parameters supplied to the create or update ApplicationSecurityGroup operation."
    ),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApplicationSecurityGroupsClient): readonly McpTool[] {
  return [
    {
      name: "application_security_groups_list_all",
      description: "Gets all application security groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      operationId: "ApplicationSecurityGroups_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.listAll(parsed.subscriptionId)
        ),
    },
    {
      name: "application_security_groups_list",
      description: "Gets all the application security groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      operationId: "ApplicationSecurityGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.list(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "application_security_groups_delete",
      description: "Deletes the specified application security group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_Delete",
      inputSchema: itemKeySchema,
      handler: (input) =>
        run(itemKeySchema, input, async (parsed): Promise<DeleteResult> =>
          client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationSecurityGroupName)
        ),
    },
    {
      name: "application_security_groups_get",
      description: "Gets information about the specified application security group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_Get",
      inputSchema: itemKeySchema,
      handler: (input) =>
        run(itemKeySchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationSecurityGroupName)
        ),
    },
    {
      name: "application_security_groups_create_or_update",
      description: "Creates or updates an application security group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.createOrUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationSecurityGroupName,
            parsed.body
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApplicationSecurityGroupsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApplicationSecurityGroupsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApplicationSecurityGroupsClient());
