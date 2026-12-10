import { z } from "zod";
import {
  ApiError,
  CountriesClient,
  type ArrayOfCountry,
  type ArrayOfCountrySummary,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Countries API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-countries-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const sortSchema = z.enum(["key", "label"]).describe("Field used to sort the results");
const orderSchema = z.enum(["ascending", "descending"]).describe("Direction applied to the sort");

const marketIdSchema = z
  .string()
  .min(2)
  .max(35)
  .regex(/^[A-Za-z0-9-]+$/, "marketId must be a BCP-47 tag like en-US")
  .describe("Market in which the request is made; responses are localized for it");

const countryKeySchema = z
  .string()
  .regex(/^[A-Za-z]{2,3}$/, "countryKey must be an ISO country code like US")
  .describe("The ISO country code");

const getCountriesSchema = z
  .object({
    marketId: marketIdSchema,
    regionTypeId: z
      .number()
      .int()
      .describe("Restrict countries to this region type; required if regionName is supplied")
      .optional(),
    regionName: z
      .string()
      .min(1)
      .max(120)
      .describe("Restrict countries to this region name; required if regionTypeId is supplied")
      .optional(),
    sort: sortSchema.optional(),
    order: orderSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if ((value.regionTypeId === undefined) !== (value.regionName === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "regionTypeId and regionName must be provided together",
        path: value.regionTypeId === undefined ? ["regionTypeId"] : ["regionName"],
      });
    }
  });

const getCountrySchema = z
  .object({
    countryKey: countryKeySchema,
    marketId: marketIdSchema,
    sort: sortSchema.optional(),
    order: orderSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "[]" }] };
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
export function createMcpTools(client: CountriesClient): readonly McpTool[] {
  return [
    {
      name: "get_countries",
      description:
        "Retrieves summary country information (ISO key, localized label, calling code) for a market, optionally restricted to a region and sorted by key or label (GET /v1/countries). Authorization is not required.",
      method: "GET",
      path: "/v1/countries",
      operationId: "getCountries",
      inputSchema: getCountriesSchema,
      handler: (input) =>
        run(
          getCountriesSchema,
          input,
          async (parsed): Promise<ArrayOfCountrySummary> =>
            client.getCountries({
              marketId: parsed.marketId,
              ...(parsed.regionTypeId === undefined ? {} : { regionTypeId: parsed.regionTypeId }),
              ...(parsed.regionName === undefined ? {} : { regionName: parsed.regionName }),
              ...(parsed.sort === undefined ? {} : { sort: parsed.sort }),
              ...(parsed.order === undefined ? {} : { order: parsed.order }),
            })
        ),
    },
    {
      name: "get_country",
      description:
        "Retrieves one country by its ISO country code together with its summary state/province list, localized for a market and sorted by key or label (GET /v1/countries/{countryKey}). Authorization is not required.",
      method: "GET",
      path: "/v1/countries/{countryKey}",
      operationId: "getCountry",
      inputSchema: getCountrySchema,
      handler: (input) =>
        run(
          getCountrySchema,
          input,
          async (parsed): Promise<ArrayOfCountry> =>
            client.getCountry(parsed.countryKey, {
              marketId: parsed.marketId,
              ...(parsed.sort === undefined ? {} : { sort: parsed.sort }),
              ...(parsed.order === undefined ? {} : { order: parsed.order }),
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CountriesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CountriesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CountriesClient());

export type { ClientOptions };
