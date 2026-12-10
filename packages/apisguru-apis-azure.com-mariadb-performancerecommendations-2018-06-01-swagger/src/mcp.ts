import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Advisor,
  type AdvisorsResultList,
  type ClientOptions,
  type RecommendationAction,
  type RecommendationActionsResultList,
  type RecommendedActionSessionsOperationStatus,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mariadb-performancerecommendations-2018-06-01-swagger";
const SERVER_VERSION = "2018-06-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const serverName = z.string().min(1).describe("The name of the server.");
const advisorName = z.string().min(1).describe("The advisor name for recommendation action.");
const operationId = z.string().min(1).describe("The operation identifier.");
const locationName = z.string().min(1).describe("The name of the location, e.g. WestUS.");

const locationOperationSchema = z.object({ subscriptionId, locationName, operationId }).strict();
const serverScopedSchema = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
const advisorScopedSchema = z.object({ subscriptionId, resourceGroupName, serverName, advisorName }).strict();
const createSessionSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    advisorName,
    databaseName: z.string().min(1).describe("The name of the database."),
  })
  .strict();
const recommendedActionsListSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    advisorName,
    sessionId: z.string().optional().describe("The recommendation action session identifier."),
  })
  .strict();
const recommendedActionGetSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    advisorName,
    recommendedActionName: z.string().min(1).describe("The recommended action name."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
      name: "location_recommended_action_session_operation_status_get",
      description: "Recommendation action session operation status for a location based operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}",
      operationId: "LocationBasedRecommendedActionSessionsOperationStatus_Get",
      inputSchema: locationOperationSchema,
      handler: (input) =>
        run(
          locationOperationSchema,
          input,
          async (parsed): Promise<RecommendedActionSessionsOperationStatus> =>
            client.getRecommendedActionSessionOperationStatus(
              parsed.locationName,
              parsed.operationId,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "location_recommended_action_session_result_list",
      description: "Recommendation action session operation result for a location based operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}",
      operationId: "LocationBasedRecommendedActionSessionsResult_List",
      inputSchema: locationOperationSchema,
      handler: (input) =>
        run(
          locationOperationSchema,
          input,
          async (parsed): Promise<RecommendationActionsResultList> =>
            client.listRecommendedActionSessionResults(
              parsed.locationName,
              parsed.operationId,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "advisors_list_by_server",
      description: "List recommendation action advisors of a MariaDB server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors",
      operationId: "Advisors_ListByServer",
      inputSchema: serverScopedSchema,
      handler: (input) =>
        run(
          serverScopedSchema,
          input,
          async (parsed): Promise<AdvisorsResultList> =>
            client.listAdvisors({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            })
        ),
    },
    {
      name: "advisors_get",
      description: "Get a recommendation action advisor of a MariaDB server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}",
      operationId: "Advisors_Get",
      inputSchema: advisorScopedSchema,
      handler: (input) =>
        run(
          advisorScopedSchema,
          input,
          async (parsed): Promise<Advisor> =>
            client.getAdvisor({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              advisorName: parsed.advisorName,
            })
        ),
    },
    {
      name: "recommended_action_session_create",
      description: "Create a recommendation action session for the advisor of a MariaDB server.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession",
      operationId: "CreateRecommendedActionSession",
      inputSchema: createSessionSchema,
      handler: (input) =>
        run(createSessionSchema, input, async (parsed): Promise<void> => {
          await client.createRecommendedActionSession({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            advisorName: parsed.advisorName,
            databaseName: parsed.databaseName,
          });
        }),
    },
    {
      name: "recommended_actions_list_by_server",
      description: "Retrieve recommended actions from the advisor, optionally filtered by session id.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/recommendedActions",
      operationId: "RecommendedActions_ListByServer",
      inputSchema: recommendedActionsListSchema,
      handler: (input) =>
        run(
          recommendedActionsListSchema,
          input,
          async (parsed): Promise<RecommendationActionsResultList> =>
            client.listRecommendedActions({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              advisorName: parsed.advisorName,
              sessionId: parsed.sessionId,
            })
        ),
    },
    {
      name: "recommended_actions_get",
      description: "Retrieve a single recommended action from the advisor.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}",
      operationId: "RecommendedActions_Get",
      inputSchema: recommendedActionGetSchema,
      handler: (input) =>
        run(
          recommendedActionGetSchema,
          input,
          async (parsed): Promise<RecommendationAction> =>
            client.getRecommendedAction({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              advisorName: parsed.advisorName,
              recommendedActionName: parsed.recommendedActionName,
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
