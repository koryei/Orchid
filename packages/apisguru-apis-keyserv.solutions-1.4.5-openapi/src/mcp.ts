import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CountOf,
  type CurrentKey,
  type Expiry,
  type KeyView,
  type ProductView,
  type SubscriptionView,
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

/** Semantic MCP server exposing every operation of the KeyServ API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-keyserv.solutions-1.4.5-openapi";
const SERVER_VERSION = "0.0.1";

const serialSchema = z.string().min(1).describe("Key or product serial (GUID)");
const apiKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("X-Api-Key header value overriding the client key");
const pageSchema = z
  .number()
  .int()
  .nullable()
  .optional()
  .describe("Zero-based result page for paged listings");

const customSchema = z.unknown().nullable().optional().describe("Opaque custom payload");

const apiCredentialsSchema = z
  .object({
    key: z.string().min(1).optional().describe("API key (GUID)"),
    serial: z.string().min(1).nullable().optional().describe("Key serial (GUID)"),
  })
  .strict();

const apiKeyBodySchema = z
  .object({
    key: z.string().min(1).optional().describe("API key (GUID)"),
  })
  .strict();

const findCredentialsSchema = z
  .object({
    key: z.string().min(1).optional().describe("API key (GUID)"),
    serial: z.string().min(1).optional().describe("Key serial (GUID)"),
  })
  .strict();

const productCreateModifySchema = z
  .object({
    custom: customSchema,
    key: z.string().min(1).optional().describe("API key (GUID)"),
    name: z.string().nullable().optional().describe("Product name"),
    serial: z.string().min(1).nullable().optional().describe("Product serial (GUID)"),
  })
  .strict();

const subscriptionCreateModifySchema = z
  .object({
    action: z.string().min(1).describe("Action identifier, e.g. an HTTP callback verb"),
    callbackOnModify: z.boolean().nullable().optional().describe("Notify on modification"),
    callbackUrl: z.string().max(800).nullable().optional().describe("Callback URL"),
    custom: customSchema,
    frequency: z.string().min(1).describe("Polling frequency, e.g. 1h"),
    key: z.string().min(1).optional().describe("API key (GUID)"),
    name: z.string().max(80).nullable().optional().describe("Subscription name"),
    serial: z.string().min(1).optional().describe("Subscription serial (GUID)"),
    startFrom: z.string().nullable().optional().describe("Start from timestamp"),
  })
  .strict();

const serialOnlySchema = z.object({ serial: serialSchema }).strict();
const serialWithKeySchema = z.object({ serial: serialSchema, apiKey: apiKeySchema }).strict();
const serialWithKeepSchema = z
  .object({
    serial: serialSchema,
    keep: z.boolean().describe("Keep existing keys when deleting the subscription"),
    apiKey: apiKeySchema,
  })
  .strict();
const productBodySchema = z.object({ productJson: productCreateModifySchema.nullable() }).strict();
const apiKeyBodyInputSchema = z.object({ apiCreds: apiKeyBodySchema.nullable() }).strict();
const apiCredentialsBodySchema = z.object({ apiCreds: apiCredentialsSchema.nullable() }).strict();
const findCredentialsBodySchema = z.object({ apiCreds: findCredentialsSchema.nullable() }).strict();
const subscriptionBodySchema = z
  .object({ subscriptionJson: subscriptionCreateModifySchema.nullable() })
  .strict();
const productsFindSchema = z
  .object({ apiCreds: findCredentialsSchema.nullable(), page: pageSchema })
  .strict();
const productsListSchema = z.object({ apiCreds: apiKeyBodySchema.nullable(), page: pageSchema }).strict();
const subscriptionsListSchema = z
  .object({ apiCreds: findCredentialsSchema.nullable(), page: pageSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data) ?? "null";
  return { content: [{ type: "text", text }] };
}

function binaryResult(data: ArrayBuffer): McpToolResult {
  const bytes = new Uint8Array(data);
  const text = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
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
      name: "keys_api_current",
      description:
        "Check whether the given key serial is the current key from GET /v1/KeysApi/Current/{serial}.",
      method: "GET",
      path: "/v1/KeysApi/Current/{serial}",
      operationId: "KeysApi_Current",
      inputSchema: serialOnlySchema,
      handler: (input) =>
        run(serialOnlySchema, input, async (parsed): Promise<CurrentKey | null> =>
          client.keysApiCurrent(parsed.serial)
        ),
    },
    {
      name: "keys_api_custom",
      description:
        "Download the custom binary payload for a key serial from GET /v1/KeysApi/Custom/{serial} (hex encoded).",
      method: "GET",
      path: "/v1/KeysApi/Custom/{serial}",
      operationId: "KeysApi_Custom",
      inputSchema: serialOnlySchema,
      handler: async (input) => {
        const parsed = serialOnlySchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          return binaryResult(await client.keysApiCustom(parsed.data.serial));
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "keys_api_expiry",
      description: "Read the expiry timestamp of a key serial from GET /v1/KeysApi/Expiry/{serial}.",
      method: "GET",
      path: "/v1/KeysApi/Expiry/{serial}",
      operationId: "KeysApi_Expiry",
      inputSchema: serialOnlySchema,
      handler: (input) =>
        run(serialOnlySchema, input, async (parsed): Promise<Expiry | null> =>
          client.keysApiExpiry(parsed.serial)
        ),
    },
    {
      name: "keys_api_find",
      description: "Look up full key details by serial from GET /v1/KeysApi/Find/{serial}.",
      method: "GET",
      path: "/v1/KeysApi/Find/{serial}",
      operationId: "KeysApi_Find",
      inputSchema: serialOnlySchema,
      handler: (input) =>
        run(serialOnlySchema, input, async (parsed): Promise<KeyView | null> =>
          client.keysApiFind(parsed.serial)
        ),
    },
    {
      name: "products_api_patch_product",
      description: "Create or update a product with PATCH /v1/ProductsApi (204 on success).",
      method: "PATCH",
      path: "/v1/ProductsApi",
      operationId: "ProductsApi_PatchProduct",
      inputSchema: productBodySchema,
      handler: (input) =>
        run(productBodySchema, input, async (parsed): Promise<null> => {
          await client.productsApiPatchProduct(parsed.productJson);
          return null;
        }),
    },
    {
      name: "products_api_patch_product_post",
      description: "Create or update a product with POST /v1/ProductsApi (204 on success).",
      method: "POST",
      path: "/v1/ProductsApi",
      operationId: "ProductsApi_PatchProduct2",
      inputSchema: productBodySchema,
      handler: (input) =>
        run(productBodySchema, input, async (parsed): Promise<null> => {
          await client.productsApiPatchProduct2(parsed.productJson);
          return null;
        }),
    },
    {
      name: "products_api_count",
      description: "Count products visible to the supplied API credentials via POST /v1/ProductsApi/Count.",
      method: "POST",
      path: "/v1/ProductsApi/Count",
      operationId: "ProductsApi_Count",
      inputSchema: apiKeyBodyInputSchema,
      handler: (input) =>
        run(apiKeyBodyInputSchema, input, async (parsed): Promise<CountOf | null> =>
          client.productsApiCount(parsed.apiCreds)
        ),
    },
    {
      name: "products_api_find",
      description: "Find a single product by serial or key via POST /v1/ProductsApi/Find.",
      method: "POST",
      path: "/v1/ProductsApi/Find",
      operationId: "ProductsApi_Find",
      inputSchema: productsFindSchema,
      handler: (input) =>
        run(productsFindSchema, input, async (parsed): Promise<ProductView | null> =>
          client.productsApiFind(parsed.apiCreds, { page: parsed.page })
        ),
    },
    {
      name: "products_api_list",
      description: "List products page by page via POST /v1/ProductsApi/List.",
      method: "POST",
      path: "/v1/ProductsApi/List",
      operationId: "ProductsApi_List",
      inputSchema: productsListSchema,
      handler: (input) =>
        run(productsListSchema, input, async (parsed): Promise<ProductView[] | null> =>
          client.productsApiList(parsed.apiCreds, { page: parsed.page })
        ),
    },
    {
      name: "products_api_save",
      description: "Persist a product and return the stored view via POST /v1/ProductsApi/Save.",
      method: "POST",
      path: "/v1/ProductsApi/Save",
      operationId: "ProductsApi_Save",
      inputSchema: productBodySchema,
      handler: (input) =>
        run(productBodySchema, input, async (parsed): Promise<ProductView | null> =>
          client.productsApiSave(parsed.productJson)
        ),
    },
    {
      name: "products_api_delete_product",
      description: "Delete a product by serial with DELETE /v1/ProductsApi/{serial} (requires X-Api-Key).",
      method: "DELETE",
      path: "/v1/ProductsApi/{serial}",
      operationId: "ProductsApi_DeleteProduct",
      inputSchema: serialWithKeySchema,
      handler: (input) =>
        run(serialWithKeySchema, input, async (parsed): Promise<null> => {
          await client.productsApiDeleteProduct(parsed.serial, { apiKey: parsed.apiKey });
          return null;
        }),
    },
    {
      name: "products_api_delete_product_post",
      description: "Delete a product by serial with POST /v1/ProductsApi/{serial} (requires X-Api-Key).",
      method: "POST",
      path: "/v1/ProductsApi/{serial}",
      operationId: "ProductsApi_DeleteProduct2",
      inputSchema: serialWithKeySchema,
      handler: (input) =>
        run(serialWithKeySchema, input, async (parsed): Promise<null> => {
          await client.productsApiDeleteProduct2(parsed.serial, { apiKey: parsed.apiKey });
          return null;
        }),
    },
    {
      name: "subscriptions_api_put_subscription_post",
      description: "Create or replace a subscription with POST /v1/SubscriptionsApi (204 on success).",
      method: "POST",
      path: "/v1/SubscriptionsApi",
      operationId: "SubscriptionsApi_PutSubscription2",
      inputSchema: subscriptionBodySchema,
      handler: (input) =>
        run(subscriptionBodySchema, input, async (parsed): Promise<null> => {
          await client.subscriptionsApiPutSubscription2(parsed.subscriptionJson);
          return null;
        }),
    },
    {
      name: "subscriptions_api_put_subscription",
      description: "Create or replace a subscription with PUT /v1/SubscriptionsApi (204 on success).",
      method: "PUT",
      path: "/v1/SubscriptionsApi",
      operationId: "SubscriptionsApi_PutSubscription",
      inputSchema: subscriptionBodySchema,
      handler: (input) =>
        run(subscriptionBodySchema, input, async (parsed): Promise<null> => {
          await client.subscriptionsApiPutSubscription(parsed.subscriptionJson);
          return null;
        }),
    },
    {
      name: "subscriptions_api_count",
      description:
        "Count subscriptions visible to the supplied API credentials via POST /v1/SubscriptionsApi/Count.",
      method: "POST",
      path: "/v1/SubscriptionsApi/Count",
      operationId: "SubscriptionsApi_Count",
      inputSchema: apiCredentialsBodySchema,
      handler: (input) =>
        run(apiCredentialsBodySchema, input, async (parsed): Promise<CountOf | null> =>
          client.subscriptionsApiCount(parsed.apiCreds)
        ),
    },
    {
      name: "subscriptions_api_disable",
      description: "Disable a subscription with PATCH /v1/SubscriptionsApi/Disable (204 on success).",
      method: "PATCH",
      path: "/v1/SubscriptionsApi/Disable",
      operationId: "SubscriptionsApi_Disable",
      inputSchema: findCredentialsBodySchema,
      handler: (input) =>
        run(findCredentialsBodySchema, input, async (parsed): Promise<null> => {
          await client.subscriptionsApiDisable(parsed.apiCreds);
          return null;
        }),
    },
    {
      name: "subscriptions_api_disable_post",
      description: "Disable a subscription with POST /v1/SubscriptionsApi/Disable (204 on success).",
      method: "POST",
      path: "/v1/SubscriptionsApi/Disable",
      operationId: "SubscriptionsApi_Disable2",
      inputSchema: findCredentialsBodySchema,
      handler: (input) =>
        run(findCredentialsBodySchema, input, async (parsed): Promise<null> => {
          await client.subscriptionsApiDisable2(parsed.apiCreds);
          return null;
        }),
    },
    {
      name: "subscriptions_api_enable",
      description: "Enable a subscription with PATCH /v1/SubscriptionsApi/Enable (204 on success).",
      method: "PATCH",
      path: "/v1/SubscriptionsApi/Enable",
      operationId: "SubscriptionsApi_Enable",
      inputSchema: findCredentialsBodySchema,
      handler: (input) =>
        run(findCredentialsBodySchema, input, async (parsed): Promise<null> => {
          await client.subscriptionsApiEnable(parsed.apiCreds);
          return null;
        }),
    },
    {
      name: "subscriptions_api_enable_post",
      description: "Enable a subscription with POST /v1/SubscriptionsApi/Enable (204 on success).",
      method: "POST",
      path: "/v1/SubscriptionsApi/Enable",
      operationId: "SubscriptionsApi_Enable2",
      inputSchema: findCredentialsBodySchema,
      handler: (input) =>
        run(findCredentialsBodySchema, input, async (parsed): Promise<null> => {
          await client.subscriptionsApiEnable2(parsed.apiCreds);
          return null;
        }),
    },
    {
      name: "subscriptions_api_find",
      description: "Find a single subscription by serial or key via POST /v1/SubscriptionsApi/Find.",
      method: "POST",
      path: "/v1/SubscriptionsApi/Find",
      operationId: "SubscriptionsApi_Find",
      inputSchema: findCredentialsBodySchema,
      handler: (input) =>
        run(findCredentialsBodySchema, input, async (parsed): Promise<SubscriptionView | null> =>
          client.subscriptionsApiFind(parsed.apiCreds)
        ),
    },
    {
      name: "subscriptions_api_list",
      description: "List subscriptions page by page via POST /v1/SubscriptionsApi/List.",
      method: "POST",
      path: "/v1/SubscriptionsApi/List",
      operationId: "SubscriptionsApi_List",
      inputSchema: subscriptionsListSchema,
      handler: (input) =>
        run(subscriptionsListSchema, input, async (parsed): Promise<SubscriptionView[] | null> =>
          client.subscriptionsApiList(parsed.apiCreds, { page: parsed.page })
        ),
    },
    {
      name: "subscriptions_api_save",
      description: "Persist a subscription and return the resulting key view via POST /v1/SubscriptionsApi/Save.",
      method: "POST",
      path: "/v1/SubscriptionsApi/Save",
      operationId: "SubscriptionsApi_Save",
      inputSchema: subscriptionBodySchema,
      handler: (input) =>
        run(subscriptionBodySchema, input, async (parsed): Promise<KeyView | null> =>
          client.subscriptionsApiSave(parsed.subscriptionJson)
        ),
    },
    {
      name: "subscriptions_api_delete_subscription",
      description:
        "Delete a subscription by serial with DELETE /v1/SubscriptionsApi/{serial} (requires X-Api-Key and keep).",
      method: "DELETE",
      path: "/v1/SubscriptionsApi/{serial}",
      operationId: "SubscriptionsApi_DeleteSubscription",
      inputSchema: serialWithKeepSchema,
      handler: (input) =>
        run(serialWithKeepSchema, input, async (parsed): Promise<null> => {
          await client.subscriptionsApiDeleteSubscription(parsed.serial, parsed.keep, {
            apiKey: parsed.apiKey,
          });
          return null;
        }),
    },
    {
      name: "subscriptions_api_delete_subscription_post",
      description:
        "Delete a subscription by serial with POST /v1/SubscriptionsApi/{serial} (requires X-Api-Key and keep).",
      method: "POST",
      path: "/v1/SubscriptionsApi/{serial}",
      operationId: "SubscriptionsApi_DeleteSubscription2",
      inputSchema: serialWithKeepSchema,
      handler: (input) =>
        run(serialWithKeepSchema, input, async (parsed): Promise<null> => {
          await client.subscriptionsApiDeleteSubscription2(parsed.serial, parsed.keep, {
            apiKey: parsed.apiKey,
          });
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
