/**
 * Semantic MCP server for the Azure HDInsight Management "operations" surface.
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

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const DESCRIPTIONS: Record<string, string> = {
  Operations_List: "Lists all of the available HDInsight REST API operations.",
};

const PATH_PARAM_DESCRIPTIONS: Record<string, string> = {
  subscriptionId:
    "Subscription credentials which uniquely identify Microsoft Azure subscription.",
  resourceGroupName: "The name of the resource group.",
  clusterName: "The name of the HDInsight cluster.",
};

const OPERATION_SUMMARY: Record<string, string> = {
  Operations_List: "list all available HDInsight REST API operations",
};

const describe = (operationId: string, method: string, path: string): string =>
  DESCRIPTIONS[operationId] ??
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against Azure HDInsight.`;

const buildSchema = (template: string): z.ZodTypeAny => {
  const pathShape: z.ZodRawShape = {};
  for (const name of templateParamNames(template)) {
    pathShape[name] = z
      .string()
      .min(1)
      .describe(PATH_PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}`);
  }
  const queryShape: z.ZodRawShape = {
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("The HDInsight client API Version."),
  };
  return z
    .object({
      path: z.object(pathShape).strict().optional().describe("Path parameters for the operation."),
      query: z.object(queryShape).strict().optional().describe("Optional query parameters."),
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

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.path);
    return {
      name: `hdinsight_${snake(endpoint.operationId)}`,
      description: describe(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as {
          path?: Record<string, string>;
          query?: Record<string, unknown>;
        };
        return client.call(endpoint.operationId as OperationId, {
          path: parsed.path,
          query: toQuery(parsed.query),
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
export const MCP_TOOL_SUMMARIES: Record<string, string> = Object.fromEntries(
  MCP_TOOLS.map((tool) => [tool.name, OPERATION_SUMMARY[tool.operationId] ?? tool.description])
);
