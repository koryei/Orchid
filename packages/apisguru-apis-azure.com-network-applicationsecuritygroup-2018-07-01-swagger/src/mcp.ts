import { z } from "zod";
import {
  ApiError,
  ApplicationSecurityGroupsClient,
  PATH_ITEM,
  PATH_LIST_ALL,
  PATH_LIST_BY_GROUP,
  type ApplicationSecurityGroup,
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

/** Semantic MCP server exposing every operation of the Application Security Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationsecuritygroup-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const applicationSecurityGroupName = z.string().min(1).describe("The name of the application security group.");

const propertiesSchema = z
  .object({
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const resourceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId }).strict();

const listSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const itemSchema = z
  .object({ subscriptionId, resourceGroupName, applicationSecurityGroupName })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationSecurityGroupName,
    body: resourceSchema.describe("Parameters supplied to the create or update operation."),
    ifMatch: z.string().min(1).optional().describe("Optional If-Match precondition value."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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
export function createMcpTools(client: ApplicationSecurityGroupsClient): readonly McpTool[] {
  return [
    {
      name: "application_security_groups_list_all",
      description:
        "Gets all application security groups in a subscription from GET " + PATH_LIST_ALL + ".",
      method: "GET",
      path: PATH_LIST_ALL,
      operationId: "ApplicationSecurityGroups_ListAll",
      inputSchema: listAllSchema,
      handler: (input) => run(listAllSchema, input, (parsed) => client.listAll(parsed.subscriptionId)),
    },
    {
      name: "application_security_groups_list",
      description:
        "Gets all the application security groups in a resource group from GET " + PATH_LIST_BY_GROUP + ".",
      method: "GET",
      path: PATH_LIST_BY_GROUP,
      operationId: "ApplicationSecurityGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) => client.list(parsed.subscriptionId, parsed.resourceGroupName)),
    },
    {
      name: "application_security_groups_get",
      description: "Gets information about the specified application security group from GET " + PATH_ITEM + ".",
      method: "GET",
      path: PATH_ITEM,
      operationId: "ApplicationSecurityGroups_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, (parsed) =>
          client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationSecurityGroupName)
        ),
    },
    {
      name: "application_security_groups_create_or_update",
      description: "Creates or updates an application security group with PUT " + PATH_ITEM + ".",
      method: "PUT",
      path: PATH_ITEM,
      operationId: "ApplicationSecurityGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed) =>
          client.createOrUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationSecurityGroupName,
            parsed.body as ApplicationSecurityGroup,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "application_security_groups_delete",
      description: "Deletes the specified application security group with DELETE " + PATH_ITEM + ".",
      method: "DELETE",
      path: PATH_ITEM,
      operationId: "ApplicationSecurityGroups_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, (parsed) =>
          client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationSecurityGroupName)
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

export type { ClientOptions };
