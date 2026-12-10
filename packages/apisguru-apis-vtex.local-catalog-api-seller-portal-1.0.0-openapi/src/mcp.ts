import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Brand,
  type BrandList,
  type CategoryNode,
  type CategoryTree,
  type Product,
  type ProductDescription,
  type SkuIdList,
  type SkuSearch,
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

/** Semantic MCP server exposing every operation of the Seller Portal Catalog API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-catalog-api-seller-portal-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const idSchema = z.string().min(1).max(200).describe("Unique resource identifier");
const pageFrom = z.string().min(1).max(50).optional().describe("First page of the interval");
const pageTo = z.string().min(1).max(50).optional().describe("Last page of the interval");
const activeSchema = z.boolean().describe("Whether the resource is active");
const nameSchema = z.string().min(1).max(150).describe("Resource name");

const brandInputSchema = z
  .object({
    id: idSchema.optional(),
    name: nameSchema,
    isActive: activeSchema,
  })
  .strict();

const categoryValueSchema = z
  .object({
    id: idSchema.optional(),
    name: nameSchema.optional(),
    isActive: activeSchema.optional(),
  })
  .strict();

interface CategoryNodeInput {
  value?: z.infer<typeof categoryValueSchema>;
  children?: CategoryNodeInput[];
}

const categoryNodeSchema: z.ZodType<CategoryNodeInput> = z.lazy(() =>
  z
    .object({
      value: categoryValueSchema.optional(),
      children: z.array(categoryNodeSchema).optional(),
    })
    .strict()
);

const categoryTreeSchema = z
  .object({
    roots: z.array(categoryNodeSchema).describe("List of all categories of the store"),
    createdAt: z.string().optional(),
    updatedAt: z.string().optional(),
  })
  .strict();

const productSpecSchema = z
  .object({ name: z.string().min(1), values: z.array(z.string()) })
  .strict();

const productAttributeSchema = z
  .object({ name: z.string().min(1), value: z.string() })
  .strict();

const productImageSchema = z
  .object({ id: z.string().min(1), url: z.string().min(1), alt: z.string().optional() })
  .strict();

const skuSchema = z
  .object({
    id: idSchema.optional(),
    name: z.string().min(1).optional(),
    externalId: z.string().optional(),
    manufacturerCode: z.string().optional(),
    isActive: z.boolean(),
    weight: z.number().int().nonnegative(),
    dimensions: z
      .object({ width: z.number(), height: z.number(), length: z.number() })
      .strict(),
    specs: z.array(z.object({ name: z.string(), value: z.string() }).strict()).nullable(),
    images: z.array(z.string()),
  })
  .strict();

const productInputSchema = z
  .object({
    id: idSchema.optional(),
    status: z.enum(["active", "inactive"]),
    name: nameSchema,
    description: z.string().max(20_000).optional(),
    brandId: idSchema,
    categoryIds: z.array(idSchema),
    specs: z.array(productSpecSchema),
    attributes: z.array(productAttributeSchema),
    slug: z.string().min(1),
    images: z.array(productImageSchema),
    skus: z.array(skuSchema),
    origin: z.string().min(1),
    transportModal: z.string().nullable().optional(),
    taxCode: z.string().nullable().optional(),
  })
  .strict();

const productDescriptionInputSchema = z
  .object({ productId: idSchema, description: z.string().max(20_000) })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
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
      name: "list_brands",
      description:
        "List the brands of the store with pagination and optional name or search-word filters (GET /api/catalog-seller-portal/brands).",
      method: "GET",
      path: "/api/catalog-seller-portal/brands",
      operationId: "ListBrand",
      inputSchema: z
        .object({
          q: z.string().optional().describe("Search word"),
          from: pageFrom,
          to: pageTo,
          orderBy: z.string().optional().describe("Order criteria, e.g. name,asc"),
          name: z.string().optional().describe("Brand name filter"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              q: z.string().optional(),
              from: pageFrom,
              to: pageTo,
              orderBy: z.string().optional(),
              name: z.string().optional(),
            })
            .strict(),
          input,
          (parsed): Promise<BrandList> => client.listBrands(parsed)
        ),
    },
    {
      name: "create_brand",
      description: "Create a new brand in the store (POST /api/catalog-seller-portal/brands).",
      method: "POST",
      path: "/api/catalog-seller-portal/brands",
      operationId: "PostBrand",
      inputSchema: brandInputSchema,
      handler: (input) =>
        run(brandInputSchema, input, (parsed): Promise<Brand> => client.createBrand(parsed)),
    },
    {
      name: "get_brand",
      description: "Retrieve a brand by its identifier (GET /api/catalog-seller-portal/brands/{brandId}).",
      method: "GET",
      path: "/api/catalog-seller-portal/brands/{brandId}",
      operationId: "GetBrand",
      inputSchema: z.object({ brandId: idSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ brandId: idSchema }).strict(),
          input,
          (parsed): Promise<Brand> => client.getBrand(parsed.brandId)
        ),
    },
    {
      name: "update_brand",
      description: "Update an existing brand (PUT /api/catalog-seller-portal/brands/{brandId}).",
      method: "PUT",
      path: "/api/catalog-seller-portal/brands/{brandId}",
      operationId: "PutBrand",
      inputSchema: z.object({ brandId: idSchema, name: nameSchema, isActive: activeSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ brandId: idSchema, name: nameSchema, isActive: activeSchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.updateBrand(parsed.brandId, { name: parsed.name, isActive: parsed.isActive })
        ),
    },
    {
      name: "get_category_tree",
      description:
        "Retrieve the category tree of the store, optionally limited to a depth (GET /api/catalog-seller-portal/category-tree).",
      method: "GET",
      path: "/api/catalog-seller-portal/category-tree",
      operationId: "GetCategoryTree",
      inputSchema: z
        .object({ depth: z.number().int().nonnegative().optional().describe("Category tree level") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ depth: z.number().int().nonnegative().optional() }).strict(),
          input,
          (parsed): Promise<CategoryTree> => client.getCategoryTree(parsed.depth)
        ),
    },
    {
      name: "update_category_tree",
      description:
        "Replace the categories of the category tree (PUT /api/catalog-seller-portal/category-tree).",
      method: "PUT",
      path: "/api/catalog-seller-portal/category-tree",
      operationId: "UpdateCategoryTree",
      inputSchema: categoryTreeSchema,
      handler: (input) =>
        run(categoryTreeSchema, input, (parsed): Promise<void> => client.updateCategoryTree(parsed)),
    },
    {
      name: "create_category",
      description:
        "Create a category under a parent category (POST /api/catalog-seller-portal/category-tree/categories).",
      method: "POST",
      path: "/api/catalog-seller-portal/category-tree/categories",
      operationId: "CreateCategory",
      inputSchema: z
        .object({ parentId: idSchema, Name: z.string().min(1).max(150).describe("Category name") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ parentId: idSchema, Name: z.string().min(1).max(150) }).strict(),
          input,
          (parsed): Promise<CategoryNode> => client.createCategory(parsed)
        ),
    },
    {
      name: "get_category",
      description:
        "Retrieve a category by its identifier (GET /api/catalog-seller-portal/category-tree/categories/{categoryId}).",
      method: "GET",
      path: "/api/catalog-seller-portal/category-tree/categories/{categoryId}",
      operationId: "Getbyid",
      inputSchema: z.object({ categoryId: idSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ categoryId: idSchema }).strict(),
          input,
          (parsed): Promise<CategoryNode> => client.getCategory(parsed.categoryId)
        ),
    },
    {
      name: "create_product",
      description:
        "Create a product together with its SKUs (POST /api/catalog-seller-portal/products).",
      method: "POST",
      path: "/api/catalog-seller-portal/products",
      operationId: "PostProduct",
      inputSchema: productInputSchema,
      handler: (input) =>
        run(productInputSchema, input, (parsed): Promise<Product> => client.createProduct(parsed)),
    },
    {
      name: "get_product_by_query",
      description:
        "Retrieve a product by external ID, SKU ID, SKU external ID or slug using `param=value` (GET /api/catalog-seller-portal/products/{param}).",
      method: "GET",
      path: "/api/catalog-seller-portal/products/{param}",
      operationId: "GetProductQuery",
      inputSchema: z
        .object({
          param: z
            .string()
            .min(3)
            .max(300)
            .describe("Query pair such as `external-id=189371` or `slug=/vtex-shirt`"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ param: z.string().min(3).max(300) }).strict(),
          input,
          (parsed): Promise<Product> => client.getProductByQuery(parsed.param)
        ),
    },
    {
      name: "get_product",
      description:
        "Retrieve a product and its SKUs by product ID (GET /api/catalog-seller-portal/products/{productId}).",
      method: "GET",
      path: "/api/catalog-seller-portal/products/{productId}",
      operationId: "GetProduct",
      inputSchema: z.object({ productId: idSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ productId: idSchema }).strict(),
          input,
          (parsed): Promise<Product> => client.getProduct(parsed.productId)
        ),
    },
    {
      name: "update_product",
      description:
        "Update an existing product and its SKUs (PUT /api/catalog-seller-portal/products/{productId}).",
      method: "PUT",
      path: "/api/catalog-seller-portal/products/{productId}",
      operationId: "PutProduct",
      inputSchema: productInputSchema,
      handler: (input) =>
        run(
          productInputSchema,
          input,
          async (parsed): Promise<void> => {
            const productId = parsed.id;
            if (productId === undefined) {
              throw new Error("`id` is required to update a product");
            }
            const { id, ...body } = parsed;
            return client.updateProduct(productId, { ...body, id });
          }
        ),
    },
    {
      name: "get_product_description",
      description:
        "Retrieve the description of a product (GET /api/catalog-seller-portal/products/{productId}/description).",
      method: "GET",
      path: "/api/catalog-seller-portal/products/{productId}/description",
      operationId: "GetProductDescription",
      inputSchema: z.object({ productId: idSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ productId: idSchema }).strict(),
          input,
          (parsed): Promise<ProductDescription> => client.getProductDescription(parsed.productId)
        ),
    },
    {
      name: "update_product_description",
      description:
        "Update the description of a product (PUT /api/catalog-seller-portal/products/{productId}/description).",
      method: "PUT",
      path: "/api/catalog-seller-portal/products/{productId}/description",
      operationId: "PutProductDescription",
      inputSchema: productDescriptionInputSchema,
      handler: (input) =>
        run(
          productDescriptionInputSchema,
          input,
          async (parsed): Promise<void> =>
            client.updateProductDescription(parsed.productId, {
              productId: parsed.productId,
              description: parsed.description,
            })
        ),
    },
    {
      name: "search_skus",
      description:
        "Search SKUs by identifier or external identifier with pagination (GET /api/catalog-seller-portal/skus/_search).",
      method: "GET",
      path: "/api/catalog-seller-portal/skus/_search",
      operationId: "SearchSKU",
      inputSchema: z
        .object({
          from: pageFrom,
          to: pageTo,
          id: z.number().int().positive().optional().describe("SKU unique identifier number"),
          externalid: z
            .number()
            .int()
            .positive()
            .optional()
            .describe("SKU reference unique identifier number in the store"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              from: pageFrom,
              to: pageTo,
              id: z.number().int().positive().optional(),
              externalid: z.number().int().positive().optional(),
            })
            .strict(),
          input,
          (parsed): Promise<SkuSearch> => client.searchSkus(parsed)
        ),
    },
    {
      name: "list_sku_ids",
      description: "List every SKU identifier of the store (GET /api/catalog-seller-portal/skus/ids).",
      method: "GET",
      path: "/api/catalog-seller-portal/skus/ids",
      operationId: "ListSKU",
      inputSchema: z.object({ from: pageFrom, to: pageTo }).strict(),
      handler: (input) =>
        run(
          z.object({ from: pageFrom, to: pageTo }).strict(),
          input,
          (parsed): Promise<SkuIdList> => client.listSkuIds(parsed)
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

export type { Brand, BrandList, CategoryNode, CategoryTree, Product, ProductDescription, SkuIdList, SkuSearch };
