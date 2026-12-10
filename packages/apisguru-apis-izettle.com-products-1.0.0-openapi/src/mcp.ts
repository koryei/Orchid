import { z } from "zod";
import {
  ApiError,
  ProductLibraryClient,
  type ClientOptions,
  type ProductCreateRequest,
  type FullProductUpdateRequest,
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

/** Semantic MCP server exposing every operation of the Product Library API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-izettle.com-products-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const uuid = z.string().uuid();
const organizationUuid = uuid.describe("UUID of the organization");
const categoryUuid = uuid.describe("UUID of the category");
const discountUuid = uuid.describe("UUID of the discount");
const importUuid = uuid.describe("UUID of the import");
const productUuid = uuid.describe("UUID of the product");
const taxRateUuid = uuid.describe("UUID of the tax rate");
const ifMatch = z.string().min(1).max(512).optional().describe("ETag the resource must match");
const ifNoneMatch = z.string().min(1).max(512).optional().describe("ETag of the cached resource");

const priceSchema = z
  .object({
    amount: z.number().int().min(0).describe("Amount in the smallest currency unit"),
    currencyId: z.string().min(3).max(3).describe("ISO 4217 currency code"),
  })
  .strict();

const categorySchema = z
  .object({
    name: z.string().min(0).max(100),
    uuid,
  })
  .strict();

const sourceSchema = z
  .object({ external: z.boolean().optional(), name: z.string().optional() })
  .strict();

const metadataSchema = z
  .object({ inPos: z.boolean(), source: sourceSchema.optional() })
  .strict();

const presentationDTOSchema = z
  .object({
    backgroundColor: z.string().optional(),
    imageUrl: z.string().optional(),
    textColor: z.string().optional(),
  })
  .strict();

const onlinePresentationSchema = z
  .object({
    additionalImageUrls: z.array(z.string().url()).max(25).optional(),
    displayImageUrl: z.string().url().optional(),
    mediaUrls: z.array(z.string().url()).max(8).optional(),
  })
  .strict();

const seoSchema = z
  .object({
    metaDescription: z.string().max(320).optional(),
    slug: z.string().min(1).max(256).optional(),
    title: z.string().max(256).optional(),
  })
  .strict();

const weightSchema = z.object({ unit: z.enum(["kg", "g", "oz", "lb"]), weight: z.number().min(0) }).strict();

const shippingSchema = z
  .object({
    shippingPricingModel: z.enum(["FREE", "STANDARD"]).optional(),
    weight: weightSchema.optional(),
    weightInGrams: z.number().int().min(0).max(2147483647).optional(),
  })
  .strict();

const onlinePropertiesSchema = z
  .object({
    status: z.enum(["ACTIVE", "HIDDEN"]),
    description: z.string().max(3500).optional(),
    presentation: onlinePresentationSchema.optional(),
    seo: seoSchema.optional(),
    shipping: shippingSchema.optional(),
    title: z.string().max(256).optional(),
  })
  .strict();

const variantOptionSchema = z
  .object({ name: z.string().min(1).max(30), value: z.string().min(1).max(256) })
  .strict();

const variantSchema = z
  .object({
    uuid,
    barcode: z.string().max(128).optional(),
    costPrice: priceSchema.optional(),
    description: z.string().max(1024).optional(),
    name: z.string().max(256).optional(),
    options: z.array(variantOptionSchema).min(1).max(99).optional(),
    presentation: presentationDTOSchema.optional(),
    price: priceSchema.optional(),
    sku: z.string().max(64).optional(),
    vatPercentage: z.number().min(0).max(100).optional(),
  })
  .strict();

const variantOptionPropertiesSchema = z
  .object({ value: z.string().min(1).max(256), imageUrl: z.string().min(1).max(256).optional() })
  .strict();

const variantOptionDefinitionSchema = z
  .object({
    name: z.string().min(1).max(30),
    properties: z.array(variantOptionPropertiesSchema).min(1).max(99),
  })
  .strict();

const variantOptionDefinitionsSchema = z
  .object({ definitions: z.array(variantOptionDefinitionSchema).min(1).max(3) })
  .strict();

const productFields = {
  name: z.string().min(1).max(256),
  category: categorySchema.optional(),
  categories: z.array(z.string()).max(1).optional(),
  description: z.string().max(1024).optional(),
  externalReference: z.string().optional(),
  imageLookupKeys: z.array(z.string()).optional(),
  metadata: metadataSchema.optional(),
  online: onlinePropertiesSchema.optional(),
  presentation: presentationDTOSchema.optional(),
  taxCode: z.string().optional(),
  taxExempt: z.boolean().optional(),
  taxRates: z.array(uuid).optional(),
  unitName: z.string().max(32).optional(),
  variantOptionDefinitions: variantOptionDefinitionsSchema.optional(),
  variants: z.array(variantSchema).optional(),
  vatPercentage: z.number().min(0).max(100).optional(),
};

const productCreateSchema = z
  .object({ ...productFields, uuid, createWithDefaultTax: z.boolean().optional() })
  .strict();

const fullProductUpdateSchema = z.object({ ...productFields, uuid }).strict();

const discountRequestSchema = z
  .object({
    uuid,
    amount: priceSchema.optional(),
    description: z.string().max(128).optional(),
    externalReference: z.string().max(128).optional(),
    imageLookupKeys: z.array(z.string()).optional(),
    name: z.string().max(64).optional(),
    percentage: z.number().min(0).max(100).optional(),
  })
  .strict();

const createCategoriesSchema = z.object({ categories: z.array(categorySchema) }).strict();

const renameCategorySchema = z
  .object({ name: z.string().min(1).max(100).regex(/\S/, "name must contain a non-space character") })
  .strict();

const bulkImportSchema = z.object({ products: z.array(fullProductUpdateSchema) }).strict();

const createSlugSchema = z.object({ productName: z.string().min(1).max(256) }).strict();

const taxRateSchema = z
  .object({
    uuid,
    label: z.string().min(0).max(512),
    default: z.boolean().optional(),
    percentage: z.number().max(100).optional(),
  })
  .strict();

const taxRatesCreateSchema = z.object({ taxRates: z.array(taxRateSchema).max(15) }).strict();

const taxRateUpdateSchema = z
  .object({
    default: z.boolean().optional(),
    label: z.string().max(512).optional(),
    percentage: z.number().max(100).optional(),
  })
  .strict();

const taxSettingsUpdateSchema = z.object({ taxationMode: z.enum(["EXCLUSIVE", "INCLUSIVE"]) }).strict();

const orgOnlySchema = z.object({ organizationUuid }).strict();

const orgAndCategorySchema = z.object({ organizationUuid, categoryUuid }).strict();
const orgAndDiscountSchema = z.object({ organizationUuid, discountUuid }).strict();
const orgAndImportSchema = z.object({ organizationUuid, importUuid }).strict();
const orgAndProductSchema = z.object({ organizationUuid, productUuid }).strict();

const taxRateIdSchema = z.object({ taxRateUuid }).strict();

const emptySchema = z.object({}).strict();

const librarySchema = z
  .object({
    organizationUuid,
    eventLogUuid: uuid.optional(),
    limit: z.number().int().min(1).max(500).optional(),
    offset: z.string().optional(),
    all: z.boolean().optional(),
  })
  .strict();

const deleteProductsSchema = z
  .object({ organizationUuid, uuid: z.array(uuid).min(1).describe("Product UUIDs to delete") })
  .strict();

const createProductSchema = z
  .object({
    organizationUuid,
    returnEntity: z.boolean().optional(),
    product: productCreateSchema,
  })
  .strict();

const updateProductSchema = z
  .object({
    organizationUuid,
    productUuid,
    ifMatch,
    product: fullProductUpdateSchema,
  })
  .strict();

const getProductSchema = z.object({ organizationUuid, productUuid, ifNoneMatch }).strict();

const getAllProductsV2Schema = z.object({ organizationUuid, sort: z.boolean().optional() }).strict();

const createDiscountSchema = z.object({ organizationUuid, discount: discountRequestSchema }).strict();

const getDiscountSchema = z.object({ organizationUuid, discountUuid, ifNoneMatch }).strict();

const updateDiscountSchema = z
  .object({ organizationUuid, discountUuid, ifMatch, discount: discountRequestSchema })
  .strict();

const createCategoriesToolSchema = z
  .object({ organizationUuid, categories: z.array(categorySchema) })
  .strict();

const renameCategoryToolSchema = z.object({ organizationUuid, categoryUuid, name: renameCategorySchema.shape.name }).strict();

const importLibrarySchema = z
  .object({ organizationUuid, products: z.array(fullProductUpdateSchema) })
  .strict();

const createSlugToolSchema = z.object({ organizationUuid, productName: createSlugSchema.shape.productName }).strict();

const createTaxRatesSchema = z.object({ taxRates: z.array(taxRateSchema).max(15) }).strict();

const updateTaxRateSchema = z.object({ taxRateUuid, taxRate: taxRateUpdateSchema }).strict();

const setTaxationModeSchema = z.object({ taxationMode: taxSettingsUpdateSchema.shape.taxationMode }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ProductLibraryClient): readonly McpTool[] {
  return [
    {
      name: "get_product_types",
      description: "Retrieve all categories of an organization (GET categories/v2).",
      method: "GET",
      path: "/organizations/{organizationUuid}/categories/v2",
      operationId: "getProductTypes",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed) => client.getProductTypes(parsed.organizationUuid)),
    },
    {
      name: "create_categories",
      description: "Create one or more product categories (POST categories/v2).",
      method: "POST",
      path: "/organizations/{organizationUuid}/categories/v2",
      operationId: "createCategories",
      inputSchema: createCategoriesToolSchema,
      handler: (input) =>
        run(createCategoriesToolSchema, input, async (parsed) =>
          client.createCategories(parsed.organizationUuid, { categories: parsed.categories })
        ),
    },
    {
      name: "delete_category",
      description: "Delete a single category by UUID (DELETE categories/v2/{categoryUuid}).",
      method: "DELETE",
      path: "/organizations/{organizationUuid}/categories/v2/{categoryUuid}",
      operationId: "deleteCategory",
      inputSchema: orgAndCategorySchema,
      handler: (input) =>
        run(orgAndCategorySchema, input, async (parsed) => {
          await client.deleteCategory(parsed.organizationUuid, parsed.categoryUuid);
          return { deleted: parsed.categoryUuid };
        }),
    },
    {
      name: "rename_category",
      description: "Rename a category (PATCH categories/v2/{categoryUuid}).",
      method: "PATCH",
      path: "/organizations/{organizationUuid}/categories/v2/{categoryUuid}",
      operationId: "renameCategory",
      inputSchema: renameCategoryToolSchema,
      handler: (input) =>
        run(renameCategoryToolSchema, input, async (parsed) => {
          await client.renameCategory(parsed.organizationUuid, parsed.categoryUuid, {
            name: parsed.name,
          });
          return { renamed: parsed.categoryUuid, name: parsed.name };
        }),
    },
    {
      name: "get_all_discounts",
      description: "Retrieve all discounts of an organization (GET discounts).",
      method: "GET",
      path: "/organizations/{organizationUuid}/discounts",
      operationId: "getAllDiscounts",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed) => client.getAllDiscounts(parsed.organizationUuid)),
    },
    {
      name: "create_discount",
      description: "Create a discount; the Location header carries the new resource (POST discounts).",
      method: "POST",
      path: "/organizations/{organizationUuid}/discounts",
      operationId: "createDiscount",
      inputSchema: createDiscountSchema,
      handler: (input) =>
        run(createDiscountSchema, input, async (parsed) => {
          await client.createDiscount(parsed.organizationUuid, parsed.discount);
          return { created: parsed.discount.uuid };
        }),
    },
    {
      name: "delete_discount",
      description: "Delete a single discount (DELETE discounts/{discountUuid}).",
      method: "DELETE",
      path: "/organizations/{organizationUuid}/discounts/{discountUuid}",
      operationId: "deleteDiscount",
      inputSchema: orgAndDiscountSchema,
      handler: (input) =>
        run(orgAndDiscountSchema, input, async (parsed) => {
          await client.deleteDiscount(parsed.organizationUuid, parsed.discountUuid);
          return { deleted: parsed.discountUuid };
        }),
    },
    {
      name: "get_discount",
      description: "Retrieve a single discount, optionally conditional on an ETag (GET discounts/{discountUuid}).",
      method: "GET",
      path: "/organizations/{organizationUuid}/discounts/{discountUuid}",
      operationId: "getDiscount",
      inputSchema: getDiscountSchema,
      handler: (input) =>
        run(getDiscountSchema, input, async (parsed) =>
          client.getDiscount(
            parsed.organizationUuid,
            parsed.discountUuid,
            parsed.ifNoneMatch ? { ifNoneMatch: parsed.ifNoneMatch } : {}
          )
        ),
    },
    {
      name: "update_discount",
      description: "Update a discount with a JSON merge patch, optionally conditional (PUT discounts/{discountUuid}).",
      method: "PUT",
      path: "/organizations/{organizationUuid}/discounts/{discountUuid}",
      operationId: "updateDiscount",
      inputSchema: updateDiscountSchema,
      handler: (input) =>
        run(updateDiscountSchema, input, async (parsed) => {
          await client.updateDiscount(
            parsed.organizationUuid,
            parsed.discountUuid,
            parsed.discount,
            parsed.ifMatch ? { ifMatch: parsed.ifMatch } : {}
          );
          return { updated: parsed.discountUuid };
        }),
    },
    {
      name: "get_all_image_urls",
      description: "Retrieve every library item image URL of an organization (GET images).",
      method: "GET",
      path: "/organizations/{organizationUuid}/images",
      operationId: "getAllImageUrls",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed) => client.getAllImageUrls(parsed.organizationUuid)),
    },
    {
      name: "get_latest_import_status",
      description: "Get the status of the latest library import (GET import/status).",
      method: "GET",
      path: "/organizations/{organizationUuid}/import/status",
      operationId: "getLatestImportStatus",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed) => client.getLatestImportStatus(parsed.organizationUuid)),
    },
    {
      name: "get_status_by_uuid",
      description: "Get the status of one import by UUID (GET import/status/{importUuid}).",
      method: "GET",
      path: "/organizations/{organizationUuid}/import/status/{importUuid}",
      operationId: "getStatusByUuid",
      inputSchema: orgAndImportSchema,
      handler: (input) =>
        run(orgAndImportSchema, input, async (parsed) =>
          client.getStatusByUuid(parsed.organizationUuid, parsed.importUuid)
        ),
    },
    {
      name: "import_library_v2",
      description: "Import a list of products into the library (POST import/v2).",
      method: "POST",
      path: "/organizations/{organizationUuid}/import/v2",
      operationId: "importLibraryV2",
      inputSchema: importLibrarySchema,
      handler: (input) =>
        run(importLibrarySchema, input, async (parsed) =>
          client.importLibraryV2(parsed.organizationUuid, { products: parsed.products })
        ),
    },
    {
      name: "get_library",
      description:
        "Retrieve the entire library, optionally incrementally from an event log UUID (GET library).",
      method: "GET",
      path: "/organizations/{organizationUuid}/library",
      operationId: "getLibrary",
      inputSchema: librarySchema,
      handler: (input) =>
        run(librarySchema, input, async (parsed) =>
          client.getLibrary(parsed.organizationUuid, {
            eventLogUuid: parsed.eventLogUuid,
            limit: parsed.limit,
            offset: parsed.offset,
            all: parsed.all,
          })
        ),
    },
    {
      name: "delete_products",
      description: "Delete a list of products by UUID (DELETE products?uuid=...).",
      method: "DELETE",
      path: "/organizations/{organizationUuid}/products",
      operationId: "deleteProducts",
      inputSchema: deleteProductsSchema,
      handler: (input) =>
        run(deleteProductsSchema, input, async (parsed) => {
          await client.deleteProducts(parsed.organizationUuid, parsed.uuid);
          return { deleted: parsed.uuid };
        }),
    },
    {
      name: "get_all_products_in_pos",
      description: "Retrieve all products visible in POS (GET products).",
      method: "GET",
      path: "/organizations/{organizationUuid}/products",
      operationId: "getAllProductsInPos",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed) => client.getAllProductsInPos(parsed.organizationUuid)),
    },
    {
      name: "create_product",
      description: "Create a product, optionally returning the created entity (POST products).",
      method: "POST",
      path: "/organizations/{organizationUuid}/products",
      operationId: "createProduct",
      inputSchema: createProductSchema,
      handler: (input) =>
        run(createProductSchema, input, async (parsed) =>
          client.createProduct(
            parsed.organizationUuid,
            parsed.product as ProductCreateRequest,
            parsed.returnEntity === undefined ? {} : { returnEntity: parsed.returnEntity }
          )
        ),
    },
    {
      name: "create_product_slug",
      description: "Create a unique product slug used for product URLs (POST products/online/slug).",
      method: "POST",
      path: "/organizations/{organizationUuid}/products/online/slug",
      operationId: "createProductSlug",
      inputSchema: createSlugToolSchema,
      handler: (input) =>
        run(createSlugToolSchema, input, async (parsed) =>
          client.createProductSlug(parsed.organizationUuid, { productName: parsed.productName })
        ),
    },
    {
      name: "get_all_options",
      description: "Retrieve an aggregate of active variant options (GET products/options).",
      method: "GET",
      path: "/organizations/{organizationUuid}/products/options",
      operationId: "getAllOptions",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed) => client.getAllOptions(parsed.organizationUuid)),
    },
    {
      name: "get_all_products_v2",
      description: "Retrieve all products visible in POS, v2 (GET products/v2).",
      method: "GET",
      path: "/organizations/{organizationUuid}/products/v2",
      operationId: "getAllProductsV2",
      inputSchema: getAllProductsV2Schema,
      handler: (input) =>
        run(getAllProductsV2Schema, input, async (parsed) =>
          client.getAllProductsV2(
            parsed.organizationUuid,
            parsed.sort === undefined ? {} : { sort: parsed.sort }
          )
        ),
    },
    {
      name: "count_all_products",
      description: "Count the existing products (GET products/v2/count).",
      method: "GET",
      path: "/organizations/{organizationUuid}/products/v2/count",
      operationId: "countAllProducts",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed) => client.countAllProducts(parsed.organizationUuid)),
    },
    {
      name: "update_product",
      description: "Update a product with a JSON merge patch, optionally conditional (PUT products/v2/{productUuid}).",
      method: "PUT",
      path: "/organizations/{organizationUuid}/products/v2/{productUuid}",
      operationId: "updateProduct",
      inputSchema: updateProductSchema,
      handler: (input) =>
        run(updateProductSchema, input, async (parsed) => {
          await client.updateProduct(
            parsed.organizationUuid,
            parsed.productUuid,
            parsed.product as FullProductUpdateRequest,
            parsed.ifMatch ? { ifMatch: parsed.ifMatch } : {}
          );
          return { updated: parsed.productUuid };
        }),
    },
    {
      name: "delete_product",
      description: "Delete a single product (DELETE products/{productUuid}).",
      method: "DELETE",
      path: "/organizations/{organizationUuid}/products/{productUuid}",
      operationId: "deleteProduct",
      inputSchema: orgAndProductSchema,
      handler: (input) =>
        run(orgAndProductSchema, input, async (parsed) => {
          await client.deleteProduct(parsed.organizationUuid, parsed.productUuid);
          return { deleted: parsed.productUuid };
        }),
    },
    {
      name: "get_product",
      description: "Retrieve a single product, optionally conditional on an ETag (GET products/{productUuid}).",
      method: "GET",
      path: "/organizations/{organizationUuid}/products/{productUuid}",
      operationId: "getProduct",
      inputSchema: getProductSchema,
      handler: (input) =>
        run(getProductSchema, input, async (parsed) =>
          client.getProduct(
            parsed.organizationUuid,
            parsed.productUuid,
            parsed.ifNoneMatch ? { ifNoneMatch: parsed.ifNoneMatch } : {}
          )
        ),
    },
    {
      name: "get_tax_rates",
      description: "Get all available tax rates (GET /v1/taxes).",
      method: "GET",
      path: "/v1/taxes",
      operationId: "getTaxRates",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getTaxRates()),
    },
    {
      name: "create_tax_rates",
      description: "Create new tax rates, at most 15 at a time (POST /v1/taxes).",
      method: "POST",
      path: "/v1/taxes",
      operationId: "createTaxRates",
      inputSchema: createTaxRatesSchema,
      handler: (input) =>
        run(createTaxRatesSchema, input, async (parsed) =>
          client.createTaxRates({ taxRates: parsed.taxRates })
        ),
    },
    {
      name: "get_product_count_for_all_taxes",
      description: "Get all tax rates with a count of products for each (GET /v1/taxes/count).",
      method: "GET",
      path: "/v1/taxes/count",
      operationId: "getProductCountForAllTaxes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getProductCountForAllTaxes()),
    },
    {
      name: "get_tax_settings",
      description: "Get the organization tax settings (GET /v1/taxes/settings).",
      method: "GET",
      path: "/v1/taxes/settings",
      operationId: "getTaxSettings",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getTaxSettings()),
    },
    {
      name: "set_taxation_mode",
      description: "Update the organization taxation mode (PUT /v1/taxes/settings).",
      method: "PUT",
      path: "/v1/taxes/settings",
      operationId: "setTaxationMode",
      inputSchema: setTaxationModeSchema,
      handler: (input) =>
        run(setTaxationModeSchema, input, async (parsed) =>
          client.setTaxationMode({ taxationMode: parsed.taxationMode })
        ),
    },
    {
      name: "delete_tax_rate",
      description: "Delete a single tax rate (DELETE /v1/taxes/{taxRateUuid}).",
      method: "DELETE",
      path: "/v1/taxes/{taxRateUuid}",
      operationId: "deleteTaxRate",
      inputSchema: taxRateIdSchema,
      handler: (input) =>
        run(taxRateIdSchema, input, async (parsed) => {
          await client.deleteTaxRate(parsed.taxRateUuid);
          return { deleted: parsed.taxRateUuid };
        }),
    },
    {
      name: "get_tax_rate",
      description: "Get a single tax rate (GET /v1/taxes/{taxRateUuid}).",
      method: "GET",
      path: "/v1/taxes/{taxRateUuid}",
      operationId: "getTaxRate",
      inputSchema: taxRateIdSchema,
      handler: (input) =>
        run(taxRateIdSchema, input, async (parsed) => client.getTaxRate(parsed.taxRateUuid)),
    },
    {
      name: "update_tax_rate",
      description: "Update a single tax rate (PUT /v1/taxes/{taxRateUuid}).",
      method: "PUT",
      path: "/v1/taxes/{taxRateUuid}",
      operationId: "updateTaxRate",
      inputSchema: updateTaxRateSchema,
      handler: (input) =>
        run(updateTaxRateSchema, input, async (parsed) =>
          client.updateTaxRate(parsed.taxRateUuid, parsed.taxRate)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProductLibraryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProductLibraryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProductLibraryClient());

export type { ClientOptions };
