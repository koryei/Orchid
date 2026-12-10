/**
 * Semantic MCP server for the Azure HDInsight "configurations" surface.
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

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const clusterName = z.string().min(1).describe("The name of the HDInsight cluster.");
const configurationName = z
  .string()
  .min(1)
  .describe("The name of the cluster configuration, for example core-site or gateway.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("The HDInsight client API version; defaults to 2018-06-01-preview.");

const clusterConfiguration = z
  .record(z.string())
  .describe("The cluster configuration object: a flat map of setting name to string value.");

const listSchema = z
  .object({
    path: z.object({ subscriptionId, resourceGroupName, clusterName }).strict(),
    query: z.object({ apiVersion }).strict().optional(),
  })
  .strict();

const getSchema = z
  .object({
    path: z.object({ subscriptionId, resourceGroupName, clusterName, configurationName }).strict(),
    query: z.object({ apiVersion }).strict().optional(),
  })
  .strict();

const updateSchema = z
  .object({
    path: z.object({ subscriptionId, resourceGroupName, clusterName, configurationName }).strict(),
    query: z.object({ apiVersion }).strict().optional(),
    body: clusterConfiguration,
  })
  .strict();

interface ToolSpec {
  name: string;
  description: string;
  operationId: OperationId;
  inputSchema: z.ZodTypeAny;
}

const TOOL_SPECS: ToolSpec[] = [
  {
    name: "hdinsight_configurations_list",
    description:
      "Gets all configuration information for an HDInsight cluster (POST /configurations).",
    operationId: "Configurations_List",
    inputSchema: listSchema,
  },
  {
    name: "hdinsight_configurations_get",
    description:
      "Gets the configuration object for the specified cluster and configuration name (GET /configurations/{configurationName}).",
    operationId: "Configurations_Get",
    inputSchema: getSchema,
  },
  {
    name: "hdinsight_configurations_update",
    description:
      "Configures the HTTP settings on the specified cluster (POST /configurations/{configurationName}).",
    operationId: "Configurations_Update",
    inputSchema: updateSchema,
  },
];

const endpointByOperation = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry] as const));

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    out[key === "apiVersion" ? "api-version" : key] = String(value);
  }
  return out;
};

export function createMcpTools(client: Client): ToolDefinition[] {
  return TOOL_SPECS.map((spec) => {
    const endpoint = endpointByOperation.get(spec.operationId);
    if (!endpoint) throw new Error(`Unknown SDK operation "${spec.operationId}"`);
    const schema = spec.inputSchema;
    return {
      name: spec.name,
      description: spec.description,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as {
          path: Record<string, string | number>;
          query?: Record<string, unknown>;
          body?: unknown;
        };
        return client.call(spec.operationId, {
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
