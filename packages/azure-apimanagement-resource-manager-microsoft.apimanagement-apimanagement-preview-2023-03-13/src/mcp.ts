/**
 * Semantic MCP server for Azure API Management connectivity checks.
 * Every MCP tool maps 1:1 to an SDK endpoint with a strict Zod input schema
 * and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  SDK_ENDPOINTS,
  type ApiManagementConfig,
  type SdkResponse,
} from "./client";

const connectivityCheckRequestSchema = z
  .object({
    source: z
      .object({
        region: z.string().optional(),
        resourceId: z.string().optional(),
        serviceTag: z.string().optional(),
      })
      .strict()
      .optional(),
    destination: z
      .object({
        address: z.string().optional(),
        port: z.number().int().min(0).max(65535).optional(),
      })
      .strict()
      .optional(),
    protocol: z.enum(["tcp", "http", "https"]).optional(),
    protocolConfiguration: z
      .object({
        httpConfiguration: z
          .object({
            method: z.string().optional(),
            path: z.string().optional(),
            headers: z.record(z.string()).optional(),
            body: z.string().optional(),
            validStatusCodes: z.array(z.number().int()).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    preferredIpVersion: z.enum(["IPv4", "IPv6"]).optional(),
  })
  .strict();

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType;
  handler: (input: Record<string, unknown>, config?: ApiManagementConfig) => Promise<unknown>;
}

function asSdkResponse(response: SdkResponse): Record<string, unknown> {
  return { status: response.status, data: response.data };
}

export const MCP_TOOLS: McpTool[] = [
  {
    name: "perform_connectivity_check",
    description:
      "Performs a connectivity check between an API Management service and a destination, returning hop metrics and connection issues.",
    method: "POST",
    path: SDK_ENDPOINTS[0]!.path,
    inputSchema: z
      .object({
        subscriptionId: z.string().min(1),
        resourceGroupName: z.string().min(1),
        serviceName: z.string().min(1),
        body: connectivityCheckRequestSchema,
      })
      .strict(),
    handler: async (input, config) => {
      const args = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serviceName: string;
        body: z.infer<typeof connectivityCheckRequestSchema>;
      };
      const client = new ApiManagementClient(config ?? {});
      const response = await client.performConnectivityCheck(args);
      return asSdkResponse(response);
    },
  },
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  input: Record<string, unknown>,
  config?: ApiManagementConfig
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(`invalid input for MCP tool ${name}: ${parsed.error.message}`);
  }
  return tool.handler(parsed.data as Record<string, unknown>, config);
}
