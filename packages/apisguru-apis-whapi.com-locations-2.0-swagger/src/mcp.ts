import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Addresses,
  type Countries,
  type Country,
  type Currencies,
  type Currency,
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

/** Semantic MCP server exposing every operation of the Locations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-whapi.com-locations-2.0-swagger";
const SERVER_VERSION = "2.0.0";

const addressLookupSchema = z
  .object({
    houseNum: z.string().min(1).describe("House number or name of the address, e.g. 4"),
    postCode: z.string().min(1).describe("Postcode of the address without spaces, e.g. SE165ND"),
  })
  .strict();

const countrySchema = z
  .object({
    countryCode: z.string().min(1).describe("Code of the country, e.g. GB"),
  })
  .strict();

const currencySchema = z
  .object({
    currencyCode: z.string().min(1).describe("Code of the currency, e.g. GBP"),
  })
  .strict();

const emptySchema = z.object({}).strict();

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
      name: "address_lookup",
      description:
        "Retrieve UK address candidates for a house number or name plus postcode from GET /address/lookup/.",
      method: "GET",
      path: "/address/lookup/",
      operationId: "addressLookup",
      inputSchema: addressLookupSchema,
      handler: (input) =>
        run(addressLookupSchema, input, async (parsed): Promise<Addresses> =>
          client.addressLookup({ houseNum: parsed.houseNum, postCode: parsed.postCode })
        ),
    },
    {
      name: "get_countries",
      description: "List every country with its currency code and dial code from GET /countries/.",
      method: "GET",
      path: "/countries/",
      operationId: "getCountries",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<Countries> => client.getCountries()),
    },
    {
      name: "get_country",
      description: "Retrieve a single country and its currency by country code from GET /countries/{countryCode}.",
      method: "GET",
      path: "/countries/{countryCode}",
      operationId: "getCountry",
      inputSchema: countrySchema,
      handler: (input) =>
        run(countrySchema, input, async (parsed): Promise<Country> => client.getCountry(parsed.countryCode)),
    },
    {
      name: "get_currencies",
      description: "List every supported currency with deposit and withdrawal limits from GET /currencies/.",
      method: "GET",
      path: "/currencies/",
      operationId: "getCurrencies",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<Currencies> => client.getCurrencies()),
    },
    {
      name: "get_currency",
      description: "Retrieve a single currency by code from GET /currencies/{currencyCode}.",
      method: "GET",
      path: "/currencies/{currencyCode}",
      operationId: "getCurrency",
      inputSchema: currencySchema,
      handler: (input) =>
        run(currencySchema, input, async (parsed): Promise<Currency> => client.getCurrency(parsed.currencyCode)),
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
