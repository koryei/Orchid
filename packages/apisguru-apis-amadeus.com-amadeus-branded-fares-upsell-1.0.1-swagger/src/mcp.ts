import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FlightOfferUpsellIn,
  type UpsellResponse,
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

/** Semantic MCP server exposing every operation of the Branded Fares Upsell API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amadeus.com-amadeus-branded-fares-upsell-1.0.1-swagger";
const SERVER_VERSION = "1.0.1";

const upsellSchema = z
  .object({
    httpMethodOverride: z
      .string()
      .min(1)
      .optional()
      .describe("Value of the required X-HTTP-Method-Override header (defaults to GET)"),
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("OAuth2 bearer token for the Authorization header"),
    data: z
      .object({
        type: z.string().min(1).describe("the resource name, e.g. flight-offers-upselling"),
        flightOffers: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .max(6)
          .describe("list of flight offers to upsell (1 to 6 entries)"),
        payments: z
          .array(z.record(z.string(), z.unknown()))
          .max(6)
          .optional()
          .describe("payment information for retrieving eventual credit card fees"),
      })
      .strict()
      .describe("the upsell query payload"),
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
      name: "upsell_air_offers",
      description:
        "Return a list of upsell flight offers based on given flight offers via POST /shopping/flight-offers/upselling.",
      method: "POST",
      path: "/shopping/flight-offers/upselling",
      operationId: "upsellAirOffers",
      inputSchema: upsellSchema,
      handler: (input) =>
        run(upsellSchema, input, async (parsed): Promise<UpsellResponse> => {
          const body: FlightOfferUpsellIn = {
            type: parsed.data.type,
            flightOffers: parsed.data.flightOffers,
            ...(parsed.data.payments === undefined ? {} : { payments: parsed.data.payments }),
          };
          return client.upsellAirOffers(
            body,
            {
              ...(parsed.httpMethodOverride === undefined
                ? {}
                : { httpMethodOverride: parsed.httpMethodOverride }),
              ...(parsed.accessToken === undefined ? {} : { accessToken: parsed.accessToken }),
            }
          );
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
