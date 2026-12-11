import { z } from "zod";
import {
  ApiError,
  OpenAQClient,
  ROUTE_TABLE,
  redactSecrets,
  type ClientOptions,
  type PathValue,
  type Route,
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

/** Semantic MCP server exposing every operation of the OpenAQ API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openaq.local-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

/** Maximum JSON nesting accepted from an MCP caller (DoS hardening). */
export const MAX_INPUT_DEPTH = 16;
/** Maximum serialized input size accepted from an MCP caller. */
export const MAX_INPUT_BYTES = 256 * 1024;

const BLOCKED = new Set<string>(["__proto__", "constructor", "prototype"]);

const safeText = z.string().min(1).max(256);
const safeTextArray = z.array(safeText).max(64);
const safeDate = z.string().min(1).max(64);
const pathInt = z.number().int().min(0).max(1_000_000_000);
const tileInt = z.number().int().min(0).max(64);

const paging = {
  limit: z.number().int().min(1).max(100000).optional(),
  page: z.number().int().min(1).max(6000).optional(),
  offset: z.number().int().min(0).max(10000).optional(),
  sort: z.enum(["asc", "desc"]).optional(),
};

const countryFields = {
  country_id: z.string().length(2).optional(),
  country: z.array(z.string().length(2)).max(64).optional(),
};

const cityFields = { city: safeTextArray.optional() };

const geoFields = {
  has_geo: z.boolean().optional(),
  coordinates: z
    .string()
    .max(32)
    .regex(/^-?\d{1,2}\.?\d{0,8},-?1?\d{1,2}\.?\d{0,8}$/)
    .optional(),
  radius: z.number().int().min(1).max(100000).optional(),
};

const parameterFields = {
  parameter_id: z.number().int().optional(),
  parameter: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
  unit: safeTextArray.optional(),
};

const locationFields = {
  location: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
};

const sensorFields = {
  isMobile: z.boolean().optional(),
  isAnalysis: z.boolean().optional(),
  sourceName: safeTextArray.optional(),
  entity: z.enum(["government", "community", "research"]).optional(),
  sensorType: z.enum(["reference grade", "low-cost sensor"]).optional(),
  modelName: safeTextArray.optional(),
  manufacturerName: safeTextArray.optional(),
};

const locationsOrder = z
  .enum(["city", "country", "location", "sourceName", "firstUpdated", "lastUpdated", "count", "random"])
  .optional();

const latestFields = {
  ...paging,
  ...geoFields,
  ...parameterFields,
  ...countryFields,
  ...cityFields,
  ...locationFields,
  ...sensorFields,
  dumpRaw: z.boolean().optional(),
  order_by: locationsOrder,
};

const measurementsFields = {
  ...paging,
  ...geoFields,
  ...parameterFields,
  ...countryFields,
  ...cityFields,
  ...locationFields,
  format: safeText.optional(),
  date_from: safeDate.optional(),
  date_to: safeDate.optional(),
  order_by: z.enum(["city", "country", "location", "datetime"]).optional(),
  isMobile: z.boolean().optional(),
  isAnalysis: z.boolean().optional(),
  project: z.number().int().optional(),
  entity: z.enum(["government", "community", "research"]).optional(),
  sensorType: z.enum(["reference grade", "low-cost sensor"]).optional(),
  value_from: z.number().optional(),
  value_to: z.number().optional(),
  include_fields: safeText.optional(),
  location_id: z.number().int().optional(),
};

const parametersFields = {
  ...paging,
  sourceName: safeTextArray.optional(),
  sourceId: z.array(z.number().int()).max(64).optional(),
  sourceSlug: safeTextArray.optional(),
  order_by: safeText.optional(),
};

const countryByIdFields = {
  ...paging,
  country: z.array(z.string().length(2)).max(64).optional(),
  order_by: z.enum(["country", "firstUpdated", "lastUpdated", "locations", "count"]).optional(),
};

const tileFields = {
  parameter: z.union([z.number().int(), safeText]).optional(),
  location: z.array(z.number().int()).max(64).optional(),
  lastUpdatedFrom: safeDate.optional(),
  lastUpdatedTo: safeDate.optional(),
  isMobile: z.boolean().optional(),
  project: z.number().int().optional(),
  isAnalysis: z.boolean().optional(),
};

const sourcesV2Fields = {
  ...paging,
  sourceName: safeTextArray.optional(),
  sourceId: z.array(z.number().int()).max(64).optional(),
  sourceSlug: safeTextArray.optional(),
  order_by: z.enum(["sourceName", "firstUpdated", "lastUpdated"]).optional(),
};

const projectFields = {
  ...paging,
  ...countryFields,
  ...parameterFields,
  project: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
  order_by: z.enum(["id", "name", "subtitle", "firstUpdated", "lastUpdated"]).optional(),
  isMobile: z.boolean().optional(),
  isAnalysis: z.boolean().optional(),
  entity: safeText.optional(),
  sensorType: safeText.optional(),
  sourceName: safeTextArray.optional(),
};

const averagesFields = {
  ...paging,
  ...countryFields,
  date_from: safeDate.optional(),
  date_to: safeDate.optional(),
  parameter_id: z.number().int().optional(),
  parameter: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
  unit: safeTextArray.optional(),
  project_id: z.number().int().optional(),
  project: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
  spatial: z.enum(["country", "location", "project", "total"]),
  temporal: z.enum(["day", "month", "year", "moy", "dow", "hour", "hod"]),
  location: safeTextArray.optional(),
  group: z.boolean().optional(),
};

const PATH_PARAMS: Record<string, z.ZodTypeAny> = {
  country_id: z.string().length(2),
  location_id: pathInt,
  project_id: pathInt,
  slug: safeText,
  z: tileInt,
  x: tileInt,
  y: tileInt,
};

/** Query fields relevant to a path, chosen by shape rather than by hand. */
function queryFields(path: string): Record<string, z.ZodTypeAny> {
  if (path.includes("/tiles/")) {
    if (!path.endsWith(".pbf")) {
      return {};
    }
    return path.includes("/mobile/")
      ? { ...tileFields, dateFrom: safeDate, dateTo: safeDate }
      : { ...tileFields };
  }
  if (path.endsWith("/cities")) {
    return {
      ...paging,
      ...countryFields,
      ...cityFields,
      order_by: z.enum(["city", "country", "firstUpdated", "lastUpdated"]).optional(),
      entity: safeText.optional(),
    };
  }
  if (path === "/v1/countries" || path === "/v2/countries") {
    return {
      ...paging,
      ...countryFields,
      order_by: z.enum(["country", "firstUpdated", "lastUpdated", "locations", "count"]).optional(),
    };
  }
  if (path.includes("/countries/")) {
    return countryByIdFields;
  }
  if (path.includes("/latest") || path.endsWith("/locations") || path.includes("/locations/")) {
    if (path.includes("/tiles/")) {
      return {};
    }
    return path.includes("/locations/") ? { ...latestFields } : { ...latestFields, location_id: z.number().int().optional() };
  }
  if (path.endsWith("/measurements")) {
    return measurementsFields;
  }
  if (path.endsWith("/parameters")) {
    return parametersFields;
  }
  if (path === "/v1/sources") {
    return { ...paging, name: safeText.optional(), order_by: z.enum(["name"]).optional() };
  }
  if (path === "/v2/sources") {
    return sourcesV2Fields;
  }
  if (path.endsWith("/averages")) {
    return averagesFields;
  }
  if (path === "/v2/projects") {
    return { ...projectFields, project_id: z.number().int().optional() };
  }
  if (path.includes("/projects/")) {
    return projectFields;
  }
  return {};
}

/** Build a strict Zod schema from a route's path parameters and query fields. */
function buildSchema(route: Route): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...queryFields(route.path) };
  for (const param of route.params) {
    shape[param] = PATH_PARAMS[param] ?? safeText;
  }
  return z.object(shape).strict();
}

const NAME_OVERRIDES: Record<string, string> = {
  "/ping": "ping",
  "/v1/countries/{country_id}": "get_country_v1",
  "/v2/countries/{country_id}": "get_country_v2",
  "/v2/locations/tiles/{z}/{x}/{y}.pbf": "get_tile",
  "/v2/summary": "get_summary",
  "/v1/measurements": "list_measurements_v1",
  "/v2/cities": "list_cities_v2",
};

/** Reject oversized / deeply nested / prototype-polluting MCP inputs. */
export function sanitizeMcpInput(input: unknown): { ok: true; value: unknown } | { ok: false; reason: string } {
  let serialized: string;
  try {
    serialized = JSON.stringify(input ?? {}) ?? "";
  } catch {
    return { ok: false, reason: "Input is not serializable" };
  }
  if (serialized.length > MAX_INPUT_BYTES) {
    return { ok: false, reason: `Input exceeds ${MAX_INPUT_BYTES} bytes` };
  }
  let depth = 0;
  let maxDepth = 0;
  let inString = false;
  let escaped = false;
  for (const char of serialized) {
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      depth += 1;
      maxDepth = Math.max(maxDepth, depth);
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  if (maxDepth > MAX_INPUT_DEPTH) {
    return { ok: false, reason: `Input nesting exceeds ${MAX_INPUT_DEPTH} levels` };
  }
  const clean = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(clean);
    }
    if (value && typeof value === "object") {
      const source = value as Record<string, unknown>;
      const target: Record<string, unknown> = {};
      for (const key of Object.keys(source)) {
        if (!BLOCKED.has(key)) {
          target[key] = clean(source[key]);
        }
      }
      return target;
    }
    return value;
  };
  return { ok: true, value: clean(input ?? {}) };
}

function textResult(data: unknown): McpToolResult {
  if (data instanceof ArrayBuffer) {
    const summary = { byteLength: data.byteLength, encoding: "protobuf" };
    return { content: [{ type: "text", text: JSON.stringify(summary) }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: text.slice(0, MAX_INPUT_BYTES) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OpenAQClient): readonly McpTool[] {
  return ROUTE_TABLE.map((route) => {
    const inputSchema = buildSchema(route);
    return {
      name: NAME_OVERRIDES[route.path] ?? route.operationId,
      description: `OpenAQ operation ${route.method} ${route.path}.`,
      method: route.method,
      path: route.path,
      operationId: route.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const sanitized = sanitizeMcpInput(input);
        if (!sanitized.ok) {
          return errorResult(new Error(sanitized.reason));
        }
        const parsed = inputSchema.safeParse(sanitized.value);
        if (!parsed.success) {
          const issues = parsed.error.issues
            .slice(0, 16)
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; ");
          return errorResult(new Error(issues));
        }
        const data = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, PathValue> = {};
        const query: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(data)) {
          if (route.params.includes(key)) {
            pathParams[key] = value as PathValue;
          } else {
            query[key] = value;
          }
        }
        try {
          return textResult(await client.call(route.route, { pathParams, query }));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpenAQClient): McpServer {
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
        return {
          content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }],
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpenAQClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpenAQClient());

export type { ClientOptions };
