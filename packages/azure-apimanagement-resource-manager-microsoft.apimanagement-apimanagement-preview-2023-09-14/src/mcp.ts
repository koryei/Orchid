/**
 * Semantic MCP server for the Azure API Management connectivity API.
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  createClient,
  type ApiManagementClient,
  type ClientConfig,
  type ConnectivityCheckRequest,
  type ConnectivityCheckResponse,
} from "./client";

export const ConnectivityCheckRequestSchema = z
  .object({
    source: z
      .object({
        region: z.string().min(1).optional(),
        instance: z.number().int().min(0).optional(),
      })
      .strict()
      .optional(),
    destination: z
      .object({
        address: z.string().min(1),
        port: z.number().int().min(1).max(65535),
      })
      .strict(),
    protocol: z.enum(["TCP", "HTTP", "HTTPS"]).optional(),
    protocolConfiguration: z.record(z.unknown()).optional(),
    preferredIPVersion: z.enum(["IPv4", "IPv6"]).optional(),
  })
  .strict();

export const ConnectivityCheckInputSchema = z
  .object({
    subscriptionId: z.string().min(1),
    resourceGroupName: z.string().min(1),
    serviceName: z.string().min(1),
    body: ConnectivityCheckRequestSchema,
    timeoutMs: z.number().int().positive().optional(),
  })
  .strict();

export type ConnectivityCheckInput = z.infer<typeof ConnectivityCheckInputSchema>;

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: ConnectivityCheckResponse;
  isError: boolean;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  handler: (input: never, client?: ApiManagementClient) => Promise<McpToolResult>;
}

function toResult(payload: ConnectivityCheckResponse): McpToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
    structuredContent: payload,
    isError: false,
  };
}

function toErrorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return {
    content: [{ type: "text", text: message }],
    structuredContent: { connectionStatus: "Failed", error: { message } },
    isError: true,
  };
}

const CONNECTIVITY_CHECK_ENDPOINT = SDK_ENDPOINTS[0];

export interface ConnectivityCheckTool extends Omit<McpTool, "inputSchema" | "handler"> {
  inputSchema: typeof ConnectivityCheckInputSchema;
  handler: (input: ConnectivityCheckInput, client?: ApiManagementClient) => Promise<McpToolResult>;
}

export const performConnectivityCheckAsyncTool: ConnectivityCheckTool = {
  name: "perform_connectivity_check_async",
  description:
    "Performs a connectivity check between an API Management service and a destination, returning hop metrics and the errors encountered while establishing the connection.",
  method: CONNECTIVITY_CHECK_ENDPOINT.method,
  path: CONNECTIVITY_CHECK_ENDPOINT.path,
  operationId: CONNECTIVITY_CHECK_ENDPOINT.operationId,
  inputSchema: ConnectivityCheckInputSchema,
  handler: async (input: ConnectivityCheckInput, client?: ApiManagementClient): Promise<McpToolResult> => {
    const sdk = client ?? createClient();
    try {
      const payload = await sdk.performConnectivityCheckAsync(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          body: input.body as ConnectivityCheckRequest,
        },
        input.timeoutMs === undefined ? undefined : { timeoutMs: input.timeoutMs }
      );
      return toResult(payload);
    } catch (error) {
      return toErrorResult(error);
    }
  },
};

export interface ToolManifestEntry {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  handler: (input: unknown, client?: ApiManagementClient) => Promise<McpToolResult>;
}

export const MCP_TOOLS: readonly ToolManifestEntry[] = [
  performConnectivityCheckAsyncTool as unknown as ToolManifestEntry,
];

export function getTool(name: string): ToolManifestEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown, config: ClientConfig = {}): Promise<McpToolResult> {
  const tool = getTool(name);
  if (!tool) throw new Error(`unknown MCP tool "${name}"`);
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    return toErrorResult(new Error(`invalid input for tool "${name}": ${parsed.error.message}`));
  }
  return tool.handler(parsed.data, createClient(config));
}

export const MCP_SERVER_INFO = {
  name: "azure-apimanagement-connectivity",
  version: "1.0.0",
  transport: "stdio",
} as const;
