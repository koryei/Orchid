import { z } from "zod";
import { ApiError, VisionClient, type ClientOptions, type Json } from "./client";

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

/** Semantic MCP server exposing every operation of the Vision API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-vision-v1-openapi";
const SERVER_VERSION = "v1";

/** A Google resource name (`projects/p/locations/l/productSets/s`) or bare id. */
const resourceName = (label: string, example: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(1024)
    .refine((value) => !value.split(/[\\/]/).some((part) => part === ".." || part === "."), {
      message: `${label} must not contain path traversal segments`,
    })
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), {
      message: `${label} must not contain control characters`,
    })
    .describe(`${label} (example: ${example})`);

const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body");

const commonQueryFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector for a partial response."),
  key: z.string().optional().describe("API key for the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return indented response."),
  quotaUser: z.string().max(40).optional().describe("Quota-tracking identifier."),
  uploadProtocol: z.string().optional().describe("Upload protocol (raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const pagingQueryFields = {
  ...commonQueryFields,
  pageSize: z.number().int().min(0).optional().describe("Maximum number of items to return."),
  pageToken: z.string().optional().describe("Token from a previous list request."),
};

const operationQueryFields = {
  ...pagingQueryFields,
  filter: z.string().optional().describe("The standard list filter."),
};

const commonQuery = z.object(commonQueryFields).strict();
const pagingQuery = z.object(pagingQueryFields).strict();
const operationQuery = z.object(operationQueryFields).strict();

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
export function createMcpTools(client: VisionClient): readonly McpTool[] {
  const fileBatchSchema = z.object({ body: jsonBody, query: commonQuery.optional() }).strict();
  const imageBatchSchema = z.object({ body: jsonBody, query: commonQuery.optional() }).strict();
  const parentFileBatchSchema = z
    .object({
      parent: resourceName("parent", "projects/project-A/locations/eu"),
      body: jsonBody,
      query: commonQuery.optional(),
    })
    .strict();
  const parentImageBatchSchema = z
    .object({
      parent: resourceName("parent", "projects/project-A/locations/eu"),
      body: jsonBody,
      query: commonQuery.optional(),
    })
    .strict();
  const nameOnlySchema = z
    .object({
      name: resourceName("name", "projects/p/locations/l/productSets/s"),
      query: commonQuery.optional(),
    })
    .strict();
  const getOperationSchema = z
    .object({
      name: resourceName("name", "operations/abc123"),
      query: operationQuery.optional(),
    })
    .strict();
  const cancelOperationSchema = z
    .object({
      name: resourceName("name", "operations/abc123"),
      body: jsonBody.optional(),
      query: commonQuery.optional(),
    })
    .strict();
  const patchProductSetSchema = z
    .object({
      name: resourceName("name", "projects/p/locations/l/productSets/s"),
      body: jsonBody,
      query: z
        .object({ ...commonQueryFields, updateMask: z.string().optional().describe("Fields to update.") })
        .strict()
        .optional(),
    })
    .strict();
  const listProductsInSetSchema = z
    .object({
      name: resourceName("name", "projects/p/locations/l/productSets/s"),
      query: pagingQuery.optional(),
    })
    .strict();
  const productSetMemberSchema = z
    .object({
      name: resourceName("name", "projects/p/locations/l/productSets/s"),
      body: jsonBody,
      query: commonQuery.optional(),
    })
    .strict();
  const parentListSchema = z
    .object({
      parent: resourceName("parent", "projects/p/locations/l"),
      query: pagingQuery.optional(),
    })
    .strict();
  const parentCreateProductSetSchema = z
    .object({
      parent: resourceName("parent", "projects/p/locations/l"),
      body: jsonBody,
      query: z
        .object({ ...commonQueryFields, productSetId: z.string().optional().describe("Client resource id.") })
        .strict()
        .optional(),
    })
    .strict();
  const parentCreateProductSchema = z
    .object({
      parent: resourceName("parent", "projects/p/locations/l"),
      body: jsonBody,
      query: z
        .object({ ...commonQueryFields, productId: z.string().optional().describe("Client resource id.") })
        .strict()
        .optional(),
    })
    .strict();
  const parentCreateReferenceImageSchema = z
    .object({
      parent: resourceName("parent", "projects/p/locations/l/products/p"),
      body: jsonBody,
      query: z
        .object({
          ...commonQueryFields,
          referenceImageId: z.string().optional().describe("Client resource id."),
        })
        .strict()
        .optional(),
    })
    .strict();
  const parentBodySchema = z
    .object({
      parent: resourceName("parent", "projects/p/locations/l"),
      body: jsonBody,
      query: commonQuery.optional(),
    })
    .strict();

  return [
    {
      name: "annotate_files",
      description: "Annotate a batch of files (PDF, TIFF, GIF) via POST /v1/files:annotate.",
      method: "POST",
      path: "/v1/files:annotate",
      operationId: "vision.files.annotate",
      inputSchema: fileBatchSchema,
      handler: (input) =>
        run(fileBatchSchema, input, async (parsed): Promise<Json> => client.annotateFiles(parsed.body)),
    },
    {
      name: "async_batch_annotate_files",
      description: "Run asynchronous file annotation via POST /v1/files:asyncBatchAnnotate.",
      method: "POST",
      path: "/v1/files:asyncBatchAnnotate",
      operationId: "vision.files.asyncBatchAnnotate",
      inputSchema: fileBatchSchema,
      handler: (input) =>
        run(fileBatchSchema, input, async (parsed): Promise<Json> =>
          client.asyncBatchAnnotateFiles(parsed.body)
        ),
    },
    {
      name: "annotate_images",
      description: "Annotate a batch of images via POST /v1/images:annotate.",
      method: "POST",
      path: "/v1/images:annotate",
      operationId: "vision.images.annotate",
      inputSchema: imageBatchSchema,
      handler: (input) =>
        run(imageBatchSchema, input, async (parsed): Promise<Json> => client.annotateImages(parsed.body)),
    },
    {
      name: "async_batch_annotate_images",
      description: "Run asynchronous image annotation via POST /v1/images:asyncBatchAnnotate.",
      method: "POST",
      path: "/v1/images:asyncBatchAnnotate",
      operationId: "vision.images.asyncBatchAnnotate",
      inputSchema: imageBatchSchema,
      handler: (input) =>
        run(imageBatchSchema, input, async (parsed): Promise<Json> =>
          client.asyncBatchAnnotateImages(parsed.body)
        ),
    },
    {
      name: "delete_product_set",
      description: "Permanently delete a ProductSet via DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "vision.projects.locations.productSets.delete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<Json> => client.deleteProductSet(parsed.name)),
    },
    {
      name: "get_operation",
      description: "Get the latest state of a long-running operation via GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "vision.projects.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed): Promise<Json> =>
          client.getOperation(parsed.name, parsed.query ?? {})
        ),
    },
    {
      name: "patch_product_set",
      description: "Update a ProductSet (display_name only) via PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "vision.projects.locations.productSets.patch",
      inputSchema: patchProductSetSchema,
      handler: (input) =>
        run(patchProductSetSchema, input, async (parsed): Promise<Json> =>
          client.patchProductSet(parsed.name, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "list_products_in_product_set",
      description: "List the Products in a ProductSet via GET /v1/{name}/products.",
      method: "GET",
      path: "/v1/{name}/products",
      operationId: "vision.projects.locations.productSets.products.list",
      inputSchema: listProductsInSetSchema,
      handler: (input) =>
        run(listProductsInSetSchema, input, async (parsed): Promise<Json> =>
          client.listProductsInProductSet(parsed.name, parsed.query ?? {})
        ),
    },
    {
      name: "add_product_to_product_set",
      description: "Add a Product to a ProductSet via POST /v1/{name}:addProduct.",
      method: "POST",
      path: "/v1/{name}:addProduct",
      operationId: "vision.projects.locations.productSets.addProduct",
      inputSchema: productSetMemberSchema,
      handler: (input) =>
        run(productSetMemberSchema, input, async (parsed): Promise<Json> =>
          client.addProduct(parsed.name, parsed.body)
        ),
    },
    {
      name: "cancel_operation",
      description: "Start asynchronous cancellation of a long-running operation via POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "vision.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<Json> =>
          client.cancelOperation(parsed.name, parsed.body ?? {})
        ),
    },
    {
      name: "remove_product_from_product_set",
      description: "Remove a Product from a ProductSet via POST /v1/{name}:removeProduct.",
      method: "POST",
      path: "/v1/{name}:removeProduct",
      operationId: "vision.projects.locations.productSets.removeProduct",
      inputSchema: productSetMemberSchema,
      handler: (input) =>
        run(productSetMemberSchema, input, async (parsed): Promise<Json> =>
          client.removeProduct(parsed.name, parsed.body)
        ),
    },
    {
      name: "annotate_files_at_parent",
      description: "Annotate files inside a project location via POST /v1/{parent}/files:annotate.",
      method: "POST",
      path: "/v1/{parent}/files:annotate",
      operationId: "vision.projects.locations.files.annotate",
      inputSchema: parentFileBatchSchema,
      handler: (input) =>
        run(parentFileBatchSchema, input, async (parsed): Promise<Json> =>
          client.annotateFilesAtParent(parsed.parent, parsed.body)
        ),
    },
    {
      name: "async_batch_annotate_files_at_parent",
      description:
        "Run asynchronous file annotation at a location via POST /v1/{parent}/files:asyncBatchAnnotate.",
      method: "POST",
      path: "/v1/{parent}/files:asyncBatchAnnotate",
      operationId: "vision.projects.locations.files.asyncBatchAnnotate",
      inputSchema: parentFileBatchSchema,
      handler: (input) =>
        run(parentFileBatchSchema, input, async (parsed): Promise<Json> =>
          client.asyncBatchAnnotateFilesAtParent(parsed.parent, parsed.body)
        ),
    },
    {
      name: "annotate_images_at_parent",
      description: "Annotate images inside a project location via POST /v1/{parent}/images:annotate.",
      method: "POST",
      path: "/v1/{parent}/images:annotate",
      operationId: "vision.projects.locations.images.annotate",
      inputSchema: parentImageBatchSchema,
      handler: (input) =>
        run(parentImageBatchSchema, input, async (parsed): Promise<Json> =>
          client.annotateImagesAtParent(parsed.parent, parsed.body)
        ),
    },
    {
      name: "async_batch_annotate_images_at_parent",
      description:
        "Run asynchronous image annotation at a location via POST /v1/{parent}/images:asyncBatchAnnotate.",
      method: "POST",
      path: "/v1/{parent}/images:asyncBatchAnnotate",
      operationId: "vision.projects.locations.images.asyncBatchAnnotate",
      inputSchema: parentImageBatchSchema,
      handler: (input) =>
        run(parentImageBatchSchema, input, async (parsed): Promise<Json> =>
          client.asyncBatchAnnotateImagesAtParent(parsed.parent, parsed.body)
        ),
    },
    {
      name: "list_product_sets",
      description: "List ProductSets under a project location via GET /v1/{parent}/productSets.",
      method: "GET",
      path: "/v1/{parent}/productSets",
      operationId: "vision.projects.locations.productSets.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed): Promise<Json> =>
          client.listProductSets(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "create_product_set",
      description: "Create a ProductSet via POST /v1/{parent}/productSets.",
      method: "POST",
      path: "/v1/{parent}/productSets",
      operationId: "vision.projects.locations.productSets.create",
      inputSchema: parentCreateProductSetSchema,
      handler: (input) =>
        run(parentCreateProductSetSchema, input, async (parsed): Promise<Json> =>
          client.createProductSet(parsed.parent, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "import_product_sets",
      description: "Import ProductSets from a CSV on Google Cloud Storage via POST /v1/{parent}/productSets:import.",
      method: "POST",
      path: "/v1/{parent}/productSets:import",
      operationId: "vision.projects.locations.productSets.import",
      inputSchema: parentBodySchema,
      handler: (input) =>
        run(parentBodySchema, input, async (parsed): Promise<Json> =>
          client.importProductSets(parsed.parent, parsed.body)
        ),
    },
    {
      name: "list_products",
      description: "List products via GET /v1/{parent}/products.",
      method: "GET",
      path: "/v1/{parent}/products",
      operationId: "vision.projects.locations.products.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed): Promise<Json> =>
          client.listProducts(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "create_product",
      description: "Create a Product via POST /v1/{parent}/products.",
      method: "POST",
      path: "/v1/{parent}/products",
      operationId: "vision.projects.locations.products.create",
      inputSchema: parentCreateProductSchema,
      handler: (input) =>
        run(parentCreateProductSchema, input, async (parsed): Promise<Json> =>
          client.createProduct(parsed.parent, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "purge_products",
      description: "Asynchronously delete Products via POST /v1/{parent}/products:purge.",
      method: "POST",
      path: "/v1/{parent}/products:purge",
      operationId: "vision.projects.locations.products.purge",
      inputSchema: parentBodySchema,
      handler: (input) =>
        run(parentBodySchema, input, async (parsed): Promise<Json> =>
          client.purgeProducts(parsed.parent, parsed.body)
        ),
    },
    {
      name: "list_reference_images",
      description: "List reference images of a product via GET /v1/{parent}/referenceImages.",
      method: "GET",
      path: "/v1/{parent}/referenceImages",
      operationId: "vision.projects.locations.products.referenceImages.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed): Promise<Json> =>
          client.listReferenceImages(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "create_reference_image",
      description: "Create a ReferenceImage via POST /v1/{parent}/referenceImages.",
      method: "POST",
      path: "/v1/{parent}/referenceImages",
      operationId: "vision.projects.locations.products.referenceImages.create",
      inputSchema: parentCreateReferenceImageSchema,
      handler: (input) =>
        run(parentCreateReferenceImageSchema, input, async (parsed): Promise<Json> =>
          client.createReferenceImage(parsed.parent, parsed.body, parsed.query ?? {})
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VisionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VisionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VisionClient());

export type { ClientOptions };
