/**
 * Semantic MCP server for the Azure API Management connectivity check surface.
 *
 * Every tool carries a strict Zod input schema plus an executable handler that
 * is wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  createClient,
  SDK_ENDPOINTS,
  type Client,
  type ClientConfig,
  type ConnectivityCheckRequest,
  type ConnectivityCheckResponse,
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

const httpConfigurationSchema = z
  .object({
    method: z.enum(["GET", "POST"]).optional().describe("HTTP method used for the check."),
    path: z.string().optional().describe("Relative path appended to the destination address."),
    headers: z.record(z.string()).optional().describe("Request headers sent to the destination."),
    body: z.record(z.string()).optional().describe("Request body sent to the destination."),
    validStatusCodes: z
      .array(z.number().int())
      .optional()
      .describe("Status codes considered successful."),
  })
  .strict();

const protocolConfigurationSchema = z
  .object({
    http: httpConfigurationSchema.optional().describe("HTTP specific configuration."),
    tcp: z
      .object({ connectTimeout: z.number().int().min(1).optional() })
      .strict()
      .optional()
      .describe("TCP specific configuration."),
    tls: z
      .object({
        validServerCertificateNames: z.array(z.string()).optional(),
        ignoreServerCertificateChain: z.boolean().optional(),
      })
      .strict()
      .optional()
      .describe("TLS specific configuration."),
  })
  .strict();

const connectivityCheckRequestSchema = z
  .object({
    source: z
      .object({
        region: z.string().optional(),
        instance: z.number().int().optional(),
        serviceTag: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Source of the connectivity check."),
    destination: z
      .object({
        address: z.string().min(1).describe("Destination address or host name."),
        port: z.number().int().min(0).max(65535).describe("Destination port."),
      })
      .strict()
      .describe("Destination of the connectivity check."),
    protocol: z
      .enum(["TCP", "HTTP", "HTTPS", "HTTP2"])
      .optional()
      .describe("Protocol used for the check."),
    protocolConfiguration: protocolConfigurationSchema
      .optional()
      .describe("Protocol specific configuration."),
    preferredIPVersion: z.enum(["IPv4", "IPv6"]).optional(),
  })
  .strict();

const performConnectivityCheckSchema = z
  .object({
    path: z
      .object({
        subscriptionId: z.union([z.string(), z.number()]).describe("Subscription identifier."),
        resourceGroupName: z
          .union([z.string(), z.number()])
          .describe("Resource group name."),
        serviceName: z
          .union([z.string(), z.number()])
          .describe("API Management service name."),
      })
      .strict()
      .describe("Path parameters for the operation."),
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
    headers: z
      .object({})
      .strict()
      .optional()
      .describe("Optional header parameters."),
    body: connectivityCheckRequestSchema.describe("Connectivity check request parameters."),
  })
  .strict();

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

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const SCHEMAS: Record<OperationId, z.ZodTypeAny> = {
  PerformConnectivityCheckAsync: performConnectivityCheckSchema,
};

const DESCRIPTIONS: Record<OperationId, string> = {
  PerformConnectivityCheckAsync:
    "Performs a connectivity check between the API Management service and a given destination, returning connection metrics and any errors encountered while establishing the connection.",
};

interface ParsedInput {
  path: Record<string, string | number>;
  query?: Record<string, unknown>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const operationId = endpoint.operationId as OperationId;
    const schema = SCHEMAS[operationId];
    return {
      name: `apimanagement_${snake(operationId)}`,
      description: DESCRIPTIONS[operationId],
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as ParsedInput;
        return client.dispatch(operationId, {
          path: parsed.path,
          query: toQuery(parsed.query),
          headers: parsed.headers,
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

export type ConnectivityCheckToolResult = SdkResponse<ConnectivityCheckResponse>;
export type ConnectivityCheckToolInput = z.infer<typeof performConnectivityCheckSchema>;
export type ConnectivityCheckToolPayload = ConnectivityCheckRequest;
