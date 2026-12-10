import { z } from "zod";
import {
  DELEGATED_PROVIDER_OFFERS_PATH,
  DELEGATED_PROVIDER_OFFER_PATH,
  OFFERS_PATH,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Offer,
  type OfferList,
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

/** Semantic MCP server exposing every operation of the offer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-offer-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, defaults to 2015-11-01");

const delegatedProviderOffersListSchema = z
  .object({
    delegatedProviderId: z
      .string()
      .min(1)
      .describe("Id of the delegated provider, for example 0af9c33b-f7ac-4161-add5-17b2f0b6a669"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const delegatedProviderOffersGetSchema = z
  .object({
    delegatedProviderId: z
      .string()
      .min(1)
      .describe("Id of the delegated provider, for example 0af9c33b-f7ac-4161-add5-17b2f0b6a669"),
    offerName: z
      .string()
      .min(1)
      .describe("Name of the offer, for example TestOffer-def2432b-81ef-4480-9211-c18e808c3d1b"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const offersListSchema = z
  .object({
    apiVersion: apiVersionSchema,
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delegated_provider_offers_list",
      description: `Get the list of offers for the specified delegated provider from GET ${DELEGATED_PROVIDER_OFFERS_PATH}.`,
      method: "GET",
      path: DELEGATED_PROVIDER_OFFERS_PATH,
      operationId: "DelegatedProviderOffers_List",
      inputSchema: delegatedProviderOffersListSchema,
      handler: (input) =>
        run(delegatedProviderOffersListSchema, input, (parsed): Promise<OfferList> =>
          client.delegatedProviderOffersList({
            delegatedProviderId: parsed.delegatedProviderId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "delegated_provider_offers_get",
      description: `Get the specified offer for the delegated provider from GET ${DELEGATED_PROVIDER_OFFER_PATH}.`,
      method: "GET",
      path: DELEGATED_PROVIDER_OFFER_PATH,
      operationId: "DelegatedProviderOffers_Get",
      inputSchema: delegatedProviderOffersGetSchema,
      handler: (input) =>
        run(delegatedProviderOffersGetSchema, input, (parsed): Promise<Offer> =>
          client.delegatedProviderOffersGet({
            delegatedProviderId: parsed.delegatedProviderId,
            offerName: parsed.offerName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "offers_list",
      description: `Get the list of public offers for the root provider from GET ${OFFERS_PATH}.`,
      method: "GET",
      path: OFFERS_PATH,
      operationId: "Offers_List",
      inputSchema: offersListSchema,
      handler: (input) =>
        run(offersListSchema, input, (parsed): Promise<OfferList> =>
          client.offersList({ apiVersion: parsed.apiVersion })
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
