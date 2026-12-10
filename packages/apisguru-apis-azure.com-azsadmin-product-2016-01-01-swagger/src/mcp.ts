import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DownloadedProductResource,
  type Product,
  type ProductResource,
  type ProductResourcesPage,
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

/** Semantic MCP server exposing every operation of the Product API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-product-2016-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/products";
const ITEM_PATH = `${COLLECTION_PATH}/{productName}`;
const DOWNLOAD_PATH = `${ITEM_PATH}/download`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-01-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "Subscription credentials which uniquely identify the Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
  );

const resourceGroupSchema = z.string().min(1).describe("The resource group the resource is located under");

const activationNameSchema = z.string().min(1).describe("Name of the activation");

const productNameSchema = z
  .string()
  .min(1)
  .describe("Name of the product, e.g. Canonical.UbuntuServer1710-ARM.1.0.6");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroup: resourceGroupSchema,
    activationName: activationNameSchema,
    apiVersion: apiVersionSchema,
    nextLink: z.string().min(1).optional().describe("Continuation link from a previous page's nextLink"),
    filter: z.string().optional().describe("OData $filter expression"),
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroup: resourceGroupSchema,
    activationName: activationNameSchema,
    productName: productNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const downloadSchema = itemSchema;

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
      name: "products_list",
      description: `Return the list of products installed in an activation from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Products_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ProductResourcesPage> =>
          client.productsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            activationName: parsed.activationName,
            apiVersion: parsed.apiVersion,
            nextLink: parsed.nextLink,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "products_get",
      description: `Return a single product by name from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "Products_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ProductResource> =>
          client.productsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            activationName: parsed.activationName,
            productName: parsed.productName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "products_download",
      description: `Download a product from the Azure marketplace via POST ${DOWNLOAD_PATH}. This is a long-running operation that returns the accepted product resource.`,
      method: "POST",
      path: DOWNLOAD_PATH,
      operationId: "Products_Download",
      inputSchema: downloadSchema,
      handler: (input) =>
        run(downloadSchema, input, async (parsed): Promise<DownloadedProductResource> =>
          client.productsDownload({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            activationName: parsed.activationName,
            productName: parsed.productName,
            apiVersion: parsed.apiVersion,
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

export type { ClientOptions, Product };
