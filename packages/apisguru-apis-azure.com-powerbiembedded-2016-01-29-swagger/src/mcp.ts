import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameRequest,
  type CheckNameResponse,
  type CreateWorkspaceCollectionRequest,
  type MigrateWorkspaceCollectionRequest,
  type OperationList,
  type UpdateWorkspaceCollectionRequest,
  type WorkspaceCollection,
  type WorkspaceCollectionAccessKey,
  type WorkspaceCollectionAccessKeys,
  type WorkspaceCollectionList,
  type WorkspaceList,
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

/** Semantic MCP server exposing every operation of the Power BI Embedded API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-powerbiembedded-2016-01-29-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/workspaceCollections";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z-]+$/)
  .describe("Gets subscription credentials which uniquely identify a Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-01-29)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Azure resource group name");

const workspaceCollectionNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .describe("Power BI Embedded Workspace Collection name");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9 ]+$/)
  .describe("Azure location");

const tagsSchema = z.record(z.string()).describe("Resource tags as key-value pairs");

const skuSchema = z
  .object({
    name: z.enum(["S1"]).describe("SKU name"),
    tier: z.enum(["Standard"]).describe("SKU tier"),
  })
  .strict();

const checkNameRequestSchema = z
  .object({
    name: z.string().min(1).max(63).optional().describe("Workspace collection name"),
    type: z
      .string()
      .min(1)
      .optional()
      .describe("Resource type, defaults to Microsoft.PowerBI/workspaceCollections"),
  })
  .strict()
  .describe("Check name availability request");

const createCollectionBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("Azure location"),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Create workspace collection request");

const updateCollectionBodySchema = z
  .object({
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Update workspace collection request");

const migrateBodySchema = z
  .object({
    resources: z.array(z.string().min(1)).optional().describe("Resource ids of the collections to migrate"),
    targetResourceGroup: z.string().min(1).optional().describe("Target resource group name"),
  })
  .strict()
  .describe("Workspace migration request");

const accessKeySchema = z
  .object({
    keyName: z.enum(["key1", "key2"]).optional().describe("Key name to regenerate"),
  })
  .strict()
  .describe("Access key to regenerate");

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    body: checkNameRequestSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const collectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceCollectionName: workspaceCollectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createCollectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceCollectionName: workspaceCollectionNameSchema,
    body: createCollectionBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateCollectionSchema = collectionSchema
  .extend({ body: updateCollectionBodySchema })
  .describe("Update an existing workspace collection");

const migrateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    body: migrateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceCollectionName: workspaceCollectionNameSchema,
    body: accessKeySchema,
    apiVersion: apiVersionSchema,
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
      name: "operations_list",
      description: "Indicates which operations can be performed by the Power BI Resource Provider.",
      method: "GET",
      path: "/providers/Microsoft.PowerBI/operations",
      operationId: "getAvailableOperations",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(z.object({ apiVersion: apiVersionSchema }).strict(), input, async (parsed): Promise<OperationList> =>
          client.getAvailableOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspace_collections_check_name_availability",
      description: "Verify the specified Power BI Workspace Collection name is valid and not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/locations/{location}/checkNameAvailability",
      operationId: "WorkspaceCollections_checkNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<CheckNameResponse> => {
          const body: CheckNameRequest = parsed.body;
          return client.checkNameAvailability(parsed.location, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "workspace_collections_list_by_subscription",
      description: "Retrieves all existing Power BI workspace collections in the specified subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "WorkspaceCollections_listBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<WorkspaceCollectionList> =>
          client.listCollectionsBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspace_collections_migrate",
      description: "Migrates an existing Power BI Workspace Collection to a different resource group and/or subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
      operationId: "WorkspaceCollections_migrate",
      inputSchema: migrateSchema,
      handler: (input) =>
        run(migrateSchema, input, async (parsed): Promise<null> => {
          const body: MigrateWorkspaceCollectionRequest = parsed.body;
          await client.migrate(parsed.resourceGroupName, body, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "workspace_collections_list_by_resource_group",
      description: "Retrieves all existing Power BI workspace collections in the specified resource group.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "WorkspaceCollections_listByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<WorkspaceCollectionList> =>
          client.listCollectionsByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspace_collections_delete",
      description: "Delete a Power BI Workspace Collection (long running operation).",
      method: "DELETE",
      path: COLLECTION_BASE,
      operationId: "WorkspaceCollections_delete",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<null> => {
          await client.deleteCollection(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceCollectionName: parsed.workspaceCollectionName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "workspace_collections_get_by_name",
      description: "Retrieves an existing Power BI Workspace Collection.",
      method: "GET",
      path: COLLECTION_BASE,
      operationId: "WorkspaceCollections_getByName",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<WorkspaceCollection> =>
          client.getCollectionByName(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceCollectionName: parsed.workspaceCollectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "workspace_collections_update",
      description: "Update an existing Power BI Workspace Collection with the specified properties.",
      method: "PATCH",
      path: COLLECTION_BASE,
      operationId: "WorkspaceCollections_update",
      inputSchema: updateCollectionSchema,
      handler: (input) =>
        run(updateCollectionSchema, input, async (parsed): Promise<WorkspaceCollection> => {
          const body: UpdateWorkspaceCollectionRequest = parsed.body;
          return client.updateCollection(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceCollectionName: parsed.workspaceCollectionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "workspace_collections_create",
      description: "Creates a new Power BI Workspace Collection with the specified properties.",
      method: "PUT",
      path: COLLECTION_BASE,
      operationId: "WorkspaceCollections_create",
      inputSchema: createCollectionSchema,
      handler: (input) =>
        run(createCollectionSchema, input, async (parsed): Promise<WorkspaceCollection> => {
          const body: CreateWorkspaceCollectionRequest = parsed.body;
          return client.createCollection(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceCollectionName: parsed.workspaceCollectionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "workspace_collections_get_access_keys",
      description: "Retrieves the primary and secondary access keys for the specified Power BI Workspace Collection.",
      method: "POST",
      path: `${COLLECTION_BASE}/listKeys`,
      operationId: "WorkspaceCollections_getAccessKeys",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<WorkspaceCollectionAccessKeys> =>
          client.getAccessKeys(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceCollectionName: parsed.workspaceCollectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "workspace_collections_regenerate_key",
      description: "Regenerates the primary or secondary access key for the specified Power BI Workspace Collection.",
      method: "POST",
      path: `${COLLECTION_BASE}/regenerateKey`,
      operationId: "WorkspaceCollections_regenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<WorkspaceCollectionAccessKeys> => {
          const body: WorkspaceCollectionAccessKey = parsed.body;
          return client.regenerateKey(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceCollectionName: parsed.workspaceCollectionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "workspaces_list",
      description: "Retrieves all existing Power BI workspaces in the specified workspace collection.",
      method: "GET",
      path: `${COLLECTION_BASE}/workspaces`,
      operationId: "Workspaces_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<WorkspaceList> =>
          client.listWorkspaces(
            {
              resourceGroupName: parsed.resourceGroupName,
              workspaceCollectionName: parsed.workspaceCollectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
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
