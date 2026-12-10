import { z } from "zod";
import {
  API_VERSION,
  ApiError,
  PRODUCT_PACKAGES_PATH,
  PRODUCT_PACKAGE_PATH,
  ProductPackageClient,
  type ClientOptions,
  type ProductPackage,
  type ProductPackagesList,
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

/** Semantic MCP server exposing every product package operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-productpackage-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe(`Client API version, defaults to ${API_VERSION}`);

const subscriptionIdField = z
  .string()
  .min(1)
  .regex(/^[^/\\]+$/)
  .describe(
    "Subscription credentials that uniquely identify the Azure subscription. The subscription ID forms part of the URI for every service call."
  );

const productIdField = z
  .string()
  .min(1)
  .regex(/^[^/\\]+$/)
  .describe("The product identifier.");

const productPackagePropertiesSchema = z
  .object({
    fileContainerId: z
      .string()
      .optional()
      .describe("File container resource identifier containing product manifest."),
    isDeployable: z
      .boolean()
      .optional()
      .describe("Value indicating whether the package is applicable for deployment."),
    isUpdatable: z
      .boolean()
      .optional()
      .describe("Value indicating whether the package is applicable for update."),
    productDeploymentId: z
      .string()
      .optional()
      .describe("The identifier of product deployment; null if this version is not installed."),
    provisioningState: z.string().optional().describe("Provisioning state of the resource."),
  })
  .strict()
  .describe("Properties for Product package.");

const productPackageSchema = z
  .object({
    id: z.string().optional().describe("ID of the resource."),
    location: z.string().optional().describe("Location of the resource."),
    name: z.string().optional().describe("Name of the resource."),
    type: z.string().optional().describe("Type of Resource."),
    properties: productPackagePropertiesSchema.optional(),
  })
  .strict()
  .describe("Properties for a product package.");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    apiVersion: apiVersionField,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    productId: productIdField,
    apiVersion: apiVersionField,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    productId: productIdField,
    apiVersion: apiVersionField,
    body: productPackageSchema.optional(),
  })
  .strict();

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
export function createMcpTools(client: ProductPackageClient): readonly McpTool[] {
  return [
    {
      name: "product_packages_list",
      description: `Returns an array of product packages from GET ${PRODUCT_PACKAGES_PATH}.`,
      method: "GET",
      path: PRODUCT_PACKAGES_PATH,
      operationId: "ProductPackages_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<ProductPackagesList> =>
          client.productPackagesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "product_packages_get",
      description: `Retrieves the specific product package details from GET ${PRODUCT_PACKAGE_PATH}.`,
      method: "GET",
      path: PRODUCT_PACKAGE_PATH,
      operationId: "ProductPackages_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, (parsed): Promise<ProductPackage> =>
          client.productPackagesGet({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "product_packages_create",
      description: `Creates a new product package through PUT ${PRODUCT_PACKAGE_PATH}.`,
      method: "PUT",
      path: PRODUCT_PACKAGE_PATH,
      operationId: "ProductPackages_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<ProductPackage> =>
          client.productPackagesCreate(
            {
              subscriptionId: parsed.subscriptionId,
              productId: parsed.productId,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "product_packages_delete",
      description: `Deletes a product package through DELETE ${PRODUCT_PACKAGE_PATH}.`,
      method: "DELETE",
      path: PRODUCT_PACKAGE_PATH,
      operationId: "ProductPackages_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<string> => {
          await client.productPackagesDelete({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProductPackageClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProductPackageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProductPackageClient());

export type { ClientOptions };
