import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Dealer,
  type HalifiedCountries,
  type HalifiedDealers,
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

/** Semantic MCP server exposing every operation of the Dealer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mercedes-benz.com-dealer-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const pageSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("The index of the page to be returned; omitted means the first page");

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("The number of entries per page");

const countriesInputSchema = z
  .object({ page: pageSchema, pageSize: pageSizeSchema })
  .strict();

const dealersInputSchema = z
  .object({
    dealerIds: z
      .array(z.string().min(1))
      .optional()
      .describe("Array of dealer ids (GS ids, e.g. GS0000857, GS0017621)"),
    latitude: z.number().min(-90).max(90).optional().describe("Latitude geo coordinate"),
    longitude: z.number().min(-180).max(180).optional().describe("Longitude geo coordinate"),
    radiusValue: z.number().int().min(1).optional().describe("Radius value of the search area"),
    radiusUnit: z.enum(["M", "KM", "MILE"]).optional().describe("Radius unit of the search area"),
    countryIsoCode: z
      .string()
      .length(2)
      .optional()
      .describe("ISO two letter country code of the dealer address (e.g. DE, CH)"),
    city: z.string().min(1).optional().describe("City of the dealer address"),
    legalName: z.string().min(1).optional().describe("Full or partial dealer name"),
    brand: z.enum(["MB", "SMT"]).optional().describe("Brand filter: MB or SMT"),
    productGroup: z
      .enum(["PASSENGER-CAR", "VAN"])
      .optional()
      .describe("Product group filter"),
    activity: z
      .enum(["PARTS", "SALES", "SERVICE", "USED-VEHICLES-TRADE"])
      .optional()
      .describe("Activity filter of the dealer function"),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Field projection, e.g. dealers(dealerId,address(street,city))"),
    page: pageSchema,
    pageSize: pageSizeSchema,
  })
  .strict();

const dealerInputSchema = z
  .object({
    dealerId: z.string().min(1).describe("Dealer business key, also known as GS id (e.g. GS0000857)"),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Field projection, e.g. dealerId,address(street,city)"),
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
      name: "get_countries",
      description:
        "List the countries supported by the Mercedes-Benz Dealer API, halified with pagination links (GET /countries).",
      method: "GET",
      path: "/countries",
      operationId: "countriesGET",
      inputSchema: countriesInputSchema,
      handler: (input) =>
        run(countriesInputSchema, input, async (parsed): Promise<HalifiedCountries> =>
          client.getCountries({ page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "search_dealers",
      description:
        "Search dealers (dealer, garage, retailer) by ids, geo radius, country, city, name, brand, product group or activity with field projection and pagination (GET /dealers).",
      method: "GET",
      path: "/dealers",
      operationId: "dealersGET",
      inputSchema: dealersInputSchema,
      handler: (input) =>
        run(dealersInputSchema, input, async (parsed): Promise<HalifiedDealers> =>
          client.getDealers({
            dealerIds: parsed.dealerIds,
            latitude: parsed.latitude,
            longitude: parsed.longitude,
            radiusValue: parsed.radiusValue,
            radiusUnit: parsed.radiusUnit,
            countryIsoCode: parsed.countryIsoCode,
            city: parsed.city,
            legalName: parsed.legalName,
            brand: parsed.brand,
            productGroup: parsed.productGroup,
            activity: parsed.activity,
            fields: parsed.fields,
            page: parsed.page,
            pageSize: parsed.pageSize,
          })
        ),
    },
    {
      name: "get_dealer",
      description:
        "Fetch a single dealer by its GS dealer id, optionally projecting fields (GET /dealers/{dealerId}).",
      method: "GET",
      path: "/dealers/{dealerId}",
      operationId: "dealerGET",
      inputSchema: dealerInputSchema,
      handler: (input) =>
        run(dealerInputSchema, input, async (parsed): Promise<Dealer> =>
          client.getDealer(parsed.dealerId, { fields: parsed.fields })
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
