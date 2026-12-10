import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CardCreateRequest,
  type CardListResponse,
  type CardPatchRequest,
  type CardResponse,
  type ClientOptions,
  type IntegratorCardPayloadResponse,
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

/** Semantic MCP server exposing every operation of the HubSpot CRM cards API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hubapi.com-crm-v3-openapi";
const SERVER_VERSION = "0.0.1";

const appIdSchema = z.number().int().min(0).describe("The ID of the target app");

const displayOptionSchema = z
  .object({
    label: z.string().describe("The text displayed for this option"),
    name: z.string().describe("JSON-friendly unique name for the option"),
    type: z.enum(["DEFAULT", "SUCCESS", "WARNING", "DANGER", "INFO"]).describe("The type of status"),
  })
  .strict();

const displayPropertySchema = z
  .object({
    dataType: z
      .enum(["BOOLEAN", "CURRENCY", "DATE", "DATETIME", "EMAIL", "LINK", "NUMERIC", "STRING", "STATUS"])
      .describe("Type of data represented by this property"),
    label: z.string().describe("The label displayed to users"),
    name: z.string().describe("An internal identifier for this property"),
    options: z.array(displayOptionSchema).optional().describe("Available options, used for STATUS data types"),
  })
  .strict();

const displayBodySchema = z
  .object({
    properties: z.array(displayPropertySchema).describe("Card display properties rendered as label : value pairs"),
  })
  .strict();

const objectTypeSchema = z
  .object({
    name: z.enum(["contacts", "deals", "companies", "tickets"]).describe("A CRM object type where the card is displayed"),
    propertiesToSend: z.array(z.string()).describe("Properties sent to the card target URL on data fetch"),
  })
  .strict();

const actionsSchema = z
  .object({
    baseUrls: z.array(z.string()).describe("URL prefixes accepted for card action URLs"),
  })
  .strict();

const fetchBodySchema = z
  .object({
    objectTypes: z.array(objectTypeSchema).describe("CRM object types where this card should be displayed"),
    targetUrl: z.string().describe("Service endpoint that responds with card details"),
  })
  .strict();

const fetchBodyPatchSchema = z
  .object({
    objectTypes: z.array(objectTypeSchema).describe("CRM object types where this card should be displayed"),
    targetUrl: z.string().optional().describe("Service endpoint that responds with card details"),
  })
  .strict();

const createCardSchema = z
  .object({
    appId: appIdSchema,
    body: z
      .object({
        actions: actionsSchema,
        display: displayBodySchema,
        fetch: fetchBodySchema,
        title: z.string().describe("The top-level title for this card"),
      })
      .strict()
      .describe("The new card definition"),
  })
  .strict();

const updateCardSchema = z
  .object({
    appId: appIdSchema,
    cardId: z.string().min(1).describe("The ID of the card to update"),
    body: z
      .object({
        actions: actionsSchema.optional(),
        display: displayBodySchema.optional(),
        fetch: fetchBodyPatchSchema.optional(),
        title: z.string().optional().describe("The top-level title for this card"),
      })
      .strict()
      .describe("Card definition fields to be updated"),
  })
  .strict();

const listCardsSchema = z.object({ appId: appIdSchema }).strict();

const getCardSchema = z
  .object({
    appId: appIdSchema,
    cardId: z.string().min(1).describe("The ID of the target card"),
  })
  .strict();

const deleteCardSchema = z
  .object({
    appId: appIdSchema,
    cardId: z.string().min(1).describe("The ID of the card to delete"),
  })
  .strict();

const sampleResponseSchema = z.object({}).strict();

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
      name: "get_sample_response",
      description:
        "Returns an example card detail response payload that an app sends in reply to a data fetch request (GET /sample-response).",
      method: "GET",
      path: "/sample-response",
      operationId: "get-/crm/v3/extensions/cards/sample-response",
      inputSchema: sampleResponseSchema,
      handler: (input) =>
        run(sampleResponseSchema, input, async (): Promise<IntegratorCardPayloadResponse> =>
          client.getSampleResponse()
        ),
    },
    {
      name: "list_cards",
      description: "Returns a list of cards for a given app (GET /{appId}).",
      method: "GET",
      path: "/{appId}",
      operationId: "get-/crm/v3/extensions/cards/{appId}",
      inputSchema: listCardsSchema,
      handler: (input) =>
        run(listCardsSchema, input, async (parsed): Promise<CardListResponse> => client.listCards(parsed.appId)),
    },
    {
      name: "create_card",
      description: "Defines a new card that becomes active on an account when the app is installed (POST /{appId}).",
      method: "POST",
      path: "/{appId}",
      operationId: "post-/crm/v3/extensions/cards/{appId}",
      inputSchema: createCardSchema,
      handler: (input) =>
        run(createCardSchema, input, async (parsed): Promise<CardResponse> =>
          client.createCard(parsed.appId, parsed.body as CardCreateRequest)
        ),
    },
    {
      name: "get_card",
      description: "Returns the definition for a card with the given ID (GET /{appId}/{cardId}).",
      method: "GET",
      path: "/{appId}/{cardId}",
      operationId: "get-/crm/v3/extensions/cards/{appId}/{cardId}",
      inputSchema: getCardSchema,
      handler: (input) =>
        run(getCardSchema, input, async (parsed): Promise<CardResponse> =>
          client.getCard(parsed.appId, parsed.cardId)
        ),
    },
    {
      name: "update_card",
      description: "Updates a card definition with new details (PATCH /{appId}/{cardId}).",
      method: "PATCH",
      path: "/{appId}/{cardId}",
      operationId: "patch-/crm/v3/extensions/cards/{appId}/{cardId}",
      inputSchema: updateCardSchema,
      handler: (input) =>
        run(updateCardSchema, input, async (parsed): Promise<CardResponse> =>
          client.updateCard(parsed.appId, parsed.cardId, parsed.body as CardPatchRequest)
        ),
    },
    {
      name: "delete_card",
      description: "Permanently deletes a card definition with the given ID (DELETE /{appId}/{cardId}).",
      method: "DELETE",
      path: "/{appId}/{cardId}",
      operationId: "delete-/crm/v3/extensions/cards/{appId}/{cardId}",
      inputSchema: deleteCardSchema,
      handler: (input) =>
        run(deleteCardSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteCard(parsed.appId, parsed.cardId);
          return { deleted: true };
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
