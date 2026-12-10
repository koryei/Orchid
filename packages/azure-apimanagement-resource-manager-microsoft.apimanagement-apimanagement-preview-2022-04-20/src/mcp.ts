/**
 * Semantic MCP server for the Azure API Management policy fragments surface.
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

interface OperationMeta {
  query?: string[];
  ifMatch?: "required" | "optional";
  body?: boolean;
}

const OPERATION_META: Record<string, OperationMeta> = {
  PolicyFragment_ListByService: {
    query: ["$filter", "$orderby", "$top", "$skip", "api-version"],
  },
  PolicyFragment_GetEntityTag: { query: ["api-version"] },
  PolicyFragment_Get: { query: ["format", "api-version"] },
  PolicyFragment_CreateOrUpdate: {
    query: ["api-version"],
    ifMatch: "optional",
    body: true,
  },
  PolicyFragment_Delete: { query: ["api-version"], ifMatch: "required" },
  PolicyFragment_ListReferences: { query: ["$top", "$skip", "api-version"] },
};

/** Query key used in the schema shape for each OpenAPI query parameter. */
const QUERY_SCHEMA_KEY: Record<string, string> = {
  $filter: "filter",
  $orderby: "orderby",
  $top: "top",
  $skip: "skip",
  format: "format",
  "api-version": "apiVersion",
};

const QUERY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  $filter: z
    .string()
    .describe("OData filter expression over name, description and value fields."),
  $orderby: z.string().describe("OData order by query option."),
  $top: z.number().int().min(1).describe("Number of records to return."),
  $skip: z.number().int().min(0).describe("Number of records to skip."),
  format: z.string().describe("Format of the policy fragment content: xml or rawxml."),
  "api-version": z.string().describe("Version of the API to be used with the client request."),
};

const policyFragmentContract = z
  .object({
    properties: z
      .object({
        description: z.string().optional().describe("Policy fragment description."),
        format: z.string().optional().describe("Format of the policy fragment content."),
        value: z.string().describe("Contents of the policy fragment."),
      })
      .strict()
      .describe("Policy fragment properties."),
  })
  .strict()
  .describe("Policy fragment contract payload.");

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const buildSchema = (template: string, meta: OperationMeta): z.ZodTypeAny => {
  const pathShape: z.ZodRawShape = {};
  for (const name of templateParamNames(template)) {
    pathShape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter ${name}.`);
  }
  const queryShape: z.ZodRawShape = {};
  for (const name of meta.query ?? []) {
    const base = QUERY_SCHEMAS[name] ?? z.string();
    queryShape[QUERY_SCHEMA_KEY[name] ?? name] = base
      .optional()
      .describe(`Optional query parameter ${name}.`);
  }
  const headerShape: z.ZodRawShape = {};
  if (meta.ifMatch === "required") {
    headerShape.ifMatch = z
      .string()
      .min(1)
      .describe("ETag of the entity, required for conditional requests.");
  } else if (meta.ifMatch === "optional") {
    headerShape.ifMatch = z
      .string()
      .optional()
      .describe("ETag of the entity, optional for conditional requests.");
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z.object(queryShape).strict().optional().describe("Optional query parameters."),
    headers: z.object(headerShape).strict().optional().describe("Optional header parameters."),
    body: meta.body
      ? policyFragmentContract
      : z.unknown().optional().describe("Unused for this operation."),
  };
  return z.object(shape).strict();
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    const name =
      Object.keys(QUERY_SCHEMA_KEY).find((candidate) => QUERY_SCHEMA_KEY[candidate] === key) ?? key;
    if (typeof value === "boolean" || typeof value === "number") {
      out[name] = value;
    } else if (Array.isArray(value)) {
      out[name] = value.map((item) => String(item));
    } else {
      out[name] = String(value);
    }
  }
  return out;
};

const toHeaders = (
  headers: Record<string, string | undefined> | undefined
): Record<string, string | undefined> => {
  const out: Record<string, string | undefined> = {};
  if (!headers) return out;
  if (headers.ifMatch !== undefined) out["If-Match"] = headers.ifMatch;
  return out;
};

interface ParsedToolInput {
  path: Record<string, string | number>;
  query?: Record<string, unknown>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const meta = OPERATION_META[endpoint.operationId] ?? {};
    const schema = buildSchema(endpoint.path, meta);
    return {
      name: `apimanagement_${snake(endpoint.operationId)}`,
      description:
        `Semantic MCP tool for ${endpoint.operationId}: performs ` +
        `${endpoint.method} ${endpoint.path} against Azure API Management.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as ParsedToolInput;
        const options = {
          path: parsed.path,
          query: toQuery(parsed.query),
          headers: toHeaders(parsed.headers),
        };
        if (meta.body) {
          return client.call(endpoint.operationId as OperationId, {
            ...options,
            body: parsed.body,
          });
        }
        return client.call(endpoint.operationId as OperationId, options);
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
