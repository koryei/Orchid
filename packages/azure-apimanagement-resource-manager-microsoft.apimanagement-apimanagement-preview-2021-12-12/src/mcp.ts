import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConnectivityCheckResult,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-12";
const SERVER_VERSION = "2021-12-01-preview";

const CONNECTIVITY_CHECK_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck";

/** Path segment that cannot escape its URL position. */
const pathSegment = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(/^[^/\\\u0000-\u001f]+$/, `${label} must not contain slashes or control characters`)
    .describe(label);

const connectivityCheckSchema = z
  .object({
    subscriptionId: pathSegment("Azure subscription identifier"),
    resourceGroupName: pathSegment("Resource group containing the API Management service"),
    serviceName: pathSegment("API Management service name"),
    apiVersion: z.string().min(1).optional().describe("API version override, defaults to 2021-12-01-preview"),
    source: z
      .object({
        region: z.string().min(1).optional().describe("Azure region of the source deployment"),
        instance: z.number().int().min(0).optional().describe("Deployment instance index"),
      })
      .strict()
      .optional()
      .describe("Source endpoint of the connectivity check"),
    destination: z
      .object({
        address: z.string().min(1).describe("Hostname or IP address to connect to"),
        port: z.number().int().min(1).max(65535).describe("TCP port to connect to"),
      })
      .strict()
      .describe("Destination endpoint of the connectivity check"),
    protocol: z
      .enum(["TCP", "HTTP", "HTTPS", "HTTP2", "FTP", "SMTP", "SSH", "Telnet"])
      .optional()
      .describe("Transport protocol probed by the check"),
    protocolConfiguration: z
      .object({
        HTTPConfiguration: z
          .object({
            method: z.string().min(1).optional(),
            path: z.string().min(1).optional(),
            requestHeaders: z.record(z.string()).optional(),
            validStatusCodes: z.array(z.number().int()).optional(),
          })
          .strict()
          .optional(),
        TCPConfiguration: z
          .object({
            connectTimeout: z.number().int().min(0).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("Protocol specific probe configuration"),
    preferredIPVersion: z.enum(["IPv4", "IPv6"]).optional().describe("IP version preference"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "perform_connectivity_check",
      description:
        "Performs a connectivity check between the API Management service and a destination and returns hop metrics, latency and errors from POST .../connectivityCheck.",
      method: "POST",
      path: CONNECTIVITY_CHECK_PATH,
      operationId: "PerformConnectivityCheckAsync",
      inputSchema: connectivityCheckSchema,
      handler: (input) =>
        run(connectivityCheckSchema, input, async (parsed): Promise<ConnectivityCheckResult> =>
          client.performConnectivityCheckAsync({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: {
              source: parsed.source,
              destination: parsed.destination,
              protocol: parsed.protocol,
              protocolConfiguration: parsed.protocolConfiguration,
              preferredIPVersion: parsed.preferredIPVersion,
            },
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
