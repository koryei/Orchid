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

/** Semantic MCP server exposing every operation of the connectivity-check API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-11";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-04-01-preview)");

const endpointSchema = z
  .object({
    address: z.string().min(1).optional().describe("The IP address or host name of the endpoint"),
    port: z.number().int().min(1).max(65_535).optional().describe("The port of the endpoint"),
  })
  .strict()
  .describe("A source or destination endpoint of the connectivity check");

const httpConfigurationSchema = z
  .object({
    method: z
      .enum(["GET", "POST", "HEAD", "OPTIONS", "PUT", "DELETE", "PATCH", "TRACE"])
      .optional()
      .describe("The HTTP method to use"),
    path: z.string().optional().describe("The path to use for the HTTP request"),
    requestHeaders: z
      .record(z.string(), z.string())
      .optional()
      .describe("The HTTP headers to send with the request"),
    validStatusCodes: z
      .array(z.number().int())
      .optional()
      .describe("The status codes that are considered a successful probe"),
  })
  .strict();

const protocolConfigurationSchema = z
  .object({
    HTTPConfiguration: httpConfigurationSchema.optional(),
    TCPConfiguration: z
      .object({ connectTimeoutMilliseconds: z.number().int().min(1).optional() })
      .strict()
      .optional(),
    TLSConfiguration: z
      .object({
        serverCertificate: z.string().optional(),
        validateServerCertificateChain: z.boolean().optional(),
        validateServerCertificateName: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectivityCheckBodySchema = z
  .object({
    destination: endpointSchema,
    preferredIPVersion: z.enum(["IPv4", "IPv6"]).optional().describe("Preferred IP version"),
    protocol: z.enum(["TCP", "HTTP", "HTTPS"]).optional().describe("The protocol to probe with"),
    protocolConfiguration: protocolConfigurationSchema.optional(),
    source: endpointSchema,
  })
  .strict();

const connectivityCheckSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
    body: connectivityCheckBodySchema.describe("Connectivity Check request parameters"),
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
      name: "perform_connectivity_check_async",
      description:
        "Performs a connectivity check between the API Management service and a given destination via POST .../service/{serviceName}/connectivityCheck, returning connection metrics and errors.",
      method: "POST",
      path: `${SERVICE_BASE}/connectivityCheck`,
      operationId: "PerformConnectivityCheckAsync",
      inputSchema: connectivityCheckSchema,
      handler: (input) =>
        run(connectivityCheckSchema, input, async (parsed): Promise<ConnectivityCheckResponse> => {
          const body: ConnectivityCheckRequest = {
            destination: parsed.body.destination,
            source: parsed.body.source,
            ...(parsed.body.protocol === undefined ? {} : { protocol: parsed.body.protocol }),
            ...(parsed.body.preferredIPVersion === undefined
              ? {}
              : { preferredIPVersion: parsed.body.preferredIPVersion }),
            ...(parsed.body.protocolConfiguration === undefined
              ? {}
              : { protocolConfiguration: parsed.body.protocolConfiguration }),
          };
          return client.performConnectivityCheckAsync(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              body,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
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
