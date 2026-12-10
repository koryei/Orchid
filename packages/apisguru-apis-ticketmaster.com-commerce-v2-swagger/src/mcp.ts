import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OfferingResponse,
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

/** Semantic MCP server exposing every operation of the Commerce API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ticketmaster.com-commerce-v2-swagger";
const SERVER_VERSION = "0.0.1";

const eventOffersSchema = z
  .object({
    eventId: z.string().min(1).describe("Event identifier substituted into the request path"),
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("Query parameter access token overriding the client token"),
    apiKey: z
      .string()
      .min(1)
      .optional()
      .describe("Query parameter API key overriding the client key"),
    sslCertUid: z
      .string()
      .min(1)
      .optional()
      .describe("Header X-SSL-CERT-UID: API key for external API developer"),
    accessTokenHeader: z
      .string()
      .min(1)
      .optional()
      .describe("Header X-TM-ACCESS-TOKEN: access token for the commerce API"),
    displayId: z
      .string()
      .min(1)
      .optional()
      .describe("Display id of a protected offer to un-hide, sent as a JSON string body"),
  })
  .strict();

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
      name: "get_event_offers",
      description:
        "Returns the offers, prices and embedded areas/price zones/passwords available for one event " +
        "from GET /commerce/v2/events/{eventId}/offers.",
      method: "GET",
      path: "/commerce/v2/events/{eventId}/offers",
      operationId: "getEventOffers",
      inputSchema: eventOffersSchema,
      handler: (input) =>
        run(eventOffersSchema, input, async (parsed): Promise<OfferingResponse> =>
          client.getEventOffers({
            eventId: parsed.eventId,
            accessToken: parsed.accessToken,
            apiKey: parsed.apiKey,
            sslCertUid: parsed.sslCertUid,
            accessTokenHeader: parsed.accessTokenHeader,
            displayId: parsed.displayId,
          })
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
