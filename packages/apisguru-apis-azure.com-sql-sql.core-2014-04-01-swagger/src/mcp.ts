import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ElasticPoolActivityListResult,
  type ElasticPoolDatabaseActivityListResult,
  type ServiceTierAdvisor,
  type ServiceTierAdvisorListResult,
  type TransparentDataEncryption,
  type TransparentDataEncryptionActivityListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL Database API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-sql.core-2014-04-01-swagger";
const SERVER_VERSION = "2014-04-01";

const databasePath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const elasticPoolPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z.string().min(1).describe("The name of the server");

const databaseNameSchema = z.string().min(1).describe("The name of the database");

const elasticPoolNameSchema = z.string().min(1).describe("The name of the elastic pool");

const serviceTierAdvisorNameSchema = z.string().min(1).describe("The name of the service tier advisor");

const transparentDataEncryptionNameSchema = z
  .enum(["current"])
  .describe("The name of the transparent data encryption configuration (only `current` is supported)");

const databaseScopeSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  databaseName: databaseNameSchema,
};

const elasticPoolScopeSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  elasticPoolName: elasticPoolNameSchema,
};

const tdeScopeSchema = {
  ...databaseScopeSchema,
  transparentDataEncryptionName: transparentDataEncryptionNameSchema,
};

const serviceTierAdvisorsListInputSchema = z.object(databaseScopeSchema).strict();

const serviceTierAdvisorsGetInputSchema = z
  .object({ ...databaseScopeSchema, serviceTierAdvisorName: serviceTierAdvisorNameSchema })
  .strict();

const tdeGetInputSchema = z.object(tdeScopeSchema).strict();

const tdePropertiesSchema = z
  .object({
    status: z.enum(["Enabled", "Disabled"]).optional().describe("The status of database transparent data encryption"),
  })
  .strict();

const tdeCreateOrUpdateInputSchema = z
  .object({
    ...tdeScopeSchema,
    properties: tdePropertiesSchema
      .optional()
      .describe("The transparent data encryption properties to apply"),
  })
  .strict();

const tdeActivitiesInputSchema = z.object(tdeScopeSchema).strict();

const elasticPoolActivitiesInputSchema = z.object(elasticPoolScopeSchema).strict();

const elasticPoolDatabaseActivitiesInputSchema = z.object(elasticPoolScopeSchema).strict();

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
      name: "service_tier_advisors_list_by_database",
      description:
        "Return the service tier advisors for a database, including DTU usage and SLO recommendations (GET .../databases/{databaseName}/serviceTierAdvisors).",
      method: "GET",
      path: `${databasePath}/serviceTierAdvisors`,
      operationId: "ServiceTierAdvisors_ListByDatabase",
      inputSchema: serviceTierAdvisorsListInputSchema,
      handler: (input) =>
        run(
          serviceTierAdvisorsListInputSchema,
          input,
          async (parsed): Promise<ServiceTierAdvisorListResult> =>
            client.serviceTierAdvisorsListByDatabase(parsed)
        ),
    },
    {
      name: "service_tier_advisors_get",
      description:
        "Get a single service tier advisor by name for a database (GET .../databases/{databaseName}/serviceTierAdvisors/{serviceTierAdvisorName}).",
      method: "GET",
      path: `${databasePath}/serviceTierAdvisors/{serviceTierAdvisorName}`,
      operationId: "ServiceTierAdvisors_Get",
      inputSchema: serviceTierAdvisorsGetInputSchema,
      handler: (input) =>
        run(
          serviceTierAdvisorsGetInputSchema,
          input,
          async (parsed): Promise<ServiceTierAdvisor> => client.serviceTierAdvisorsGet(parsed)
        ),
    },
    {
      name: "transparent_data_encryptions_get",
      description:
        "Get a database's transparent data encryption configuration (GET .../databases/{databaseName}/transparentDataEncryption/{transparentDataEncryptionName}).",
      method: "GET",
      path: `${databasePath}/transparentDataEncryption/{transparentDataEncryptionName}`,
      operationId: "TransparentDataEncryptions_Get",
      inputSchema: tdeGetInputSchema,
      handler: (input) =>
        run(
          tdeGetInputSchema,
          input,
          async (parsed): Promise<TransparentDataEncryption> => client.transparentDataEncryptionsGet(parsed)
        ),
    },
    {
      name: "transparent_data_encryptions_create_or_update",
      description:
        "Create or update a database's transparent data encryption configuration (PUT .../databases/{databaseName}/transparentDataEncryption/{transparentDataEncryptionName}).",
      method: "PUT",
      path: `${databasePath}/transparentDataEncryption/{transparentDataEncryptionName}`,
      operationId: "TransparentDataEncryptions_CreateOrUpdate",
      inputSchema: tdeCreateOrUpdateInputSchema,
      handler: (input) =>
        run(
          tdeCreateOrUpdateInputSchema,
          input,
          async (parsed): Promise<TransparentDataEncryption> =>
            client.transparentDataEncryptionsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                databaseName: parsed.databaseName,
                transparentDataEncryptionName: parsed.transparentDataEncryptionName,
              },
              parsed.properties === undefined ? {} : { properties: parsed.properties }
            )
        ),
    },
    {
      name: "transparent_data_encryption_activities_list_by_configuration",
      description:
        "List the operation results (encryption activities) for a database's transparent data encryption configuration (GET .../transparentDataEncryption/{transparentDataEncryptionName}/operationResults).",
      method: "GET",
      path: `${databasePath}/transparentDataEncryption/{transparentDataEncryptionName}/operationResults`,
      operationId: "TransparentDataEncryptionActivities_ListByConfiguration",
      inputSchema: tdeActivitiesInputSchema,
      handler: (input) =>
        run(
          tdeActivitiesInputSchema,
          input,
          async (parsed): Promise<TransparentDataEncryptionActivityListResult> =>
            client.transparentDataEncryptionActivitiesListByConfiguration(parsed)
        ),
    },
    {
      name: "elastic_pool_activities_list_by_elastic_pool",
      description:
        "Return the activity log for an elastic pool (GET .../elasticPools/{elasticPoolName}/elasticPoolActivity).",
      method: "GET",
      path: `${elasticPoolPath}/elasticPoolActivity`,
      operationId: "ElasticPoolActivities_ListByElasticPool",
      inputSchema: elasticPoolActivitiesInputSchema,
      handler: (input) =>
        run(
          elasticPoolActivitiesInputSchema,
          input,
          async (parsed): Promise<ElasticPoolActivityListResult> =>
            client.elasticPoolActivitiesListByElasticPool(parsed)
        ),
    },
    {
      name: "elastic_pool_database_activities_list_by_elastic_pool",
      description:
        "Return the activity log for databases inside an elastic pool (GET .../elasticPools/{elasticPoolName}/elasticPoolDatabaseActivity).",
      method: "GET",
      path: `${elasticPoolPath}/elasticPoolDatabaseActivity`,
      operationId: "ElasticPoolDatabaseActivities_ListByElasticPool",
      inputSchema: elasticPoolDatabaseActivitiesInputSchema,
      handler: (input) =>
        run(
          elasticPoolDatabaseActivitiesInputSchema,
          input,
          async (parsed): Promise<ElasticPoolDatabaseActivityListResult> =>
            client.elasticPoolDatabaseActivitiesListByElasticPool(parsed)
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
