import { z } from "zod";
import {
  ApiError,
  SqlAdvisorsClient,
  type Advisor,
  type RecommendedAction,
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

/** Semantic MCP server exposing every operation of the SQL Advisors API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-advisors-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const databaseNameSchema = z.string().min(1).describe("The name of the database.");
const advisorNameSchema = z.string().min(1).describe("The name of the advisor.");
const recommendedActionNameSchema = z.string().min(1).describe("The name of the recommended action.");

const stateInfoSchema = z
  .object({
    actionInitiatedBy: z.enum(["User", "System"]).optional(),
    currentValue: z.string(),
    lastModified: z.string().optional(),
  })
  .strict();

const impactRecordSchema = z
  .object({
    absoluteValue: z.number().optional(),
    changeValueAbsolute: z.number().optional(),
    changeValueRelative: z.number().optional(),
    dimensionName: z.string().optional(),
    unit: z.string().optional(),
  })
  .strict();

const recommendedActionSchema: z.ZodType<RecommendedAction> = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        details: z.record(z.unknown()).optional(),
        errorDetails: z
          .object({ errorCode: z.string().optional(), isRetryable: z.enum(["Yes", "No"]).optional() })
          .strict()
          .optional(),
        estimatedImpact: z.array(impactRecordSchema).optional(),
        executeActionDuration: z.string().optional(),
        executeActionInitiatedBy: z.enum(["User", "System"]).optional(),
        executeActionInitiatedTime: z.string().optional(),
        executeActionStartTime: z.string().optional(),
        implementationDetails: z
          .object({ method: z.enum(["TSql", "AzurePowerShell"]).optional(), script: z.string().optional() })
          .strict()
          .optional(),
        isArchivedAction: z.boolean().optional(),
        isExecutableAction: z.boolean().optional(),
        isRevertableAction: z.boolean().optional(),
        lastRefresh: z.string().optional(),
        linkedObjects: z.array(z.string()).optional(),
        observedImpact: z.array(impactRecordSchema).optional(),
        recommendationReason: z.string().optional(),
        revertActionDuration: z.string().optional(),
        revertActionInitiatedBy: z.enum(["User", "System"]).optional(),
        revertActionInitiatedTime: z.string().optional(),
        revertActionStartTime: z.string().optional(),
        score: z.number().int().optional(),
        state: stateInfoSchema,
        timeSeries: z
          .array(
            z
              .object({
                metricName: z.string().optional(),
                startTime: z.string().optional(),
                timeGrain: z.string().optional(),
                unit: z.string().optional(),
                value: z.number().optional(),
              })
              .strict()
          )
          .optional(),
        validSince: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const advisorSchema: z.ZodType<Advisor> = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        advisorStatus: z.enum(["GA", "PublicPreview", "LimitedPublicPreview", "PrivatePreview"]).optional(),
        autoExecuteStatus: z.enum(["Enabled", "Disabled", "Default"]),
        autoExecuteStatusInheritedFrom: z
          .enum(["Default", "Subscription", "Server", "ElasticPool", "Database"])
          .optional(),
        lastChecked: z.string().optional(),
        recommendationsStatus: z.string().optional(),
        recommendedActions: z.array(recommendedActionSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const serverKeyObject = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
};

const serverAdvisorKeyObject = {
  ...serverKeyObject,
  advisorName: advisorNameSchema,
};

const databaseKeyObject = {
  ...serverKeyObject,
  databaseName: databaseNameSchema,
};

const databaseAdvisorKeyObject = {
  ...databaseKeyObject,
  advisorName: advisorNameSchema,
};

const databaseActionKeyObject = {
  ...databaseAdvisorKeyObject,
  recommendedActionName: recommendedActionNameSchema,
};

const serverAdvisorsListSchema = z.object(serverKeyObject).strict();
const serverAdvisorGetSchema = z.object(serverAdvisorKeyObject).strict();
const serverAdvisorUpdateSchema = z
  .object({ ...serverAdvisorKeyObject, body: advisorSchema.describe("The requested advisor resource state.") })
  .strict();
const databaseAdvisorsListSchema = z.object(databaseKeyObject).strict();
const databaseAdvisorGetSchema = z.object(databaseAdvisorKeyObject).strict();
const databaseAdvisorUpdateSchema = z
  .object({ ...databaseAdvisorKeyObject, body: advisorSchema.describe("The requested advisor resource state.") })
  .strict();
const databaseActionsListSchema = z.object(databaseAdvisorKeyObject).strict();
const databaseActionGetSchema = z.object(databaseActionKeyObject).strict();
const databaseActionUpdateSchema = z
  .object({
    ...databaseActionKeyObject,
    body: recommendedActionSchema.describe("The requested recommended action resource state."),
  })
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
export function createMcpTools(client: SqlAdvisorsClient): readonly McpTool[] {
  return [
    {
      name: "server_advisors_list_by_server",
      description: "Gets a list of server advisors.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors",
      operationId: "ServerAdvisors_ListByServer",
      inputSchema: serverAdvisorsListSchema,
      handler: (input) =>
        run(serverAdvisorsListSchema, input, async (parsed): Promise<readonly Advisor[]> =>
          client.listServerAdvisors(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "server_advisors_get",
      description: "Gets a server advisor.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}",
      operationId: "ServerAdvisors_Get",
      inputSchema: serverAdvisorGetSchema,
      handler: (input) =>
        run(serverAdvisorGetSchema, input, async (parsed): Promise<Advisor> =>
          client.getServerAdvisor(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.advisorName
          )
        ),
    },
    {
      name: "server_advisors_update",
      description: "Updates a server advisor.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}",
      operationId: "ServerAdvisors_Update",
      inputSchema: serverAdvisorUpdateSchema,
      handler: (input) =>
        run(serverAdvisorUpdateSchema, input, async (parsed): Promise<Advisor> =>
          client.updateServerAdvisor(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.advisorName,
            parsed.body
          )
        ),
    },
    {
      name: "database_advisors_list_by_database",
      description: "Gets a list of database advisors.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors",
      operationId: "DatabaseAdvisors_ListByDatabase",
      inputSchema: databaseAdvisorsListSchema,
      handler: (input) =>
        run(databaseAdvisorsListSchema, input, async (parsed): Promise<readonly Advisor[]> =>
          client.listDatabaseAdvisors(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName
          )
        ),
    },
    {
      name: "database_advisors_get",
      description: "Gets a database advisor.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}",
      operationId: "DatabaseAdvisors_Get",
      inputSchema: databaseAdvisorGetSchema,
      handler: (input) =>
        run(databaseAdvisorGetSchema, input, async (parsed): Promise<Advisor> =>
          client.getDatabaseAdvisor(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName,
            parsed.advisorName
          )
        ),
    },
    {
      name: "database_advisors_update",
      description: "Updates a database advisor.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}",
      operationId: "DatabaseAdvisors_Update",
      inputSchema: databaseAdvisorUpdateSchema,
      handler: (input) =>
        run(databaseAdvisorUpdateSchema, input, async (parsed): Promise<Advisor> =>
          client.updateDatabaseAdvisor(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName,
            parsed.advisorName,
            parsed.body
          )
        ),
    },
    {
      name: "database_recommended_actions_list_by_database_advisor",
      description: "Gets list of Database Recommended Actions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}/recommendedActions",
      operationId: "DatabaseRecommendedActions_ListByDatabaseAdvisor",
      inputSchema: databaseActionsListSchema,
      handler: (input) =>
        run(databaseActionsListSchema, input, async (parsed): Promise<readonly RecommendedAction[]> =>
          client.listDatabaseRecommendedActions(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName,
            parsed.advisorName
          )
        ),
    },
    {
      name: "database_recommended_actions_get",
      description: "Gets a database recommended action.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}",
      operationId: "DatabaseRecommendedActions_Get",
      inputSchema: databaseActionGetSchema,
      handler: (input) =>
        run(databaseActionGetSchema, input, async (parsed): Promise<RecommendedAction> =>
          client.getDatabaseRecommendedAction(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName,
            parsed.advisorName,
            parsed.recommendedActionName
          )
        ),
    },
    {
      name: "database_recommended_actions_update",
      description: "Updates a database recommended action.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}",
      operationId: "DatabaseRecommendedActions_Update",
      inputSchema: databaseActionUpdateSchema,
      handler: (input) =>
        run(databaseActionUpdateSchema, input, async (parsed): Promise<RecommendedAction> =>
          client.updateDatabaseRecommendedAction(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName,
            parsed.advisorName,
            parsed.recommendedActionName,
            parsed.body
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlAdvisorsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlAdvisorsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlAdvisorsClient());
