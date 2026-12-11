/**
 * Semantic MCP server for the Azure API Management Gateway API.
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  SDK_ENDPOINTS,
  type ApiResponse,
  type EndpointDef,
  type HttpMethod,
} from "./client";

const pathParamValue = z.union([z.string(), z.number()]);

export const ToolInputSchema = z.object({
  pathParams: z.record(z.string(), pathParamValue).describe("Values for the {placeholders} of the operation path"),
  query: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters such as $filter, $top or $skip"),
  body: z.unknown().optional().describe("JSON request body for write operations"),
  headers: z.record(z.string(), z.string()).optional().describe("Extra request headers such as If-Match"),
});

export type ToolInput = z.infer<typeof ToolInputSchema>;

export interface McpTool {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  inputSchema: typeof ToolInputSchema;
  handler: (input: ToolInput, client: ApiManagementClient) => Promise<ApiResponse<unknown>>;
}

const DESCRIPTIONS: Record<string, string> = {
  Gateway_ListByService: "Lists a collection of gateways registered with the API Management service instance.",
  Gateway_GetEntityTag: "Gets the entity state (ETag) version of the gateway specified by its identifier.",
  Gateway_Get: "Gets the details of the gateway specified by its identifier.",
  Gateway_CreateOrUpdate: "Creates or updates a gateway to be used in the API Management instance.",
  Gateway_Update: "Updates the details of the gateway specified by its identifier.",
  Gateway_Delete: "Deletes the specified gateway.",
  Gateway_ListKeys: "Retrieves the shared access keys of the gateway.",
  Gateway_RegenerateKey: "Regenerates the specified gateway key, invalidating tokens created with it.",
  Gateway_GenerateToken: "Gets the shared access authorization token for the gateway.",
  GatewayHostnameConfiguration_ListByService: "Lists hostname configurations of the specified gateway.",
  GatewayHostnameConfiguration_GetEntityTag: "Checks that a hostname configuration exists for the gateway.",
  GatewayHostnameConfiguration_Get: "Gets details of a gateway hostname configuration.",
  GatewayHostnameConfiguration_CreateOrUpdate: "Creates or updates a hostname configuration for a gateway.",
  GatewayHostnameConfiguration_Delete: "Deletes a hostname configuration from the gateway.",
  GatewayApi_ListByService: "Lists the APIs associated with a gateway.",
  GatewayApi_GetEntityTag: "Checks that an API is associated with the gateway.",
  GatewayApi_CreateOrUpdate: "Adds an API to the specified gateway.",
  GatewayApi_Delete: "Deletes the specified API from the gateway.",
  GatewayCertificateAuthority_ListByService: "Lists certificate authorities assigned to the gateway.",
  GatewayCertificateAuthority_GetEntityTag: "Checks if a certificate is assigned to the gateway as authority.",
  GatewayCertificateAuthority_Get: "Gets assigned gateway certificate authority details.",
  GatewayCertificateAuthority_CreateOrUpdate: "Assigns a certificate to the gateway as certificate authority.",
  GatewayCertificateAuthority_Delete: "Removes the relationship between a certificate authority and a gateway.",
  Gateway_InvalidateDebugCredentials: "Invalidates all debug credentials issued for the gateway.",
  Gateway_ListDebugCredentials: "Creates new debug credentials for the gateway.",
  Gateway_ListTrace: "Fetches the trace collected by the gateway.",
};

function placeholdersOf(path: string): string[] {
  return [...path.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1] ?? "");
}

function buildTool(endpoint: EndpointDef): McpTool {
  const params = placeholdersOf(endpoint.path);
  const base = DESCRIPTIONS[endpoint.operationId] ?? `Azure API Management operation ${endpoint.operationId}.`;
  const description = `${base} ${endpoint.method} ${endpoint.path} Path parameters: ${params.join(", ")}.`;
  return {
    name: endpoint.operationId,
    description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: ToolInputSchema,
    handler: (input, client) =>
      client.request(endpoint.method, endpoint.path, {
        pathParams: input.pathParams,
        query: input.query,
        body: input.body,
        headers: input.headers,
      }),
  };
}

export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(buildTool);

export interface ToolCallResult {
  tool: string;
  status: number;
  etag: string | null;
  nextLink: string | null;
  data: unknown;
}

export interface McpServer {
  tools: McpTool[];
  callTool(name: string, input: unknown): Promise<ToolCallResult>;
}

/** Creates a semantic MCP server bound to an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
  const byName = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));
  return {
    tools: MCP_TOOLS,
    async callTool(name: string, input: unknown): Promise<ToolCallResult> {
      const tool = byName.get(name);
      if (!tool) throw new Error(`unknown MCP tool "${name}"`);
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(`invalid input for MCP tool "${name}": ${parsed.error.issues.map((i) => i.message).join("; ")}`);
      }
      const response = await tool.handler(parsed.data, client);
      return {
        tool: name,
        status: response.status,
        etag: response.etag,
        nextLink: response.nextLink,
        data: response.data,
      };
    },
  };
}
