/**
 * Semantic MCP server for the Azure SQL "instancePools" surface.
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

const PATH_PARAM_NAMES = ["subscriptionId", "resourceGroupName", "instancePoolName"] as const;

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const snake = (value: string): string =>
  value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();

const toolName = (operationId: string): string =>
  `sql_instance_pools_${snake(operationId.replace(/^InstancePools_/, ""))}`;

const describe = (operationId: string, method: string, path: string): string =>
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against Azure SQL instance pools.`;

const skuSchema = z
  .object({
    name: z.string().describe("The name of the SKU, typically a letter plus a number code."),
    tier: z.string().optional().describe("The tier or edition of the SKU."),
    family: z.string().optional().describe("The hardware generation of the SKU."),
    capacity: z.number().int().optional().describe("Capacity of the particular SKU."),
    size: z.string().optional().describe("Size of the particular SKU."),
  })
  .strict();

const instancePoolPropertiesSchema = z
  .object({
    subnetId: z.string().describe("Resource ID of the subnet to place this instance pool in."),
    vCores: z.number().int().describe("Count of vCores belonging to this instance pool."),
    licenseType: z
      .enum(["LicenseIncluded", "BasePrice"])
      .describe("The license type: LicenseIncluded or BasePrice."),
  })
  .strict();

const instancePoolSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    sku: skuSchema.optional().describe("An ARM Resource SKU."),
    properties: instancePoolPropertiesSchema
      .optional()
      .describe("Properties of the instance pool."),
  })
  .strict();

const instancePoolUpdateSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const BODY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  InstancePools_CreateOrUpdate: instancePoolSchema,
  InstancePools_Update: instancePoolUpdateSchema,
};

const buildSchema = (template: string, bodySchema: z.ZodTypeAny | undefined): z.ZodTypeAny => {
  const pathNames = new Set(templateParamNames(template));
  const pathShape: z.ZodRawShape = {};
  for (const name of PATH_PARAM_NAMES) {
    if (!pathNames.has(name)) continue;
    pathShape[name] = z
      .union([z.string(), z.number()])
      .describe(`Path parameter ${name} for the instance pool resource.`);
  }
  const shape: z.ZodRawShape = {
    path: z
      .object(pathShape)
      .strict()
      .describe("Path parameters substituted into the request URL template."),
    query: z
      .object({
        apiVersion: z
          .string()
          .optional()
          .describe("Version of the API to be used with the client request."),
      })
      .strict()
      .optional()
      .describe("Optional query parameters."),
  };
  if (bodySchema) {
    shape.body = bodySchema.describe("Required JSON request body.");
  }
  return z.object(shape).strict();
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    if (key === "apiVersion") {
      out["api-version"] = String(value);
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
  body?: unknown;
}

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.path, BODY_SCHEMAS[endpoint.operationId]);
    return {
      name: toolName(endpoint.operationId),
      description: describe(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as ParsedToolInput;
        return client.call(endpoint.operationId as OperationId, {
          path: parsed.path,
          query: toQuery(parsed.query),
          body: parsed.body,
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
