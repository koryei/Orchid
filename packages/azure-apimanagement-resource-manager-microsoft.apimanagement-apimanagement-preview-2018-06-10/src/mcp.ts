/**
 * Semantic MCP server for the Azure API Management analytics reports surface.
 *
 * Every tool carries a strict Zod input schema and an executable handler that
 * is wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  createClient,
  SDK_ENDPOINTS,
  type Client,
  type ClientConfig,
  type OperationId,
  type QueryParams,
  type SdkResponse,
} from "./client";

export interface ToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown) => Promise<SdkResponse>;
}

type FilterMode = "required" | "optional" | "none";

interface OperationShape {
  filter: FilterMode;
  interval?: boolean;
}

const OPERATION_SHAPES: Record<string, OperationShape> = {
  Reports_ListByApi: { filter: "required" },
  Reports_ListByUser: { filter: "required" },
  Reports_ListByOperation: { filter: "required" },
  Reports_ListByProduct: { filter: "required" },
  Reports_ListByGeo: { filter: "optional" },
  Reports_ListBySubscription: { filter: "optional" },
  Reports_ListByTime: { filter: "optional", interval: true },
  Reports_ListByRequest: { filter: "required" },
};

const DESCRIPTIONS: Record<string, string> = {
  Reports_ListByApi: "Lists report records by API.",
  Reports_ListByUser: "Lists report records by User.",
  Reports_ListByOperation: "Lists report records by API Operations.",
  Reports_ListByProduct: "Lists report records by Product.",
  Reports_ListByGeo: "Lists report records by geography.",
  Reports_ListBySubscription: "Lists report records by subscription.",
  Reports_ListByTime: "Lists report records by Time.",
  Reports_ListByRequest: "Lists report records by Request.",
};

const PATH_PARAM_NAMES = ["subscriptionId", "resourceGroupName", "serviceName"] as const;

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const buildSchema = (template: string, shape: OperationShape): z.ZodTypeAny => {
  const pathNames = new Set(templateParamNames(template));
  const pathShape: z.ZodRawShape = {};
  for (const name of PATH_PARAM_NAMES) {
    if (!pathNames.has(name)) continue;
    pathShape[name] = z
      .union([z.string(), z.number()])
      .describe(`Path parameter ${name} for the Azure resource.`);
  }

  const queryShape: z.ZodRawShape = {
    apiVersion: z
      .string()
      .optional()
      .describe("Version of the API to be used with the client request."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  };
  if (shape.filter === "required") {
    queryShape.filter = z
      .string()
      .min(1)
      .describe("OData filter applied to the report records (required).");
  } else if (shape.filter === "optional") {
    queryShape.filter = z
      .string()
      .optional()
      .describe("OData filter applied to the report records.");
  }
  if (shape.interval) {
    queryShape.interval = z
      .string()
      .min(1)
      .describe(
        "By time interval in ISO 8601 duration format; must be a non-zero multiple of 15 minutes."
      );
  }

  const queryObject = z.object(queryShape).strict();
  const queryRequired = shape.filter === "required" || shape.interval === true;

  return z
    .object({
      path: z.object(pathShape).strict().describe("Path parameters for the operation."),
      query: queryRequired
        ? queryObject.describe("Query parameters for the operation (required by the spec).")
        : queryObject.optional().describe("Optional query parameters."),
      headers: z
        .object({
          "If-Match": z
            .string()
            .optional()
            .describe("ETag of the Entity used for conditional requests."),
        })
        .strict()
        .optional()
        .describe("Optional header parameters."),
    })
    .strict();
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    if (key === "apiVersion") {
      out["api-version"] = String(value);
    } else if (key === "filter") {
      out["$filter"] = String(value);
    } else if (key === "top") {
      out["$top"] = Number(value);
    } else if (key === "skip") {
      out["$skip"] = Number(value);
    } else if (typeof value === "boolean" || typeof value === "number") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) => String(item));
    } else {
      out[key] = String(value);
    }
  }
  return out;
};

interface ParsedToolInput {
  path: Record<string, string | number>;
  query?: Record<string, unknown>;
  headers?: Record<string, string | undefined>;
}

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const shape = OPERATION_SHAPES[endpoint.operationId] ?? { filter: "none" };
    const schema = buildSchema(endpoint.path, shape);
    const summary =
      DESCRIPTIONS[endpoint.operationId] ?? `Report records for ${endpoint.operationId}.`;
    return {
      name: `apimanagement_${snake(endpoint.operationId)}`,
      description: `${summary} Performs ${endpoint.method} ${endpoint.path} against Azure API Management.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as ParsedToolInput;
        return client.call(endpoint.operationId as OperationId, {
          path: parsed.path,
          query: toQuery(parsed.query),
          headers: parsed.headers,
        });
      },
    };
  });
}

export interface McpServer {
  tools: ToolDefinition[];
  client: Client;
  listTools: () => { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool: (name: string, input: unknown) => Promise<SdkResponse>;
}

export function createMcpServer(config: ClientConfig = {}): McpServer {
  const client = createClient(config);
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
  return {
    tools,
    client,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name: string, input: unknown): Promise<SdkResponse> => {
      const tool = byName.get(name);
      if (!tool) throw new Error(`Unknown MCP tool "${name}"`);
      return tool.handler(input);
    },
  };
}

export const MCP_TOOLS: ToolDefinition[] = createMcpTools(createClient());
export const MCP_TOOL_NAMES: string[] = MCP_TOOLS.map((tool) => tool.name);
