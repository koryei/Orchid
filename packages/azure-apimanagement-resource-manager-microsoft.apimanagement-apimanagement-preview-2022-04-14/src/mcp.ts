import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConnectivityCheckRequest,
  type ConnectivityCheckResponse,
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

/** Semantic MCP server exposing every operation of the API Management preview API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-14";
const SERVER_VERSION = "0.0.1";

const CONNECTIVITY_CHECK_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck";

const protocolSchema = z.enum(["Http", "Https", "Tcp", "Tls"]);
const httpMethodSchema = z.enum(["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"]);
const ipVersionSchema = z.enum(["IPv4", "IPv6"]);

const headerSchema = z
  .object({
    name: z.string().min(1).describe("Header name"),
    value: z.string().describe("Header value"),
  })
  .strict();

const connectivityCheckSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Subscription id owning the API Management service"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
    serviceName: z.string().min(1).describe("API Management service name"),
    apiVersion: z.string().min(1).optional().describe("API version override, e.g. 2022-04-01-preview"),
    source: z
      .object({
        region: z.string().min(1).optional().describe("Azure region of the source"),
        serviceTag: z.string().min(1).optional().describe("Service tag of the source"),
      })
      .strict()
      .describe("Source of the connectivity check"),
    destination: z
      .object({
        endpoint: z.string().min(1).describe("Destination endpoint, e.g. https://example.com"),
        protocol: protocolSchema.optional().describe("Protocol used to reach the destination"),
        method: httpMethodSchema.optional().describe("HTTP method used for HTTP(S) probes"),
        body: z.string().optional().describe("Request body sent to the destination"),
        headers: z.array(headerSchema).optional().describe("Extra headers sent to the destination"),
        path: z.string().optional().describe("Path appended to the destination endpoint"),
        preferredIpVersion: ipVersionSchema.optional().describe("Preferred IP version"),
      })
      .strict()
      .describe("Destination of the connectivity check"),
    preferredIpVersion: ipVersionSchema.optional().describe("Preferred IP version for the whole check"),
  })
  .strict();

type ConnectivityCheckInput = z.infer<typeof connectivityCheckSchema>;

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

function toRequestBody(input: ConnectivityCheckInput): ConnectivityCheckRequest {
  const destination: ConnectivityCheckRequest["destination"] = {
    endpoint: input.destination.endpoint,
    ...(input.destination.protocol === undefined ? {} : { protocol: input.destination.protocol }),
    ...(input.destination.method === undefined ? {} : { method: input.destination.method }),
    ...(input.destination.body === undefined ? {} : { body: input.destination.body }),
    ...(input.destination.headers === undefined ? {} : { headers: input.destination.headers }),
    ...(input.destination.path === undefined ? {} : { path: input.destination.path }),
    ...(input.destination.preferredIpVersion === undefined
      ? {}
      : { preferredIpVersion: input.destination.preferredIpVersion }),
  };
  const source: ConnectivityCheckRequest["source"] = {
    ...(input.source.region === undefined ? {} : { region: input.source.region }),
    ...(input.source.serviceTag === undefined ? {} : { serviceTag: input.source.serviceTag }),
  };
  return {
    source,
    destination,
    ...(input.preferredIpVersion === undefined ? {} : { preferredIpVersion: input.preferredIpVersion }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "perform_connectivity_check",
      description:
        "Perform a connectivity check between an API Management service and a destination, returning hop metrics and errors (POST .../connectivityCheck).",
      method: "POST",
      path: CONNECTIVITY_CHECK_PATH,
      operationId: "PerformConnectivityCheckAsync",
      inputSchema: connectivityCheckSchema,
      handler: (input) =>
        run(connectivityCheckSchema, input, async (parsed): Promise<ConnectivityCheckResponse> =>
          client.performConnectivityCheck({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            ...(parsed.apiVersion === undefined ? {} : { apiVersion: parsed.apiVersion }),
            body: toRequestBody(parsed),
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
