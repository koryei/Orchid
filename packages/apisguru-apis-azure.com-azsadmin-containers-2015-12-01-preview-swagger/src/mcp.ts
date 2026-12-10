import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContainerList,
  type MigrationResult,
  type StorageShare,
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

/** Semantic MCP server exposing every operation of the containers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-containers-2015-12-01-preview-swagger";
const SERVER_VERSION = "2015.12.1";

const FARMS =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}";

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("REST API version, e.g. 2015-12-01-preview");

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Subscription Id."),
  resourceGroupName: z.string().min(1).optional().describe("Resource group name."),
  farmId: z.string().min(1).optional().describe("Farm Id."),
  apiVersion: apiVersionSchema,
};

const operationResultSchema = z
  .object({
    ...scopeShape,
    operationId: z.string().min(1).describe("Operation Id of the migration job."),
  })
  .strict();

const containersListSchema = z
  .object({
    ...scopeShape,
    shareName: z.string().min(1).describe("Share name."),
    intent: z.string().min(1).describe("The container migration intent."),
    maxCount: z.number().int().optional().describe("The maximum number of containers."),
    startIndex: z.number().int().optional().describe("The starting index the resource provider uses."),
  })
  .strict();

const destinationSharesSchema = z
  .object({
    ...scopeShape,
    shareName: z.string().min(1).describe("Share name."),
  })
  .strict();

const migrateSchema = z
  .object({
    ...scopeShape,
    shareName: z.string().min(1).describe("Share name."),
    storageAccountName: z.string().min(1).describe("The storage account where the container locates."),
    containerName: z.string().min(1).describe("The container to be migrated."),
    destinationShareUncPath: z.string().min(1).describe("The UNC path of the destination share."),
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
      name: "containers_migration_status",
      description:
        `Returns the status of a container migration job from GET ${FARMS}/shares/operationresults/{operationId}.`,
      method: "GET",
      path: `${FARMS}/shares/operationresults/{operationId}`,
      operationId: "Containers_MigrationStatus",
      inputSchema: operationResultSchema,
      handler: (input) =>
        run(operationResultSchema, input, async (parsed): Promise<MigrationResult> =>
          client.containersMigrationStatus({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
            operationId: parsed.operationId,
          })
        ),
    },
    {
      name: "containers_cancel_migration",
      description:
        `Cancels a container migration job via POST ${FARMS}/shares/operationresults/{operationId}.`,
      method: "POST",
      path: `${FARMS}/shares/operationresults/{operationId}`,
      operationId: "Containers_CancelMigration",
      inputSchema: operationResultSchema,
      handler: (input) =>
        run(operationResultSchema, input, async (parsed): Promise<MigrationResult> =>
          client.containersCancelMigration({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
            operationId: parsed.operationId,
          })
        ),
    },
    {
      name: "containers_list",
      description:
        `Returns the list of containers which can be migrated in the specified share from GET ${FARMS}/shares/{shareName}/containers.`,
      method: "GET",
      path: `${FARMS}/shares/{shareName}/containers`,
      operationId: "Containers_List",
      inputSchema: containersListSchema,
      handler: (input) =>
        run(containersListSchema, input, async (parsed): Promise<ContainerList> =>
          client.containersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
            shareName: parsed.shareName,
            intent: parsed.intent,
            maxCount: parsed.maxCount,
            startIndex: parsed.startIndex,
          })
        ),
    },
    {
      name: "containers_list_destination_shares",
      description:
        `Returns the destination shares the system considers best candidates for migration from GET ${FARMS}/shares/{shareName}/destinationshares.`,
      method: "GET",
      path: `${FARMS}/shares/{shareName}/destinationshares`,
      operationId: "Containers_ListDestinationShares",
      inputSchema: destinationSharesSchema,
      handler: (input) =>
        run(destinationSharesSchema, input, async (parsed): Promise<readonly StorageShare[]> =>
          client.containersListDestinationShares({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
            shareName: parsed.shareName,
          })
        ),
    },
    {
      name: "containers_migrate",
      description:
        `Starts a container migration job to the specified destination share via POST ${FARMS}/shares/{shareName}/migrate.`,
      method: "POST",
      path: `${FARMS}/shares/{shareName}/migrate`,
      operationId: "Containers_Migrate",
      inputSchema: migrateSchema,
      handler: (input) =>
        run(migrateSchema, input, async (parsed): Promise<MigrationResult> =>
          client.containersMigrate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
            shareName: parsed.shareName,
            body: {
              storageAccountName: parsed.storageAccountName,
              containerName: parsed.containerName,
              destinationShareUncPath: parsed.destinationShareUncPath,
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

export type { ClientOptions };
