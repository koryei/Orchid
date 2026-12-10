import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DownloadedProduct,
  type DownloadedProductResourcesPage,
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

/** Semantic MCP server exposing every operation of the downloaded products API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-downloadedproduct-2016-01-01-swagger";
const SERVER_VERSION = "2016.1.1";

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/downloadedProducts";
const ITEM_PATH = `${LIST_PATH}/{productName}`;

const COMMON_FIELDS = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials that uniquely identify the Azure subscription."),
  resourceGroup: z.string().min(1).describe("The resource group the resource is located under."),
  activationName: z.string().min(1).describe("Name of the activation."),
  apiVersion: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Client API version, e.g. 2016-01-01"),
};

const PRODUCT_NAME_FIELD = {
  productName: z.string().min(1).describe("Name of the product."),
};

/** Recursive JSON value schema used for the free-form product payload. */
const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const downloadedProductsListSchema = z.object({ ...COMMON_FIELDS }).strict();

const downloadedProductsGetSchema = z.object({ ...COMMON_FIELDS, ...PRODUCT_NAME_FIELD }).strict();

const downloadedProductsDeleteSchema = z.object({ ...COMMON_FIELDS, ...PRODUCT_NAME_FIELD }).strict();

const downloadedProductsCreateSchema = z
  .object({
    ...COMMON_FIELDS,
    ...PRODUCT_NAME_FIELD,
    body: z
      .record(jsonValueSchema)
      .describe("Downloaded product resource definition (Azure resource envelope)."),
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

function toProduct(body: Record<string, unknown>): DownloadedProduct {
  return body as DownloadedProduct;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "downloaded_products_list",
      description: `Get a list of downloaded products from GET ${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "DownloadedProducts_List",
      inputSchema: downloadedProductsListSchema,
      handler: (input) =>
        run(
          downloadedProductsListSchema,
          input,
          async (parsed): Promise<DownloadedProductResourcesPage> =>
            client.downloadedProductsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroup: parsed.resourceGroup,
              activationName: parsed.activationName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "downloaded_products_get",
      description: `Get a downloaded product from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "DownloadedProducts_Get",
      inputSchema: downloadedProductsGetSchema,
      handler: (input) =>
        run(
          downloadedProductsGetSchema,
          input,
          async (parsed): Promise<DownloadedProduct> =>
            client.downloadedProductsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroup: parsed.resourceGroup,
              activationName: parsed.activationName,
              productName: parsed.productName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "downloaded_products_delete",
      description: `Delete a downloaded product from DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "DownloadedProducts_Delete",
      inputSchema: downloadedProductsDeleteSchema,
      handler: (input) =>
        run(
          downloadedProductsDeleteSchema,
          input,
          async (parsed): Promise<DownloadedProduct> =>
            client.downloadedProductsDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroup: parsed.resourceGroup,
              activationName: parsed.activationName,
              productName: parsed.productName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "downloaded_products_create",
      description: `Creates a downloaded product from PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "DownloadedProducts_Create",
      inputSchema: downloadedProductsCreateSchema,
      handler: (input) =>
        run(
          downloadedProductsCreateSchema,
          input,
          async (parsed): Promise<DownloadedProduct> =>
            client.downloadedProductsCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroup: parsed.resourceGroup,
              activationName: parsed.activationName,
              productName: parsed.productName,
              apiVersion: parsed.apiVersion,
              body: toProduct(parsed.body),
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
