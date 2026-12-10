import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ExtendedProduct,
  type Product,
  type ProductList,
  type ProductLog,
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

const SERVER_NAME = "apisguru-apis-azure.com-azurestack-product-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/products";
const ITEM_PATH = `${COLLECTION_PATH}/{productName}`;
const GET_PRODUCTS_PATH = `${COLLECTION_PATH}/_all/GetProducts`;
const GET_PRODUCT_PATH = `${ITEM_PATH}/GetProduct`;
const LIST_DETAILS_PATH = `${ITEM_PATH}/listDetails`;
const UPLOAD_LOG_PATH = `${ITEM_PATH}/uploadProductLog`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "Subscription credentials that uniquely identify the Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
  );

const resourceGroupSchema = z.string().min(1).describe("Name of the resource group");

const registrationNameSchema = z.string().min(1).describe("Name of the Azure Stack registration");

const productNameSchema = z
  .string()
  .min(1)
  .describe("Name of the product, e.g. Microsoft.OSTCExtensions.VMAccessForLinux.1.4.7.1");

const deviceConfigurationSchema = z
  .object({
    deviceVersion: z.string().optional().describe("Version of the device"),
    identitySystem: z.enum(["AzureAD", "ADFS"]).optional().describe("Identity system of the device"),
  })
  .strict()
  .describe("Device configuration");

const logUpdateSchema = z
  .object({
    details: z.string().optional().describe("Error details related to operation"),
    error: z.string().optional().describe("Error related to the operation"),
    operation: z.string().optional().describe("Operation to log"),
    status: z.string().optional().describe("Operation status to log"),
  })
  .strict()
  .describe("Update details for product log");

const registrationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroup: resourceGroupSchema,
    registrationName: registrationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getProductsSchema = registrationSchema.extend({ body: deviceConfigurationSchema.optional() });

const productSchema = registrationSchema.extend({ productName: productNameSchema });

const getProductSchema = productSchema.extend({ body: deviceConfigurationSchema.optional() });

const listDetailsSchema = productSchema;

const uploadLogSchema = productSchema.extend({ body: logUpdateSchema.optional() });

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
      description: `Return the list of products registered in an Azure Stack registration from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Products_List",
      inputSchema: registrationSchema,
      handler: (input) =>
        run(registrationSchema, input, async (parsed): Promise<ProductList> =>
          client.productsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            registrationName: parsed.registrationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "products_get_products",
      description: `Return the list of products using the device configuration body from POST ${GET_PRODUCTS_PATH}.`,
      method: "POST",
      path: GET_PRODUCTS_PATH,
      operationId: "Products_GetProducts",
      inputSchema: getProductsSchema,
      handler: (input) =>
        run(getProductsSchema, input, async (parsed): Promise<ProductList> =>
          client.productsGetProducts({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            registrationName: parsed.registrationName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "products_get",
      description: `Return a single product by name from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "Products_Get",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed): Promise<Product> =>
          client.productsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            registrationName: parsed.registrationName,
            productName: parsed.productName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "products_get_product",
      description: `Return the specified product using the device configuration body from POST ${GET_PRODUCT_PATH}.`,
      method: "POST",
      path: GET_PRODUCT_PATH,
      operationId: "Products_GetProduct",
      inputSchema: getProductSchema,
      handler: (input) =>
        run(getProductSchema, input, async (parsed): Promise<Product> =>
          client.productsGetProduct({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            registrationName: parsed.registrationName,
            productName: parsed.productName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "products_list_details",
      description: `Return the extended properties of a product from POST ${LIST_DETAILS_PATH}.`,
      method: "POST",
      path: LIST_DETAILS_PATH,
      operationId: "Products_ListDetails",
      inputSchema: listDetailsSchema,
      handler: (input) =>
        run(listDetailsSchema, input, async (parsed): Promise<ExtendedProduct> =>
          client.productsListDetails({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            registrationName: parsed.registrationName,
            productName: parsed.productName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "products_upload_log",
      description: `Upload the operation log of a product via POST ${UPLOAD_LOG_PATH}.`,
      method: "POST",
      path: UPLOAD_LOG_PATH,
      operationId: "Products_UploadLog",
      inputSchema: uploadLogSchema,
      handler: (input) =>
        run(uploadLogSchema, input, async (parsed): Promise<ProductLog> =>
          client.productsUploadLog({
            subscriptionId: parsed.subscriptionId,
            resourceGroup: parsed.resourceGroup,
            registrationName: parsed.registrationName,
            productName: parsed.productName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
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
