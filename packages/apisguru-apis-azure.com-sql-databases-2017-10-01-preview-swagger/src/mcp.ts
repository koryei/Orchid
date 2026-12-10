import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type Database,
  type DatabaseListResult,
  type DatabaseUpdate,
  type ResourceMoveDefinition,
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

const SERVER_NAME = "apisguru-apis-azure.com-sql-databases-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverName = z.string().min(1).describe("The name of the server.");
const databaseName = z.string().min(1).describe("The name of the database.");
const elasticPoolName = z.string().min(1).describe("The name of the elastic pool.");
const tags = z.record(z.string(), z.string()).optional().describe("Resource tags.");
const sku = z
  .object({
    name: z.string().optional().describe("The name of the SKU, e.g. S0 or HS_Gen4."),
    tier: z.string().optional().describe("The tier or edition of the SKU."),
    size: z.string().optional().describe("Size of the particular SKU."),
    family: z.string().optional().describe("Hardware generation of the SKU."),
    capacity: z.number().optional().describe("Capacity of the particular SKU."),
  })
  .strict()
  .optional()
  .describe("An ARM Resource SKU.");
const databaseProperties = z
  .object({
    collation: z.string().optional().describe("The collation of the database."),
    catalogCollation: z.string().optional().describe("Collation of the metadata catalog."),
    createMode: z.string().optional().describe("Specifies the mode of database creation."),
    maxSizeBytes: z.number().optional().describe("The max size of the database in bytes."),
    minCapacity: z.number().optional().describe("Minimal capacity always allocated to the database."),
    elasticPoolId: z.string().optional().describe("Resource identifier of the elastic pool."),
    licenseType: z.string().optional().describe("The license type to apply for this database."),
    readReplicaCount: z.number().optional().describe("Number of readonly secondary replicas."),
    readScale: z.string().optional().describe("Read scale setting (Enabled or Disabled)."),
    restorePointInTime: z.string().optional().describe("Point in time of the source database."),
    sampleName: z.string().optional().describe("Sample schema to apply when creating the database."),
    sourceDatabaseId: z.string().optional().describe("Resource identifier of the source database."),
    sourceDatabaseDeletionDate: z.string().optional().describe("Time the source database was deleted."),
    autoPauseDelay: z.number().optional().describe("Minutes after which the database is auto paused."),
    zoneRedundant: z.boolean().optional().describe("Whether the database is zone redundant."),
  })
  .strict()
  .optional()
  .describe("The database's properties.");

const databaseBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags,
    sku,
    properties: databaseProperties,
  })
  .strict()
  .describe("A database resource.");

const databaseUpdateBody = z
  .object({ tags, sku, properties: databaseProperties })
  .strict()
  .describe("The requested database resource state.");

const resourceMoveBody = z
  .object({ id: z.string().min(1).describe("The target ID for the resource.") })
  .strict()
  .describe("The resource move definition for renaming this database.");

function baseScope(): { subscriptionId: typeof subscriptionId; resourceGroupName: typeof resourceGroupName; serverName: typeof serverName } {
  return { subscriptionId, resourceGroupName, serverName };
}

const serverScopeSchema = z.object(baseScope()).strict();
const databaseScopeFields = { ...baseScope(), databaseName };
const databaseScopeSchema = z.object(databaseScopeFields).strict();
const elasticPoolScopeSchema = z.object({ ...baseScope(), elasticPoolName }).strict();

const listByServerSchema = serverScopeSchema;
const deleteSchema = databaseScopeSchema;
const getSchema = databaseScopeSchema;
const updateSchema = z.object({ ...databaseScopeFields, body: databaseUpdateBody }).strict();
const createOrUpdateSchema = z.object({ ...databaseScopeFields, body: databaseBody }).strict();
const renameSchema = z.object({ ...databaseScopeFields, body: resourceMoveBody }).strict();
const pauseSchema = databaseScopeSchema;
const resumeSchema = databaseScopeSchema;
const upgradeSchema = databaseScopeSchema;
const listByElasticPoolSchema = elasticPoolScopeSchema;

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
  const endpoint = (index: number): { path: string; operationId: string } => {
    const entry = SDK_ENDPOINTS[index];
    if (!entry) {
      throw new Error(`Missing endpoint manifest entry at index ${index}`);
    }
    return { path: entry.path, operationId: entry.operationId };
  };

  return [
    {
      name: "databases_list_by_server",
      description: "Gets a list of databases on a server (GET .../servers/{serverName}/databases).",
      method: "GET",
      path: endpoint(0).path,
      operationId: endpoint(0).operationId,
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(listByServerSchema, input, (parsed): Promise<DatabaseListResult> =>
          client.databasesListByServer(parsed)
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes a database (DELETE .../databases/{databaseName}).",
      method: "DELETE",
      path: endpoint(1).path,
      operationId: endpoint(1).operationId,
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => {
          await client.databasesDelete(parsed);
        }),
    },
    {
      name: "databases_get",
      description: "Gets a database (GET .../databases/{databaseName}).",
      method: "GET",
      path: endpoint(2).path,
      operationId: endpoint(2).operationId,
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, (parsed): Promise<Database> => client.databasesGet(parsed)),
    },
    {
      name: "databases_update",
      description: "Updates an existing database (PATCH .../databases/{databaseName}).",
      method: "PATCH",
      path: endpoint(3).path,
      operationId: endpoint(3).operationId,
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed): Promise<Database> =>
          client.databasesUpdate(parsed, parsed.body as DatabaseUpdate)
        ),
    },
    {
      name: "databases_create_or_update",
      description: "Creates a new database or updates an existing database (PUT .../databases/{databaseName}).",
      method: "PUT",
      path: endpoint(4).path,
      operationId: endpoint(4).operationId,
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed): Promise<Database> =>
          client.databasesCreateOrUpdate(parsed, parsed.body as Database)
        ),
    },
    {
      name: "databases_rename",
      description: "Renames a database (POST .../databases/{databaseName}/move).",
      method: "POST",
      path: endpoint(5).path,
      operationId: endpoint(5).operationId,
      inputSchema: renameSchema,
      handler: (input) =>
        run(renameSchema, input, async (parsed): Promise<void> => {
          await client.databasesRename(parsed, parsed.body as ResourceMoveDefinition);
        }),
    },
    {
      name: "databases_pause",
      description: "Pauses a database (POST .../databases/{databaseName}/pause).",
      method: "POST",
      path: endpoint(6).path,
      operationId: endpoint(6).operationId,
      inputSchema: pauseSchema,
      handler: (input) =>
        run(pauseSchema, input, (parsed): Promise<Database> => client.databasesPause(parsed)),
    },
    {
      name: "databases_resume",
      description: "Resumes a database (POST .../databases/{databaseName}/resume).",
      method: "POST",
      path: endpoint(7).path,
      operationId: endpoint(7).operationId,
      inputSchema: resumeSchema,
      handler: (input) =>
        run(resumeSchema, input, (parsed): Promise<Database> => client.databasesResume(parsed)),
    },
    {
      name: "databases_upgrade_data_warehouse",
      description: "Upgrades a data warehouse (POST .../databases/{databaseName}/upgradeDataWarehouse).",
      method: "POST",
      path: endpoint(8).path,
      operationId: endpoint(8).operationId,
      inputSchema: upgradeSchema,
      handler: (input) =>
        run(upgradeSchema, input, async (parsed): Promise<void> => {
          await client.databasesUpgradeDataWarehouse(parsed);
        }),
    },
    {
      name: "databases_list_by_elastic_pool",
      description:
        "Gets a list of databases in an elastic pool (GET .../elasticPools/{elasticPoolName}/databases).",
      method: "GET",
      path: endpoint(9).path,
      operationId: endpoint(9).operationId,
      inputSchema: listByElasticPoolSchema,
      handler: (input) =>
        run(listByElasticPoolSchema, input, (parsed): Promise<DatabaseListResult> =>
          client.databasesListByElasticPool(parsed)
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
