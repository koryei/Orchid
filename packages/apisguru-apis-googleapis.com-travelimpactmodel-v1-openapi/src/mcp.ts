import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ComputeFlightEmissionsResponse,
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

/** Semantic MCP server exposing every operation of the Travel Impact Model API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-travelimpactmodel-v1-openapi";
const SERVER_VERSION = "0.0.1";

const dateSchema = z
  .object({
    year: z.number().int().min(0).max(9999).optional().describe("Year, 1-9999 or 0 when absent"),
    month: z.number().int().min(0).max(12).optional().describe("Month, 1-12 or 0 when absent"),
    day: z.number().int().min(0).max(31).optional().describe("Day of month, 1-31 or 0 when absent"),
  })
  .strict();

const flightSchema = z
  .object({
    departureDate: dateSchema.optional().describe("Date of the flight in the origin airport time zone"),
    destination: z.string().min(1).optional().describe('IATA airport code for the destination, e.g. "JFK"'),
    flightNumber: z.number().int().optional().describe("Flight number, e.g. 324"),
    operatingCarrierCode: z.string().min(1).optional().describe('IATA carrier code, e.g. "AA"'),
    origin: z.string().min(1).optional().describe('IATA airport code for the origin, e.g. "LHR"'),
  })
  .strict();

const googleApiQuerySchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key identifying your project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media"),
};

const computeFlightEmissionsSchema = z
  .object({
    flights: z
      .array(flightSchema)
      .max(1000)
      .optional()
      .describe("Direct flights to return emission estimates for (max 1000)"),
    ...googleApiQuerySchema,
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
      name: "compute_flight_emissions",
      description:
        "Stateless method to retrieve carbon emission estimates for direct flight legs from POST /v1/flights:computeFlightEmissions. Returns one entry per input leg, in the same order.",
      method: "POST",
      path: "/v1/flights:computeFlightEmissions",
      operationId: "travelimpactmodel.flights.computeFlightEmissions",
      inputSchema: computeFlightEmissionsSchema,
      handler: (input) =>
        run(
          computeFlightEmissionsSchema,
          input,
          async (parsed): Promise<ComputeFlightEmissionsResponse> =>
            client.computeFlightEmissions({ flights: parsed.flights }, parsed)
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
