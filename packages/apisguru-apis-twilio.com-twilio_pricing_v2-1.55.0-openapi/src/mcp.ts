import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TrunkingCountryInstance,
  type TrunkingCountryList,
  type TrunkingNumber,
  type VoiceCountryInstance,
  type VoiceCountryList,
  type VoiceNumber,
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

/** Semantic MCP server exposing every operation of the Twilio Pricing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_pricing_v2-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const pageSchema = z
  .object({
    pageSize: z.number().int().min(1).max(1000).optional().describe("How many resources to return in each list page (max 1000)"),
    page: z.number().int().min(0).optional().describe("The page index, for client state only"),
    pageToken: z.string().min(1).optional().describe("The page token provided by the API"),
  })
  .strict();

const isoCountrySchema = z
  .object({
    isoCountry: z
      .string()
      .regex(/^[A-Za-z]{2}$/, "ISO 3166-1 alpha-2 country code expected")
      .describe("The ISO 3166-1 alpha-2 country code, e.g. US or DE"),
  })
  .strict();

const numberSchema = z
  .object({
    destinationNumber: z
      .string()
      .min(1)
      .describe("Destination phone number in E.164 format, e.g. +15108675310"),
    originationNumber: z
      .string()
      .min(1)
      .optional()
      .describe("Optional origination phone number in E.164 format"),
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
      name: "list_trunking_countries",
      description:
        "List trunking pricing by country from GET /v2/Trunking/Countries, with Twilio pagination metadata.",
      method: "GET",
      path: "/v2/Trunking/Countries",
      operationId: "ListTrunkingCountry",
      inputSchema: pageSchema,
      handler: (input) =>
        run(pageSchema, input, async (parsed): Promise<TrunkingCountryList> =>
          client.listTrunkingCountries(parsed)
        ),
    },
    {
      name: "fetch_trunking_country",
      description:
        "Fetch trunking pricing for one country from GET /v2/Trunking/Countries/{IsoCountry}, including originating and terminating prefix prices.",
      method: "GET",
      path: "/v2/Trunking/Countries/{IsoCountry}",
      operationId: "FetchTrunkingCountry",
      inputSchema: isoCountrySchema,
      handler: (input) =>
        run(isoCountrySchema, input, async (parsed): Promise<TrunkingCountryInstance> =>
          client.fetchTrunkingCountry(parsed.isoCountry)
        ),
    },
    {
      name: "fetch_trunking_number",
      description:
        "Fetch trunking pricing for a destination number (and optional origination number) from GET /v2/Trunking/Numbers/{DestinationNumber}.",
      method: "GET",
      path: "/v2/Trunking/Numbers/{DestinationNumber}",
      operationId: "FetchTrunkingNumber",
      inputSchema: numberSchema,
      handler: (input) =>
        run(numberSchema, input, async (parsed): Promise<TrunkingNumber> =>
          client.fetchTrunkingNumber(parsed.destinationNumber, {
            originationNumber: parsed.originationNumber,
          })
        ),
    },
    {
      name: "list_voice_countries",
      description:
        "List voice pricing by country from GET /v2/Voice/Countries, with Twilio pagination metadata.",
      method: "GET",
      path: "/v2/Voice/Countries",
      operationId: "ListVoiceCountry",
      inputSchema: pageSchema,
      handler: (input) =>
        run(pageSchema, input, async (parsed): Promise<VoiceCountryList> =>
          client.listVoiceCountries(parsed)
        ),
    },
    {
      name: "fetch_voice_country",
      description:
        "Fetch voice pricing for one country from GET /v2/Voice/Countries/{IsoCountry}, including inbound call and outbound prefix prices.",
      method: "GET",
      path: "/v2/Voice/Countries/{IsoCountry}",
      operationId: "FetchVoiceCountry",
      inputSchema: isoCountrySchema,
      handler: (input) =>
        run(isoCountrySchema, input, async (parsed): Promise<VoiceCountryInstance> =>
          client.fetchVoiceCountry(parsed.isoCountry)
        ),
    },
    {
      name: "fetch_voice_number",
      description:
        "Fetch voice pricing for a destination number (and optional origination number) from GET /v2/Voice/Numbers/{DestinationNumber}.",
      method: "GET",
      path: "/v2/Voice/Numbers/{DestinationNumber}",
      operationId: "FetchVoiceNumber",
      inputSchema: numberSchema,
      handler: (input) =>
        run(numberSchema, input, async (parsed): Promise<VoiceNumber> =>
          client.fetchVoiceNumber(parsed.destinationNumber, {
            originationNumber: parsed.originationNumber,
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
