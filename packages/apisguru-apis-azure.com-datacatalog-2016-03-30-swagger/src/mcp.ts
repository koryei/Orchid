import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ADCCatalog,
  type ADCCatalogsListResult,
  type OperationEntityListResult,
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

/** Semantic MCP server exposing every operation of the Azure Data Catalog API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datacatalog-2016-03-30-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.DataCatalog/operations";
const CATALOGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataCatalog/catalogs";
const CATALOG_PATH = `${CATALOGS_PATH}/{catalogName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("A unique identifier for a Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-03-30)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");

const catalogNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the data catalog in the specified subscription and resource group.");

const principalsSchema = z
  .object({
    objectId: z.string().min(1).optional().describe("Object Id for the user"),
    upn: z.string().min(1).optional().describe("UPN of the user."),
  })
  .strict();

const catalogPropertiesSchema = z
  .object({
    admins: z.array(principalsSchema).optional().describe("Azure data catalog admin list."),
    enableAutomaticUnitAdjustment: z.boolean().optional().describe("Automatic unit adjustment enabled or not."),
    sku: z.enum(["Free", "Standard"]).optional().describe("Azure data catalog SKU."),
    successfullyProvisioned: z.boolean().optional().describe("Azure data catalog provision status."),
    units: z.number().int().optional().describe("Azure data catalog units."),
    users: z.array(principalsSchema).optional().describe("Azure data catalog user list."),
  })
  .strict();

const catalogSchema = z
  .object({
    etag: z.string().optional().describe("Resource etag"),
    id: z.string().optional().describe("Resource Id"),
    location: z.string().min(1).optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    properties: catalogPropertiesSchema.optional(),
  })
  .strict();

const operationsInputSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const catalogsInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const catalogInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    catalogName: catalogNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const writeCatalogInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    catalogName: catalogNameSchema,
    catalog: catalogSchema,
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
      name: "data_catalog_operations_list",
      description:
        "Lists all the available Azure Data Catalog service operations. GET /providers/Microsoft.DataCatalog/operations",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "ADCOperations_List",
      inputSchema: operationsInputSchema,
      handler: (input) =>
        run(operationsInputSchema, input, async (parsed): Promise<OperationEntityListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_catalog_catalogs_list_by_resource_group",
      description:
        "Lists all the Azure Data Catalogs available under the given resource group. GET .../providers/Microsoft.DataCatalog/catalogs",
      method: "GET",
      path: CATALOGS_PATH,
      operationId: "ADCCatalogs_ListtByResourceGroup",
      inputSchema: catalogsInputSchema,
      handler: (input) =>
        run(catalogsInputSchema, input, async (parsed): Promise<ADCCatalogsListResult> =>
          client.listCatalogs(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_catalog_catalogs_get",
      description: "Retrieves a JSON representation of one Azure Data Catalog. GET .../catalogs/{catalogName}",
      method: "GET",
      path: CATALOG_PATH,
      operationId: "ADCCatalogs_Get",
      inputSchema: catalogInputSchema,
      handler: (input) =>
        run(catalogInputSchema, input, async (parsed): Promise<ADCCatalog> =>
          client.getCatalog(
            { resourceGroupName: parsed.resourceGroupName, catalogName: parsed.catalogName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_catalog_catalogs_create_or_update",
      description:
        "Creates a data catalog or updates the patchable properties of an existing one. PUT .../catalogs/{catalogName}",
      method: "PUT",
      path: CATALOG_PATH,
      operationId: "ADCCatalogs_CreateOrUpdate",
      inputSchema: writeCatalogInputSchema,
      handler: (input) =>
        run(writeCatalogInputSchema, input, async (parsed): Promise<ADCCatalog> =>
          client.createOrUpdateCatalog(
            { resourceGroupName: parsed.resourceGroupName, catalogName: parsed.catalogName },
            parsed.catalog,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_catalog_catalogs_update",
      description: "Updates the existing data catalog deployment with the patchable properties. PATCH .../catalogs/{catalogName}",
      method: "PATCH",
      path: CATALOG_PATH,
      operationId: "ADCCatalogs_Update",
      inputSchema: writeCatalogInputSchema,
      handler: (input) =>
        run(writeCatalogInputSchema, input, async (parsed): Promise<ADCCatalog> =>
          client.updateCatalog(
            { resourceGroupName: parsed.resourceGroupName, catalogName: parsed.catalogName },
            parsed.catalog,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_catalog_catalogs_delete",
      description: "Deletes an existing Azure Data Catalog. DELETE .../catalogs/{catalogName}",
      method: "DELETE",
      path: CATALOG_PATH,
      operationId: "ADCCatalogs_Delete",
      inputSchema: catalogInputSchema,
      handler: (input) =>
        run(catalogInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteCatalog(
            { resourceGroupName: parsed.resourceGroupName, catalogName: parsed.catalogName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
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
