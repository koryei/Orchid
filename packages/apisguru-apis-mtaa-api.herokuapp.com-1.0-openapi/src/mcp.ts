import { z } from "zod";
import { ApiError, OrchidClient, type LocationList } from "./client";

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

/** Semantic MCP server exposing every operation of the Mtaa API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mtaa-api.herokuapp.com-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const countrySchema = z
  .string()
  .min(1)
  .max(100)
  .describe("Country name in lowercase, e.g. tanzania");

const regionSchema = z.string().min(1).max(100).describe("Region name, e.g. mbeya");

const districtSchema = z.string().min(1).max(100).describe("District name, e.g. rungwe");

const wardSchema = z.string().min(1).max(100).describe("Ward name, e.g. kiwira");

const streetSchema = z.string().min(1).max(100).describe("Street name, e.g. ilundo");

const regionsInputSchema = z.object({ country: countrySchema }).strict();

const districtsInputSchema = z.object({ country: countrySchema, region: regionSchema }).strict();

const wardsInputSchema = z
  .object({ country: countrySchema, region: regionSchema, district: districtSchema })
  .strict();

const streetsInputSchema = z
  .object({ country: countrySchema, region: regionSchema, district: districtSchema, ward: wardSchema })
  .strict();

const neighborhoodsInputSchema = z
  .object({
    country: countrySchema,
    region: regionSchema,
    district: districtSchema,
    ward: wardSchema,
    street: streetSchema,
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
      name: "list_regions",
      description: "List every region of Tanzania (GET /{country}).",
      method: "GET",
      path: "/{country}",
      operationId: "Tanzania-regions",
      inputSchema: regionsInputSchema,
      handler: (input) =>
        run(regionsInputSchema, input, async (parsed): Promise<LocationList> =>
          client.regions({ country: parsed.country })
        ),
    },
    {
      name: "list_districts",
      description: "List districts of a region together with the region post code (GET /{country}/{region}).",
      method: "GET",
      path: "/{country}/{region}",
      operationId: "Districts-in-a-region",
      inputSchema: districtsInputSchema,
      handler: (input) =>
        run(districtsInputSchema, input, async (parsed): Promise<LocationList> =>
          client.districts({ country: parsed.country, region: parsed.region })
        ),
    },
    {
      name: "list_wards",
      description: "List wards of a district together with the district postcode (GET /{country}/{region}/{district}).",
      method: "GET",
      path: "/{country}/{region}/{district}",
      operationId: "Wards-in-a-district",
      inputSchema: wardsInputSchema,
      handler: (input) =>
        run(wardsInputSchema, input, async (parsed): Promise<LocationList> =>
          client.wards({ country: parsed.country, region: parsed.region, district: parsed.district })
        ),
    },
    {
      name: "list_streets",
      description:
        "List streets of a ward together with the ward postcode (GET /{country}/{region}/{district}/{ward}).",
      method: "GET",
      path: "/{country}/{region}/{district}/{ward}",
      operationId: "streets-in-a-ward",
      inputSchema: streetsInputSchema,
      handler: (input) =>
        run(streetsInputSchema, input, async (parsed): Promise<LocationList> =>
          client.streets({
            country: parsed.country,
            region: parsed.region,
            district: parsed.district,
            ward: parsed.ward,
          })
        ),
    },
    {
      name: "list_neighborhoods",
      description:
        "List neighborhoods of a street (GET /{country}/{region}/{district}/{ward}/{street}).",
      method: "GET",
      path: "/{country}/{region}/{district}/{ward}/{street}",
      operationId: "neighborhood-in-a-street-",
      inputSchema: neighborhoodsInputSchema,
      handler: (input) =>
        run(neighborhoodsInputSchema, input, async (parsed): Promise<LocationList> =>
          client.neighborhoods({
            country: parsed.country,
            region: parsed.region,
            district: parsed.district,
            ward: parsed.ward,
            street: parsed.street,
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

export type { LocationList };
