import { z } from "zod";
import {
  InfraRoleClient,
  ApiError,
  type InfraRole,
  type InfraRoleList,
  type InfraRoleModel,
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

/** Semantic MCP server exposing every operation of the InfraRole API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-infrarole-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const INFRA_ROLES_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoles";
const INFRA_ROLE_ITEM = `${INFRA_ROLES_BASE}/{infraRole}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group.");
const locationSchema = z.string().min(1).describe("Location of the resource.");
const infraRoleSchema = z.string().min(1).describe("Infrastructure role name.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const infraRoleModelSchema: z.ZodType<InfraRoleModel> = z
  .object({
    displayName: z.string().optional().describe("Display name for the infrastructure role."),
    instances: z.array(z.string()).optional().describe("List of infrastructure role instances."),
    restartable: z
      .boolean()
      .optional()
      .describe("Value indicating whether the infrastructure role can be restarted."),
  })
  .strict();

const stringDictionarySchema = z.record(z.string()).describe("List of key-value pairs.");

const infraRoleResourceSchema: z.ZodType<InfraRole> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("The region where the resource is located."),
    name: z.string().optional().describe("Name of the resource."),
    properties: infraRoleModelSchema.optional().describe("Infrastructure role properties."),
    tags: stringDictionarySchema.optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  location: locationSchema,
};

const listInfraRolesSchema = z.object({ ...scopeShape, filter: filterSchema }).strict();

const infraRoleRefSchema = z.object({ ...scopeShape, infraRole: infraRoleSchema }).strict();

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
export function createMcpTools(client: InfraRoleClient): readonly McpTool[] {
  return [
    {
      name: "infra_roles_list",
      description: "Returns a list of all infrastructure roles at a location.",
      method: "GET",
      path: INFRA_ROLES_BASE,
      operationId: "InfraRoles_List",
      inputSchema: listInfraRolesSchema,
      handler: (input) =>
        run(listInfraRolesSchema, input, async (parsed): Promise<InfraRoleList> =>
          client.listInfraRoles(parsed)
        ),
    },
    {
      name: "infra_roles_get",
      description: "Returns the requested infrastructure role description.",
      method: "GET",
      path: INFRA_ROLE_ITEM,
      operationId: "InfraRoles_Get",
      inputSchema: infraRoleRefSchema,
      handler: (input) =>
        run(infraRoleRefSchema, input, async (parsed): Promise<InfraRole> =>
          client.getInfraRole(parsed)
        ),
    },
    {
      name: "infra_roles_restart",
      description: "Restarts the requested infrastructure role.",
      method: "POST",
      path: `${INFRA_ROLE_ITEM}/Restart`,
      operationId: "InfraRoles_Restart",
      inputSchema: infraRoleRefSchema,
      handler: (input) =>
        run(infraRoleRefSchema, input, async (parsed): Promise<null> => {
          await client.restartInfraRole(parsed);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: InfraRoleClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new InfraRoleClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new InfraRoleClient());

/** Re-exported resource schema used by the MCP input validation. */
export const INFRA_ROLE_SCHEMA = infraRoleResourceSchema;
