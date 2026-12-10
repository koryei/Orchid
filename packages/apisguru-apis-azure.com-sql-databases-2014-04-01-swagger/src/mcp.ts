import { z } from "zod";
import {
  SqlDatabasesClient,
  type ClientOptions,
  type Database,
  type DatabaseListResult,
} from "./client.js";

const ApiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe('Azure Resource Manager api-version. Defaults to "2014-04-01".');

const ScopeShape = {
  subscriptionId: z.string().min(1).describe("The subscription ID that identifies an Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group that contains the resource."),
  serverName: z.string().min(1).describe("The name of the Azure SQL server."),
  apiVersion: ApiVersionField,
};

const DatabaseNameField = z.string().min(1).describe("The name of the database operated on by this request.");

const DatabasePropertiesInput = z
  .object({
    collation: z.string().optional().describe("The collation of the database."),
    createMode: z
      .enum([
        "Copy",
        "Default",
        "NonReadableSecondary",
        "OnlineSecondary",
        "PointInTimeRestore",
        "Recovery",
        "Restore",
        "RestoreLongTermRetentionBackup",
      ])
      .optional()
      .describe("Specifies the mode of database creation."),
    edition: z
      .enum([
        "Web",
        "Business",
        "Basic",
        "Standard",
        "Premium",
        "PremiumRS",
        "Free",
        "Stretch",
        "DataWarehouse",
        "System",
        "System2",
        "GeneralPurpose",
        "BusinessCritical",
        "Hyperscale",
      ])
      .optional()
      .describe("The edition of the database."),
    elasticPoolName: z.string().optional().describe("The name of the elastic pool the database is in."),
    maxSizeBytes: z.string().optional().describe("The max size of the database expressed in bytes."),
    readScale: z
      .enum(["Enabled", "Disabled"])
      .optional()
      .describe("Whether read-only connections are allowed to this database."),
    recoveryServicesRecoveryPointResourceId: z
      .string()
      .optional()
      .describe("Recovery point resource ID used when createMode is RestoreLongTermRetentionBackup."),
    requestedServiceObjectiveId: z
      .string()
      .optional()
      .describe("The configured service level objective ID of the database."),
    requestedServiceObjectiveName: z
      .string()
      .optional()
      .describe("The name of the configured service level objective of the database."),
    restorePointInTime: z
      .string()
      .optional()
      .describe("Point in time (ISO8601) of the source database used for PointInTimeRestore."),
    sampleName: z
      .enum(["AdventureWorksLT"])
      .optional()
      .describe("The name of the sample schema to apply when creating this database."),
    sourceDatabaseDeletionDate: z
      .string()
      .optional()
      .describe("Deletion time of the source database used when createMode is Restore."),
    sourceDatabaseId: z
      .string()
      .optional()
      .describe("The resource ID of the source database for copy, restore or secondary modes."),
    zoneRedundant: z
      .boolean()
      .optional()
      .describe("Whether the database replicas are spread across availability zones."),
  })
  .strict();

const DatabaseBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    kind: z.string().optional().describe("Kind of database metadata used by the Azure portal."),
    properties: DatabasePropertiesInput.optional().describe("The properties of the database."),
  })
  .strict();

const DatabaseUpdateBody = z
  .object({
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    properties: DatabasePropertiesInput.optional().describe("The properties of the database."),
  })
  .strict();

const FilterField = z
  .string()
  .optional()
  .describe("An OData filter expression that describes a subset of databases to return.");

const ExpandField = z
  .string()
  .optional()
  .describe(
    "A comma separated list of child objects to expand in the response, for example serviceTierAdvisors.",
  );

export const ListByServerInput = z
  .object({ ...ScopeShape, filter: FilterField, expand: ExpandField })
  .strict();

export const DeleteDatabaseInput = z.object({ ...ScopeShape, databaseName: DatabaseNameField }).strict();

export const GetDatabaseInput = z
  .object({ ...ScopeShape, databaseName: DatabaseNameField, expand: ExpandField })
  .strict();

export const UpdateDatabaseInput = z
  .object({ ...ScopeShape, databaseName: DatabaseNameField, body: DatabaseUpdateBody })
  .strict();

export const CreateOrUpdateDatabaseInput = z
  .object({ ...ScopeShape, databaseName: DatabaseNameField, body: DatabaseBody })
  .strict();

export const PauseDatabaseInput = z.object({ ...ScopeShape, databaseName: DatabaseNameField }).strict();

export const ResumeDatabaseInput = z.object({ ...ScopeShape, databaseName: DatabaseNameField }).strict();

export const ListByElasticPoolInput = z
  .object({ ...ScopeShape, elasticPoolName: z.string().min(1).describe("The name of the elastic pool.") })
  .strict();

export const GetByElasticPoolInput = z
  .object({
    ...ScopeShape,
    elasticPoolName: z.string().min(1).describe("The name of the elastic pool."),
    databaseName: DatabaseNameField,
  })
  .strict();

export const ListByRecommendedElasticPoolInput = z
  .object({
    ...ScopeShape,
    recommendedElasticPoolName: z.string().min(1).describe("The name of the recommended elastic pool."),
  })
  .strict();

export const GetByRecommendedElasticPoolInput = z
  .object({
    ...ScopeShape,
    recommendedElasticPoolName: z.string().min(1).describe("The name of the recommended elastic pool."),
    databaseName: DatabaseNameField,
  })
  .strict();

export type ListByServerInput = z.infer<typeof ListByServerInput>;
export type DeleteDatabaseInput = z.infer<typeof DeleteDatabaseInput>;
export type GetDatabaseInput = z.infer<typeof GetDatabaseInput>;
export type UpdateDatabaseInput = z.infer<typeof UpdateDatabaseInput>;
export type CreateOrUpdateDatabaseInput = z.infer<typeof CreateOrUpdateDatabaseInput>;
export type PauseDatabaseInput = z.infer<typeof PauseDatabaseInput>;
export type ResumeDatabaseInput = z.infer<typeof ResumeDatabaseInput>;
export type ListByElasticPoolInput = z.infer<typeof ListByElasticPoolInput>;
export type GetByElasticPoolInput = z.infer<typeof GetByElasticPoolInput>;
export type ListByRecommendedElasticPoolInput = z.infer<typeof ListByRecommendedElasticPoolInput>;
export type GetByRecommendedElasticPoolInput = z.infer<typeof GetByRecommendedElasticPoolInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function toDatabaseBody(input: CreateOrUpdateDatabaseInput["body"]): Database {
  const body: Database = { location: input.location };
  if (input.tags) body.tags = input.tags;
  if (input.kind) body.kind = input.kind;
  if (input.properties) body.properties = input.properties;
  return body;
}

export function createListByServerTool(
  options: ClientOptions = {},
): McpTool<ListByServerInput, DatabaseListResult> {
  return {
    name: "databases_list_by_server",
    description:
      "Returns a list of databases in an Azure SQL server, optionally filtered with an OData expression.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases",
    operationId: "Databases_ListByServer",
    inputSchema: ListByServerInput,
    handler: async (input) => new SqlDatabasesClient(options).listByServer(ListByServerInput.parse(input)),
  };
}

export function createDeleteDatabaseTool(options: ClientOptions = {}): McpTool<DeleteDatabaseInput, void> {
  return {
    name: "databases_delete",
    description: "Deletes an Azure SQL database.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Delete",
    inputSchema: DeleteDatabaseInput,
    handler: async (input) => new SqlDatabasesClient(options).deleteDatabase(DeleteDatabaseInput.parse(input)),
  };
}

export function createGetDatabaseTool(options: ClientOptions = {}): McpTool<GetDatabaseInput, Database> {
  return {
    name: "databases_get",
    description: "Gets a single Azure SQL database by name.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Get",
    inputSchema: GetDatabaseInput,
    handler: async (input) => new SqlDatabasesClient(options).getDatabase(GetDatabaseInput.parse(input)),
  };
}

export function createUpdateDatabaseTool(options: ClientOptions = {}): McpTool<UpdateDatabaseInput, Database> {
  return {
    name: "databases_update",
    description: "Updates an existing Azure SQL database (PATCH).",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Update",
    inputSchema: UpdateDatabaseInput,
    handler: async (input) => new SqlDatabasesClient(options).updateDatabase(UpdateDatabaseInput.parse(input)),
  };
}

export function createCreateOrUpdateDatabaseTool(
  options: ClientOptions = {},
): McpTool<CreateOrUpdateDatabaseInput, Database> {
  return {
    name: "databases_create_or_update",
    description: "Creates a new Azure SQL database or updates an existing one (PUT).",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_CreateOrUpdate",
    inputSchema: CreateOrUpdateDatabaseInput,
    handler: async (input) => {
      const parsed = CreateOrUpdateDatabaseInput.parse(input);
      return new SqlDatabasesClient(options).createOrUpdateDatabase({
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
        serverName: parsed.serverName,
        databaseName: parsed.databaseName,
        apiVersion: parsed.apiVersion,
        body: toDatabaseBody(parsed.body),
      });
    },
  };
}

export function createPauseDatabaseTool(options: ClientOptions = {}): McpTool<PauseDatabaseInput, void> {
  return {
    name: "databases_pause",
    description: "Pauses a data warehouse database.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/pause",
    operationId: "Databases_Pause",
    inputSchema: PauseDatabaseInput,
    handler: async (input) => new SqlDatabasesClient(options).pauseDatabase(PauseDatabaseInput.parse(input)),
  };
}

export function createResumeDatabaseTool(options: ClientOptions = {}): McpTool<ResumeDatabaseInput, void> {
  return {
    name: "databases_resume",
    description: "Resumes a data warehouse database.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/resume",
    operationId: "Databases_Resume",
    inputSchema: ResumeDatabaseInput,
    handler: async (input) => new SqlDatabasesClient(options).resumeDatabase(ResumeDatabaseInput.parse(input)),
  };
}

export function createListByElasticPoolTool(
  options: ClientOptions = {},
): McpTool<ListByElasticPoolInput, DatabaseListResult> {
  return {
    name: "databases_list_by_elastic_pool",
    description: "Returns a list of databases in an elastic pool.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/databases",
    operationId: "Databases_ListByElasticPool",
    inputSchema: ListByElasticPoolInput,
    handler: async (input) =>
      new SqlDatabasesClient(options).listByElasticPool(ListByElasticPoolInput.parse(input)),
  };
}

export function createGetByElasticPoolTool(options: ClientOptions = {}): McpTool<GetByElasticPoolInput, Database> {
  return {
    name: "databases_get_by_elastic_pool",
    description: "Gets a database inside of an elastic pool.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/databases/{databaseName}",
    operationId: "Databases_GetByElasticPool",
    inputSchema: GetByElasticPoolInput,
    handler: async (input) => new SqlDatabasesClient(options).getByElasticPool(GetByElasticPoolInput.parse(input)),
  };
}

export function createListByRecommendedElasticPoolTool(
  options: ClientOptions = {},
): McpTool<ListByRecommendedElasticPoolInput, DatabaseListResult> {
  return {
    name: "databases_list_by_recommended_elastic_pool",
    description: "Returns a list of databases inside a recommended elastic pool.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools/{recommendedElasticPoolName}/databases",
    operationId: "Databases_ListByRecommendedElasticPool",
    inputSchema: ListByRecommendedElasticPoolInput,
    handler: async (input) =>
      new SqlDatabasesClient(options).listByRecommendedElasticPool(
        ListByRecommendedElasticPoolInput.parse(input),
      ),
  };
}

export function createGetByRecommendedElasticPoolTool(
  options: ClientOptions = {},
): McpTool<GetByRecommendedElasticPoolInput, Database> {
  return {
    name: "databases_get_by_recommended_elastic_pool",
    description: "Gets a database inside of a recommended elastic pool.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools/{recommendedElasticPoolName}/databases/{databaseName}",
    operationId: "Databases_GetByRecommendedElasticPool",
    inputSchema: GetByRecommendedElasticPoolInput,
    handler: async (input) =>
      new SqlDatabasesClient(options).getByRecommendedElasticPool(GetByRecommendedElasticPoolInput.parse(input)),
  };
}

export type ToolDefinition =
  | McpTool<ListByServerInput, DatabaseListResult>
  | McpTool<DeleteDatabaseInput, void>
  | McpTool<GetDatabaseInput, Database>
  | McpTool<UpdateDatabaseInput, Database>
  | McpTool<CreateOrUpdateDatabaseInput, Database>
  | McpTool<PauseDatabaseInput, void>
  | McpTool<ResumeDatabaseInput, void>
  | McpTool<ListByElasticPoolInput, DatabaseListResult>
  | McpTool<GetByElasticPoolInput, Database>
  | McpTool<ListByRecommendedElasticPoolInput, DatabaseListResult>
  | McpTool<GetByRecommendedElasticPoolInput, Database>;

export function createTools(options: ClientOptions = {}): ToolDefinition[] {
  return [
    createListByServerTool(options),
    createDeleteDatabaseTool(options),
    createGetDatabaseTool(options),
    createUpdateDatabaseTool(options),
    createCreateOrUpdateDatabaseTool(options),
    createPauseDatabaseTool(options),
    createResumeDatabaseTool(options),
    createListByElasticPoolTool(options),
    createGetByElasticPoolTool(options),
    createListByRecommendedElasticPoolTool(options),
    createGetByRecommendedElasticPoolTool(options),
  ];
}

export const MCP_TOOLS: readonly ToolDefinition[] = createTools();

export function findTool(name: string): ToolDefinition | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
