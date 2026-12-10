import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Offer,
  type OfferListResponse,
  type OperationListResult,
  type PrivateStoreList,
  type PrivateStoreProperties,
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

/** Semantic MCP server exposing every operation of the Azure Marketplace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-marketplace-marketplace-2020-01-01-swagger";
const SERVER_VERSION = "2020-01-01";

const privateStoreId = z.string().min(1).describe("The store ID - must use the tenant ID");
const offerId = z.string().min(1).describe("The offer ID to update or delete");
const privateStoreProperties = z
  .object({
    availability: z.enum(["enabled", "disabled"]).optional().describe("Indicates private store availability"),
    name: z.string().optional().describe("Private Store name"),
  })
  .strict();
const plan = z
  .object({
    displayName: z.string().optional(),
    planId: z.string().optional(),
  })
  .strict();
const offer = z
  .object({
    description: z.string().optional(),
    displayName: z.string().optional(),
    eTag: z.string().optional().describe("Identifier for purposes of race condition"),
    id: z.string().optional(),
    longSummary: z.string().optional(),
    plans: z.array(plan).optional(),
    publisherDisplayName: z.string().optional(),
    summary: z.string().optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();
const privateStoreKeySchema = z.object({ privateStoreId }).strict();
const privateStoreUpdateSchema = z.object({ privateStoreId, body: privateStoreProperties }).strict();
const privateStoreOffersSchema = z.object({ privateStoreId }).strict();
const privateStoreOfferKeySchema = z.object({ privateStoreId, offerId }).strict();
const privateStoreOfferUpdateSchema = z.object({ privateStoreId, offerId, body: offer }).strict();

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
      name: "operations_list",
      description: "List all available Microsoft.Marketplace REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Marketplace/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "private_store_list",
      description: "List the available private stores of the tenant.",
      method: "GET",
      path: "/providers/Microsoft.Marketplace/privateStores",
      operationId: "PrivateStore_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<PrivateStoreList> => client.listPrivateStores()),
    },
    {
      name: "private_store_delete",
      description: "Delete a private store; anything not saved is lost.",
      method: "DELETE",
      path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}",
      operationId: "PrivateStore_Delete",
      inputSchema: privateStoreKeySchema,
      handler: (input) =>
        run(privateStoreKeySchema, input, async (parsed): Promise<void> => {
          await client.deletePrivateStore(parsed.privateStoreId);
        }),
    },
    {
      name: "private_store_get",
      description: "Get information about a private store.",
      method: "GET",
      path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}",
      operationId: "PrivateStore_Get",
      inputSchema: privateStoreKeySchema,
      handler: (input) =>
        run(
          privateStoreKeySchema,
          input,
          async (parsed): Promise<PrivateStoreProperties> => client.getPrivateStore(parsed.privateStoreId)
        ),
    },
    {
      name: "private_store_create_or_update",
      description: "Change the properties (availability, name) of a private store.",
      method: "PUT",
      path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}",
      operationId: "PrivateStore_CreateOrUpdate",
      inputSchema: privateStoreUpdateSchema,
      handler: (input) =>
        run(
          privateStoreUpdateSchema,
          input,
          async (parsed): Promise<PrivateStoreProperties> =>
            client.createOrUpdatePrivateStore(parsed.privateStoreId, parsed.body)
        ),
    },
    {
      name: "private_store_offers_list",
      description: "List all private offers of a given private store.",
      method: "GET",
      path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers",
      operationId: "PrivateStoreOffers_List",
      inputSchema: privateStoreOffersSchema,
      handler: (input) =>
        run(
          privateStoreOffersSchema,
          input,
          async (parsed): Promise<OfferListResponse> => client.listPrivateStoreOffers(parsed.privateStoreId)
        ),
    },
    {
      name: "private_store_offer_delete",
      description: "Delete an offer from a private store.",
      method: "DELETE",
      path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}",
      operationId: "PrivateStoreOffer_Delete",
      inputSchema: privateStoreOfferKeySchema,
      handler: (input) =>
        run(privateStoreOfferKeySchema, input, async (parsed): Promise<void> => {
          await client.deletePrivateStoreOffer(parsed.privateStoreId, parsed.offerId);
        }),
    },
    {
      name: "private_store_offer_get",
      description: "Get information about a specific offer of a private store.",
      method: "GET",
      path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}",
      operationId: "PrivateStoreOffer_Get",
      inputSchema: privateStoreOfferKeySchema,
      handler: (input) =>
        run(
          privateStoreOfferKeySchema,
          input,
          async (parsed): Promise<Offer> => client.getPrivateStoreOffer(parsed.privateStoreId, parsed.offerId)
        ),
    },
    {
      name: "private_store_offer_create_or_update",
      description: "Update or add an offer to the default collection of a private store.",
      method: "PUT",
      path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}",
      operationId: "PrivateStoreOffer_CreateOrUpdate",
      inputSchema: privateStoreOfferUpdateSchema,
      handler: (input) =>
        run(
          privateStoreOfferUpdateSchema,
          input,
          async (parsed): Promise<Offer> =>
            client.createOrUpdatePrivateStoreOffer(parsed.privateStoreId, parsed.offerId, parsed.body)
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
