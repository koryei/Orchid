import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CountrySummary,
  type ListResponse,
  type MessagingCountry,
  type PhoneNumberCountry,
  type VoiceCountry,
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

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_pricing_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const listSchema = z
  .object({
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("How many resources to return in each list page (default 50, maximum 1000)"),
    page: z.number().int().min(0).optional().describe("The page index, used for client state"),
    pageToken: z.string().min(1).optional().describe("The page token provided by the API"),
  })
  .strict();

const isoCountrySchema = z
  .object({
    isoCountry: z
      .string()
      .regex(/^[A-Za-z]{2}$/, "IsoCountry must be a two letter ISO 3166-1 alpha-2 code")
      .describe("The ISO country code of the pricing information to fetch, e.g. US"),
  })
  .strict();

const voiceNumberSchema = z
  .object({
    number: z
      .string()
      .min(2)
      .describe("The phone number to fetch voice pricing for, e.g. +15108675310"),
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
      name: "list_messaging_countries",
      description:
        "List messaging pricing by country from GET /v1/Messaging/Countries, with optional PageSize, Page and PageToken pagination.",
      method: "GET",
      path: "/v1/Messaging/Countries",
      operationId: "ListMessagingCountry",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListResponse<CountrySummary>> =>
          client.listMessagingCountries(parsed)
        ),
    },
    {
      name: "fetch_messaging_country",
      description:
        "Fetch messaging pricing for one country, including inbound and outbound SMS prices, from GET /v1/Messaging/Countries/{IsoCountry}.",
      method: "GET",
      path: "/v1/Messaging/Countries/{IsoCountry}",
      operationId: "FetchMessagingCountry",
      inputSchema: isoCountrySchema,
      handler: (input) =>
        run(isoCountrySchema, input, async (parsed): Promise<MessagingCountry> =>
          client.fetchMessagingCountry(parsed.isoCountry)
        ),
    },
    {
      name: "list_phone_number_countries",
      description:
        "List phone number pricing by country from GET /v1/PhoneNumbers/Countries, with optional PageSize, Page and PageToken pagination.",
      method: "GET",
      path: "/v1/PhoneNumbers/Countries",
      operationId: "ListPhoneNumberCountry",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListResponse<CountrySummary>> =>
          client.listPhoneNumberCountries(parsed)
        ),
    },
    {
      name: "fetch_phone_number_country",
      description:
        "Fetch phone number pricing for one country from GET /v1/PhoneNumbers/Countries/{IsoCountry}.",
      method: "GET",
      path: "/v1/PhoneNumbers/Countries/{IsoCountry}",
      operationId: "FetchPhoneNumberCountry",
      inputSchema: isoCountrySchema,
      handler: (input) =>
        run(isoCountrySchema, input, async (parsed): Promise<PhoneNumberCountry> =>
          client.fetchPhoneNumberCountry(parsed.isoCountry)
        ),
    },
    {
      name: "list_voice_countries",
      description:
        "List voice pricing by country from GET /v1/Voice/Countries, with optional PageSize, Page and PageToken pagination.",
      method: "GET",
      path: "/v1/Voice/Countries",
      operationId: "ListVoiceCountry",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListResponse<CountrySummary>> =>
          client.listVoiceCountries(parsed)
        ),
    },
    {
      name: "fetch_voice_country",
      description:
        "Fetch voice pricing for one country, including inbound call and outbound prefix prices, from GET /v1/Voice/Countries/{IsoCountry}.",
      method: "GET",
      path: "/v1/Voice/Countries/{IsoCountry}",
      operationId: "FetchVoiceCountry",
      inputSchema: isoCountrySchema,
      handler: (input) =>
        run(isoCountrySchema, input, async (parsed): Promise<VoiceCountry> =>
          client.fetchVoiceCountry(parsed.isoCountry)
        ),
    },
    {
      name: "fetch_voice_number",
      description:
        "Fetch voice pricing for a specific phone number from GET /v1/Voice/Numbers/{Number}.",
      method: "GET",
      path: "/v1/Voice/Numbers/{Number}",
      operationId: "FetchVoiceNumber",
      inputSchema: voiceNumberSchema,
      handler: (input) =>
        run(voiceNumberSchema, input, async (parsed): Promise<VoiceNumber> =>
          client.fetchVoiceNumber(parsed.number)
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
