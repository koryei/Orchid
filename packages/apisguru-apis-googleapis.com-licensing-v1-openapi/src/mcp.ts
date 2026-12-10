import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Empty,
  type LicenseAssignment,
  type LicenseAssignmentInsert,
  type LicenseAssignmentList,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the license manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-licensing-v1-openapi";
const SERVER_VERSION = "v1";

const COMMON_QUERY_SHAPE = {
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key for the calling project"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return an indented response"),
  quotaUser: z
    .string()
    .min(1)
    .max(40)
    .optional()
    .describe("Opaque quota identifier, at most 40 characters"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format, sent as $.xgafv"),
};

const productIdSchema = z
  .string()
  .min(1)
  .describe("A product's unique identifier, such as Google-Apps");
const skuIdSchema = z
  .string()
  .min(1)
  .describe("A product SKU's unique identifier, such as Google-Drive-storage-50-GB");
const userIdSchema = z
  .string()
  .min(1)
  .describe("The user's current primary email address");

const licenseAssignmentSchema = z
  .object({
    etags: z.string().optional().describe("ETag of the resource"),
    kind: z.string().optional().describe("Identifies the resource as a LicenseAssignment"),
    productId: z.string().optional().describe("Product unique identifier"),
    productName: z.string().optional().describe("Display name of the product"),
    selfLink: z.string().optional().describe("Link to this page"),
    skuId: z.string().optional().describe("Product SKU unique identifier"),
    skuName: z.string().optional().describe("Display name of the product SKU"),
    userId: z.string().optional().describe("The user's current primary email address"),
  })
  .strict();

const licenseAssignmentInsertSchema = z
  .object({
    userId: z.string().min(1).describe("Email id of the user"),
  })
  .strict();

const insertSchema = z
  .object({
    productId: productIdSchema,
    skuId: skuIdSchema,
    body: licenseAssignmentInsertSchema,
    query: z
      .object(COMMON_QUERY_SHAPE)
      .strict()
      .optional()
      .describe("Google common query parameters"),
  })
  .strict();

const getSchema = z
  .object({
    productId: productIdSchema,
    skuId: skuIdSchema,
    userId: userIdSchema,
    query: z
      .object(COMMON_QUERY_SHAPE)
      .strict()
      .optional()
      .describe("Google common query parameters"),
  })
  .strict();

const mutateSchema = z
  .object({
    productId: productIdSchema,
    skuId: skuIdSchema,
    userId: userIdSchema,
    body: licenseAssignmentSchema,
    query: z
      .object(COMMON_QUERY_SHAPE)
      .strict()
      .optional()
      .describe("Google common query parameters"),
  })
  .strict();

const listShape = {
  productId: productIdSchema,
  customerId: z
    .string()
    .min(1)
    .describe("The customer's unique ID as defined in the Admin console, such as C00000000"),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("Positive page size between 1 and 1000"),
  pageToken: z.string().min(1).optional().describe("Token to fetch the next page of data"),
  query: z
    .object(COMMON_QUERY_SHAPE)
    .strict()
    .optional()
    .describe("Google common query parameters"),
};

const listForProductSchema = z.object(listShape).strict();

const listForProductAndSkuSchema = z
  .object({
    ...listShape,
    skuId: skuIdSchema,
  })
  .strict();

type CommonQuery = z.infer<z.ZodObject<typeof COMMON_QUERY_SHAPE>>;

function toQuery(query: CommonQuery | undefined): Record<string, QueryValue> {
  if (query === undefined) {
    return {};
  }
  const { xgafv, ...rest } = query;
  const out: Record<string, QueryValue> = { ...rest };
  if (xgafv !== undefined) {
    out["$.xgafv"] = xgafv;
  }
  return out;
}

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "assign_license",
      description:
        "Assign a license to a user for a product SKU (POST /apps/licensing/v1/product/{productId}/sku/{skuId}/user).",
      method: "POST",
      path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user",
      operationId: "licensing.licenseAssignments.insert",
      inputSchema: insertSchema,
      handler: (input) =>
        run(insertSchema, input, async (parsed): Promise<LicenseAssignment> =>
          client.assignLicense(
            parsed.productId,
            parsed.skuId,
            parsed.body as LicenseAssignmentInsert,
            { query: toQuery(parsed.query) }
          )
        ),
    },
    {
      name: "revoke_license",
      description:
        "Revoke a user's license for a product SKU (DELETE /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}).",
      method: "DELETE",
      path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      operationId: "licensing.licenseAssignments.delete",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Empty> =>
          client.revokeLicense(parsed.productId, parsed.skuId, parsed.userId, {
            query: toQuery(parsed.query),
          })
        ),
    },
    {
      name: "get_license",
      description:
        "Get a specific user's license by product SKU (GET /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}).",
      method: "GET",
      path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      operationId: "licensing.licenseAssignments.get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LicenseAssignment> =>
          client.getLicense(parsed.productId, parsed.skuId, parsed.userId, {
            query: toQuery(parsed.query),
          })
        ),
    },
    {
      name: "patch_license",
      description:
        "Reassign a user's product SKU within the same product using patch semantics (PATCH /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}).",
      method: "PATCH",
      path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      operationId: "licensing.licenseAssignments.patch",
      inputSchema: mutateSchema,
      handler: (input) =>
        run(mutateSchema, input, async (parsed): Promise<LicenseAssignment> =>
          client.patchLicense(
            parsed.productId,
            parsed.skuId,
            parsed.userId,
            parsed.body as LicenseAssignment,
            { query: toQuery(parsed.query) }
          )
        ),
    },
    {
      name: "update_license",
      description:
        "Reassign a user's product SKU with a different SKU in the same product (PUT /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}).",
      method: "PUT",
      path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      operationId: "licensing.licenseAssignments.update",
      inputSchema: mutateSchema,
      handler: (input) =>
        run(mutateSchema, input, async (parsed): Promise<LicenseAssignment> =>
          client.updateLicense(
            parsed.productId,
            parsed.skuId,
            parsed.userId,
            parsed.body as LicenseAssignment,
            { query: toQuery(parsed.query) }
          )
        ),
    },
    {
      name: "list_users_for_product_sku",
      description:
        "List all users assigned licenses for a specific product SKU (GET /apps/licensing/v1/product/{productId}/sku/{skuId}/users).",
      method: "GET",
      path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/users",
      operationId: "licensing.licenseAssignments.listForProductAndSku",
      inputSchema: listForProductAndSkuSchema,
      handler: (input) =>
        run(listForProductAndSkuSchema, input, async (parsed): Promise<LicenseAssignmentList> =>
          client.listForProductAndSku(
            parsed.productId,
            parsed.skuId,
            {
              customerId: parsed.customerId,
              maxResults: parsed.maxResults,
              pageToken: parsed.pageToken,
            },
            { query: toQuery(parsed.query) }
          )
        ),
    },
    {
      name: "list_users_for_product",
      description:
        "List all users assigned licenses for a product (GET /apps/licensing/v1/product/{productId}/users).",
      method: "GET",
      path: "/apps/licensing/v1/product/{productId}/users",
      operationId: "licensing.licenseAssignments.listForProduct",
      inputSchema: listForProductSchema,
      handler: (input) =>
        run(listForProductSchema, input, async (parsed): Promise<LicenseAssignmentList> =>
          client.listForProduct(
            parsed.productId,
            {
              customerId: parsed.customerId,
              maxResults: parsed.maxResults,
              pageToken: parsed.pageToken,
            },
            { query: toQuery(parsed.query) }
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
