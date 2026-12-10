import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ConnectionPolicyName,
  type ServerConnectionPolicy,
  type ServerConnectionType,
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

/** Semantic MCP server exposing every operation of the SQL connection policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-connectionpolicies-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONNECTION_POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/connectionPolicies/{connectionPolicyName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2014-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z.string().min(1).describe("The name of the server");

const connectionPolicyNameSchema = z
  .enum(["default"])
  .describe("The name of the connection policy");

const connectionTypeSchema = z
  .enum(["Default", "Proxy", "Redirect"])
  .describe("The server connection type");

const serverConnectionPolicySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    kind: z
      .string()
      .optional()
      .describe("Metadata used for the Azure portal experience"),
    location: z.string().optional().describe("Resource location"),
    properties: z
      .object({
        connectionType: connectionTypeSchema,
      })
      .strict()
      .describe("The properties of a server secure connection policy"),
  })
  .strict();

const connectionPolicyParamsShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  connectionPolicyName: connectionPolicyNameSchema,
  apiVersion: apiVersionSchema,
};

const serverConnectionPoliciesGetSchema = z.object(connectionPolicyParamsShape).strict();

const serverConnectionPoliciesCreateOrUpdateSchema = z
  .object({
    ...connectionPolicyParamsShape,
    body: serverConnectionPolicySchema.describe(
      "The required parameters for updating a secure connection policy"
    ),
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
      name: "server_connection_policies_get",
      description:
        "Gets the server's secure connection policy from GET " +
        `${CONNECTION_POLICY_PATH}.`,
      method: "GET",
      path: CONNECTION_POLICY_PATH,
      operationId: "ServerConnectionPolicies_Get",
      inputSchema: serverConnectionPoliciesGetSchema,
      handler: (input) =>
        run(
          serverConnectionPoliciesGetSchema,
          input,
          async (parsed): Promise<ServerConnectionPolicy> =>
            client.serverConnectionPoliciesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              connectionPolicyName: parsed.connectionPolicyName as ConnectionPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "server_connection_policies_create_or_update",
      description:
        "Creates or updates the server's connection policy via PUT " +
        `${CONNECTION_POLICY_PATH}.`,
      method: "PUT",
      path: CONNECTION_POLICY_PATH,
      operationId: "ServerConnectionPolicies_CreateOrUpdate",
      inputSchema: serverConnectionPoliciesCreateOrUpdateSchema,
      handler: (input) =>
        run(
          serverConnectionPoliciesCreateOrUpdateSchema,
          input,
          async (parsed): Promise<ServerConnectionPolicy> =>
            client.serverConnectionPoliciesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              connectionPolicyName: parsed.connectionPolicyName as ConnectionPolicyName,
              apiVersion: parsed.apiVersion,
              body: {
                id: parsed.body.id,
                name: parsed.body.name,
                type: parsed.body.type,
                kind: parsed.body.kind,
                location: parsed.body.location,
                properties: {
                  connectionType: parsed.body.properties.connectionType as ServerConnectionType,
                },
              },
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
