import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Attributes,
  type ClientOptions,
  type EmptyMessage,
  type ListProductCertificationsResponse,
  type ListProductsResponse,
  type Product,
  type ProductCertification,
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

/** Semantic MCP server exposing every operation of the Manufacturer Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-manufacturers-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().min(1).max(40).optional().describe("Quota bucket identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
};

const destinationStatusSchema = z
  .object({
    destination: z.string().optional().describe("Name of the destination"),
    status: z
      .enum(["UNKNOWN", "ACTIVE", "PENDING", "DISAPPROVED"])
      .optional()
      .describe("Status of the destination"),
  })
  .strict();

const issueSchema = z
  .object({
    attribute: z.string().optional().describe("Attribute that triggered the issue"),
    description: z.string().optional().describe("How to resolve the issue"),
    destination: z.string().optional().describe("Destination this issue applies to"),
    resolution: z
      .enum(["RESOLUTION_UNSPECIFIED", "USER_ACTION", "PENDING_PROCESSING"])
      .optional()
      .describe("What needs to happen to resolve the issue"),
    severity: z
      .enum(["SEVERITY_UNSPECIFIED", "ERROR", "WARNING", "INFO"])
      .optional()
      .describe("Severity of the issue"),
    timestamp: z.string().optional().describe("When the issue appeared"),
    title: z.string().optional().describe("Short title of the issue"),
    type: z.string().optional().describe("Server-generated issue type"),
  })
  .strict();

const imageSchema = z
  .object({
    imageUrl: z.string().optional().describe("URL of the image"),
    status: z.string().optional().describe("Processing status of the image"),
    type: z.string().optional().describe("Crawled or uploaded image type"),
  })
  .strict();

const floatUnitSchema = z
  .object({
    amount: z.number().optional().describe("Numeric amount"),
    unit: z.string().optional().describe("Unit of the amount"),
  })
  .strict();

const certificationSchema = z
  .object({
    authority: z.string().optional().describe("Name of the certification body"),
    code: z.string().optional().describe("Unique certification code"),
    link: z.string().optional().describe("URL link to the certification"),
    logo: z.string().optional().describe("URL link to the certification logo"),
    name: z.string().optional().describe("Name of the certification"),
    validUntil: z.string().optional().describe("Expiration date (UTC)"),
    value: z.string().optional().describe("Custom value of the certification"),
  })
  .strict();

const productCertificationSchema = z
  .object({
    brand: z.string().optional().describe("Brand name of the certified product"),
    certification: z.array(certificationSchema).optional().describe("Certifications to link"),
    countryCode: z.array(z.string()).optional().describe("2-letter ISO 3166-1 country codes"),
    destinationStatuses: z
      .array(destinationStatusSchema)
      .optional()
      .describe("Output only destination statuses"),
    issues: z.array(issueSchema).optional().describe("Output only server-generated issues"),
    mpn: z.array(z.string()).optional().describe("Manufacturer part numbers"),
    name: z
      .string()
      .optional()
      .describe("Format: accounts/{account}/languages/{language_code}/productCertifications/{id}"),
    productCode: z.array(z.string()).optional().describe("GTINs of the product"),
    productType: z.array(z.string()).optional().describe("Own product categorization system"),
    title: z.string().optional().describe("Title identifying the certified product"),
  })
  .strict();

const attributesSchema = z
  .object({
    ageGroup: z.string().optional().describe("Target age group"),
    brand: z.string().optional().describe("Brand name"),
    color: z.string().optional().describe("Color of the product"),
    description: z.string().optional().describe("Description of the product"),
    disclosureDate: z.string().optional().describe("Disclosure date"),
    excludedDestination: z.array(z.string()).optional().describe("Excluded destinations"),
    flavor: z.string().optional().describe("Flavor of the product"),
    format: z.string().optional().describe("Format of the product"),
    gender: z.string().optional().describe("Target gender"),
    gtin: z.array(z.string()).optional().describe("Global Trade Item Numbers"),
    imageLink: imageSchema.optional().describe("Main product image"),
    includedDestination: z.array(z.string()).optional().describe("Included destinations"),
    itemGroupId: z.string().optional().describe("Item group id"),
    material: z.string().optional().describe("Material of the product"),
    mpn: z.string().optional().describe("Manufacturer part number"),
    pattern: z.string().optional().describe("Pattern of the product"),
    productDetail: z
      .array(
        z
          .object({
            attributeName: z.string().optional(),
            attributeValue: z.string().optional(),
            sectionName: z.string().optional(),
          })
          .strict()
      )
      .optional()
      .describe("Product detail entries"),
    productHighlight: z.array(z.string()).optional().describe("Product highlights"),
    productLine: z.string().optional().describe("Product line"),
    productName: z.string().optional().describe("Canonical product name"),
    productPageUrl: z.string().optional().describe("Detail page URL"),
    productType: z.array(z.string()).optional().describe("Product types or categories"),
    releaseDate: z.string().optional().describe("Release date"),
    richProductContent: z.array(z.string()).optional().describe("Rich product content"),
    scent: z.string().optional().describe("Scent of the product"),
    size: z.string().optional().describe("Size of the product"),
    sizeSystem: z.string().optional().describe("Size system"),
    sizeType: z.array(z.string()).optional().describe("Size types"),
    targetClientId: z.string().optional().describe("Target client id for data partners"),
    theme: z.string().optional().describe("Theme of the product"),
    title: z.string().optional().describe("Title of the product"),
    videoLink: z.array(z.string()).optional().describe("Product videos"),
    virtualModelLink: z.string().optional().describe("Virtual model asset link"),
    suggestedRetailPrice: z
      .object({ amount: z.string().optional(), currency: z.string().optional() })
      .strict()
      .optional()
      .describe("Suggested retail price"),
    nutrition: z
      .object({
        energy: floatUnitSchema.optional(),
        servingSizeDescription: z.string().optional(),
        servingsPerContainer: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Nutrition attributes"),
  })
  .strict();

const nameSchema = z
  .object({
    ...commonShape,
    name: z
      .string()
      .min(1)
      .describe(
        "Required. Format: accounts/{account}/languages/{language_code}/productCertifications/{id}"
      ),
  })
  .strict();

const patchSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("Required. Unique product certification name identifier"),
    updateMask: z
      .string()
      .optional()
      .describe("Optional. Fields to update; only full update is supported, so ignore or use \"*\""),
    body: productCertificationSchema.optional().describe("The product certification to write"),
  })
  .strict();

const listCertificationsSchema = z
  .object({
    ...commonShape,
    parent: z
      .string()
      .min(1)
      .describe("Required. Format: accounts/{account}/languages/{language_code}"),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Optional. Maximum number of certifications to return"),
    pageToken: z.string().min(1).optional().describe("Optional. Token for the next page"),
  })
  .strict();

const includeSchema = z
  .array(z.enum(["UNKNOWN", "ATTRIBUTES", "ISSUES", "DESTINATION_STATUSES"]))
  .optional()
  .describe("Sections to include in the response");

const listProductsSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("Parent ID in the format accounts/{account_id}"),
    include: includeSchema,
    pageSize: z.number().int().min(1).optional().describe("Maximum number of products to return"),
    pageToken: z.string().min(1).optional().describe("Token returned by the previous request"),
  })
  .strict();

const productNameSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("Parent ID in the format accounts/{account_id}"),
    name: z
      .string()
      .min(1)
      .describe("Name in the format {target_country}:{content_language}:{product_id}"),
  })
  .strict();

const getProductSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("Parent ID in the format accounts/{account_id}"),
    name: z
      .string()
      .min(1)
      .describe("Name in the format {target_country}:{content_language}:{product_id}"),
    include: includeSchema,
  })
  .strict();

const updateProductSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("Parent ID in the format accounts/{account_id}"),
    name: z
      .string()
      .min(1)
      .describe("Name in the format {target_country}:{content_language}:{product_id}"),
    body: attributesSchema.optional().describe("The attributes to write"),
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
      name: "delete_product_certification",
      description:
        "Deletes a product certification by its name. Only certification bodies may call this (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "manufacturers.accounts.languages.productCertifications.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed): Promise<EmptyMessage> =>
          client.deleteProductCertification(parsed)
        ),
    },
    {
      name: "get_product_certification",
      description:
        "Gets a product certification by its name. Only certification bodies may call this (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "manufacturers.accounts.languages.productCertifications.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed): Promise<ProductCertification> =>
          client.getProductCertification(parsed)
        ),
    },
    {
      name: "patch_product_certification",
      description:
        "Updates (or creates when allow_missing is set) a product certification linking certifications with products (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "manufacturers.accounts.languages.productCertifications.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, (parsed): Promise<ProductCertification> =>
          client.patchProductCertification(parsed)
        ),
    },
    {
      name: "list_product_certifications",
      description:
        "Lists product certifications from a specified certification body (GET /v1/{parent}/productCertifications).",
      method: "GET",
      path: "/v1/{parent}/productCertifications",
      operationId: "manufacturers.accounts.languages.productCertifications.list",
      inputSchema: listCertificationsSchema,
      handler: (input) =>
        run(listCertificationsSchema, input, (parsed): Promise<ListProductCertificationsResponse> =>
          client.listProductCertifications(parsed)
        ),
    },
    {
      name: "list_products",
      description: "Lists all the products in a Manufacturer Center account (GET /v1/{parent}/products).",
      method: "GET",
      path: "/v1/{parent}/products",
      operationId: "manufacturers.accounts.products.list",
      inputSchema: listProductsSchema,
      handler: (input) =>
        run(listProductsSchema, input, (parsed): Promise<ListProductsResponse> =>
          client.listProducts(parsed)
        ),
    },
    {
      name: "delete_product",
      description:
        "Deletes the product from a Manufacturer Center account (DELETE /v1/{parent}/products/{name}).",
      method: "DELETE",
      path: "/v1/{parent}/products/{name}",
      operationId: "manufacturers.accounts.products.delete",
      inputSchema: productNameSchema,
      handler: (input) =>
        run(productNameSchema, input, (parsed): Promise<EmptyMessage> => client.deleteProduct(parsed)),
    },
    {
      name: "get_product",
      description:
        "Gets the product from a Manufacturer Center account, including product issues (GET /v1/{parent}/products/{name}).",
      method: "GET",
      path: "/v1/{parent}/products/{name}",
      operationId: "manufacturers.accounts.products.get",
      inputSchema: getProductSchema,
      handler: (input) =>
        run(getProductSchema, input, (parsed): Promise<Product> => client.getProduct(parsed)),
    },
    {
      name: "update_product",
      description:
        "Inserts or updates the attributes of the product in a Manufacturer Center account (PUT /v1/{parent}/products/{name}).",
      method: "PUT",
      path: "/v1/{parent}/products/{name}",
      operationId: "manufacturers.accounts.products.update",
      inputSchema: updateProductSchema,
      handler: (input) =>
        run(updateProductSchema, input, (parsed): Promise<EmptyMessage> =>
          client.updateProduct(parsed)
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

export type { Attributes, ClientOptions };
