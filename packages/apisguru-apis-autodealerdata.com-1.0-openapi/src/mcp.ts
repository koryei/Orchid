import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, redact, type QueryParams } from "./client";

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

/** Semantic MCP server exposing every operation of the CIS Automotive API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-autodealerdata.com-1.0-openapi";
const SERVER_VERSION = "0.0.1";

/**
 * Strict object schema: unknown keys are rejected, every string is bounded so
 * an oversized payload cannot be validated, and the parsed value is a fresh
 * plain object (Zod never assigns an attacker key onto a prototype).
 */
export function obj<T extends z.ZodRawShape>(fields: T): z.ZodObject<T, "strict"> {
  return z.object(fields).strict();
}

const isoDate = z.string().max(32).regex(/^\d{4}-\d{2}-\d{2}$/);

/** Validator of every request parameter the API accepts, by parameter name. */
const FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  jwt: z.string().min(1).max(4096),
  brandName: z.string().min(1).max(256),
  regionName: z.string().min(1).max(256),
  modelName: z.string().min(1).max(256),
  apiID: z.string().min(1).max(256),
  apiKey: z.string().min(1).max(1024),
  vin: z.string().min(11).max(17),
  zipCode: z.number().int().min(0),
  dealerID: z.number().int().min(0),
  page: z.number().int().min(1),
  newCars: z.boolean(),
  daysBack: z.number().int().min(1).max(45),
  startDate: isoDate,
  endDate: isoDate,
  afterDate: isoDate,
  day: isoDate,
  month: isoDate,
  latitude: z.number(),
  longitude: z.number(),
  radius: z.number().min(0),
  modelYear: z.number().int(),
  mileageLow: z.number().int().min(0),
  mileageHigh: z.number().int().min(0),
  extendedSearch: z.boolean(),
  sameYear: z.boolean(),
  passEmpty: z.boolean(),
  includeRecall: z.boolean(),
  subUserKeyUUID: z.string().min(1).max(256),
  siteName: z.string().min(1).max(256),
  endPoints: z.array(z.string().min(1).max(256)).max(64),
};

/**
 * Accepted parameters per endpoint, as a compact space separated list where a
 * trailing `?` marks an optional parameter. Every path has one entry.
 */
const PARAMS: Readonly<Record<string, string>> = {
  "/daysSupply": "jwt brandName regionName?",
  "/daysToSell": "jwt brandName regionName?",
  "/getBrands": "jwt",
  "/getDealers": "jwt zipCode",
  "/getDealersByID": "jwt dealerID",
  "/getDealersByRegion": "jwt regionName? page?",
  "/getInactiveModels": "jwt brandName",
  "/getModels": "jwt brandName",
  "/getRegionBrandMarketShare": "jwt brandName regionName?",
  "/getRegionMarketShare": "jwt regionName?",
  "/getRegions": "jwt",
  "/getSubUserKeys": "apiID apiKey",
  "/getToken": "apiID apiKey",
  "/listPrice": "jwt brandName regionName?",
  "/listings": "jwt dealerID page? newCars?",
  "/listings2":
    "jwt dealerID? zipCode? latitude? longitude? radius? regionName? brandName? modelName? modelYear? mileageLow? mileageHigh? startDate? endDate? daysBack? page? newCars? extendedSearch?",
  "/listingsByDate": "jwt dealerID startDate endDate page? newCars?",
  "/listingsByRegion": "jwt regionName modelName daysBack? page? newCars?",
  "/listingsByRegionAndDate": "jwt regionName modelName startDate endDate page? newCars?",
  "/listingsByZipCode": "jwt zipCode page? newCars? modelName?",
  "/listingsByZipCodeAndDate": "jwt zipCode startDate endDate page? newCars? modelName?",
  "/makeSubUserKey": "apiID apiKey siteName? endPoints?",
  "/modelYearDist": "jwt modelName brandName regionName?",
  "/regionDailySales": "jwt brandName regionName day",
  "/regionSales": "jwt brandName regionName month",
  "/revokeSubUserKey": "apiID apiKey subUserKeyUUID",
  "/salePrice": "jwt brandName regionName?",
  "/salePriceHistogram": "jwt modelName brandName regionName?",
  "/similarSalePrice": "jwt vin regionName? daysBack? sameYear?",
  "/topModels": "jwt regionName?",
  "/valuation":
    "jwt vin dealerID? zipCode? latitude? longitude? radius? regionName? mileageLow? mileageHigh? startDate? endDate? daysBack? newCars? extendedSearch? sameYear?",
  "/vehicleHistory": "jwt vin",
  "/vehicleSeen": "jwt vin afterDate",
  "/vinDecode": "jwt vin passEmpty? includeRecall?",
};

/** Build the strict Zod schema of one endpoint from its compact parameter list. */
function schemaFor(path: string): z.ZodObject<z.ZodRawShape, "strict"> {
  const fields: z.ZodRawShape = {};
  for (const token of (PARAMS[path] ?? "").split(" ").filter(Boolean)) {
    const optional = token.endsWith("?");
    const name = optional ? token.slice(0, -1) : token;
    const base = FIELDS[name];
    if (base === undefined) {
      throw new Error(`Unknown parameter in schema table: ${name}`);
    }
    fields[name] = optional ? base.optional() : base;
  }
  return obj(fields);
}

const snake = (value: string): string => value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

const TOOL_NAMES = new Map<string, string>();

/** Stable tool name of an operation: `get_models`, `post_token`, ... */
function toolName(method: string, path: string): string {
  const base = snake(path.slice(1));
  if (!TOOL_NAMES.has(base)) {
    TOOL_NAMES.set(base, base);
    return base;
  }
  const prefixed = `${method.toLowerCase()}_${base}`;
  TOOL_NAMES.set(prefixed, prefixed);
  return prefixed;
}

function failureResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redact(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

/** One MCP tool per OpenAPI operation, generated from the endpoint table. */
function buildTool(
  client: OrchidClient,
  method: string,
  path: string,
  operationId: string,
  name: string
): McpTool {
  const inputSchema = schemaFor(path);
  return {
    name,
    description: `${method} ${path} of the CIS Automotive API (operation ${operationId}).`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues
          .slice(0, 5)
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return { content: [{ type: "text", text: `Invalid input: ${redact(issues).slice(0, 300)}` }], isError: true };
      }
      const values = parsed.data as Record<string, unknown>;
      const query: QueryParams = {};
      for (const [key, value] of Object.entries(values)) {
        if (key !== "endPoints" && (typeof value === "string" || typeof value === "number" || typeof value === "boolean")) {
          query[key] = value;
        }
      }
      const request: { query: QueryParams; body?: unknown } = { query };
      if (path === "/makeSubUserKey") {
        const endPoints = values.endPoints;
        request.body = { endPoints: Array.isArray(endPoints) ? endPoints : ["*"] };
      }
      try {
        const data = await client.call(method, path, request);
        return { content: [{ type: "text", text: JSON.stringify(data ?? null) }] };
      } catch (error) {
        return failureResult(error);
      }
    },
  };
}

const DEFAULT_CLIENT = new OrchidClient();

function buildTools(client: OrchidClient): readonly McpTool[] {
  TOOL_NAMES.clear();
  return SDK_ENDPOINTS.map((entry) =>
    buildTool(client, entry.method, entry.path, entry.operationId, toolName(entry.method, entry.path))
  );
}

/** Tool catalogue covering 100% of the OpenAPI operations. */
export const MCP_TOOLS: readonly McpTool[] = buildTools(DEFAULT_CLIENT);

/** Build the tool catalogue bound to a client instance. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name).slice(0, 80)}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
