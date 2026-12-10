/**
 * Semantic MCP server for the Azure HDInsight "applications" surface.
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

const API_VERSION_VALUES = ["2018-06-01-preview"] as const;

const OPERATION_DESCRIPTIONS: Record<string, string> = {
  Applications_ListByCluster: "Lists all of the applications for the HDInsight cluster.",
  Applications_Delete: "Deletes the specified application on the HDInsight cluster.",
  Applications_Get: "Gets properties of the specified application.",
  Applications_Create: "Creates applications for the HDInsight cluster.",
};

const BODY_OPERATION_IDS = new Set<string>(["Applications_Create"]);

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const PATH_PARAM_DESCRIPTIONS: Record<string, string> = {
  subscriptionId:
    "The subscription credentials which uniquely identify the Microsoft Azure subscription.",
  resourceGroupName: "The name of the resource group.",
  clusterName: "The name of the HDInsight cluster.",
  applicationName: "The constant value for the application name.",
};

const applicationBodySchema = z
  .object({
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        applicationType: z.string().optional(),
        computeProfile: z
          .object({
            roles: z
              .array(
                z
                  .object({
                    name: z.string().optional(),
                    targetInstanceCount: z.number().int().optional(),
                    hardwareProfile: z.object({ vmSize: z.string().optional() }).optional(),
                    minInstanceCount: z.number().int().optional(),
                  })
                  .passthrough()
              )
              .optional(),
          })
          .passthrough()
          .optional(),
        installScriptActions: z
          .array(
            z.object({
              name: z.string(),
              uri: z.string(),
              roles: z.array(z.string()),
              parameters: z.string().optional(),
            })
          )
          .optional(),
        uninstallScriptActions: z
          .array(
            z.object({
              name: z.string(),
              uri: z.string(),
              roles: z.array(z.string()),
              parameters: z.string().optional(),
            })
          )
          .optional(),
        httpsEndpoints: z
          .array(
            z
              .object({
                accessModes: z.array(z.string()).optional(),
                destinationPort: z.number().int().optional(),
                disableGatewayAuth: z.boolean().optional(),
                location: z.string().optional(),
                publicPort: z.number().int().optional(),
                subDomainSuffix: z.string().optional(),
              })
              .passthrough()
          )
          .optional(),
        sshEndpoints: z
          .array(
            z
              .object({
                destinationPort: z.number().int().optional(),
                location: z.string().optional(),
                publicPort: z.number().int().optional(),
              })
              .passthrough()
          )
          .optional(),
        marketplaceIdentifier: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const buildSchema = (template: string, hasBody: boolean): z.ZodTypeAny => {
  const pathShape: z.ZodRawShape = {};
  for (const name of templateParamNames(template)) {
    pathShape[name] = z
      .string()
      .min(1)
      .describe(PATH_PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}`);
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z
      .object({
        apiVersion: z
          .enum(API_VERSION_VALUES)
          .optional()
          .describe("The HDInsight client API Version."),
      })
      .strict()
      .optional()
      .describe("Optional query parameters."),
    headers: z
      .object({
        "If-Match": z
          .string()
          .optional()
          .describe("ETag for optimistic concurrency control."),
      })
      .strict()
      .optional()
      .describe("Optional header parameters."),
  };
  if (hasBody) {
    shape.body = applicationBodySchema.describe("The application create request.");
  }
  return z.object(shape).strict();
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  const apiVersion = query.apiVersion;
  if (apiVersion !== undefined && apiVersion !== null) out["api-version"] = String(apiVersion);
  return out;
};

const toHeaders = (
  headers: Record<string, string | undefined> | undefined
): Record<string, string | undefined> | undefined => {
  if (!headers) return undefined;
  const out: Record<string, string | undefined> = {};
  for (const key of Object.keys(headers)) {
    const value = headers[key];
    if (value !== undefined) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
};

interface ParsedToolInput {
  path: Record<string, string | number>;
  query?: Record<string, unknown>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.path, BODY_OPERATION_IDS.has(endpoint.operationId));
    const description = OPERATION_DESCRIPTIONS[endpoint.operationId] ?? endpoint.operationId;
    return {
      name: `hdinsight_${snake(endpoint.operationId)}`,
      description: `${description} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as ParsedToolInput;
        return client.call(endpoint.operationId as OperationId, {
          path: parsed.path,
          query: toQuery(parsed.query),
          headers: toHeaders(parsed.headers),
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
