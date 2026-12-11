import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Application Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const PATH_FIELDS: Record<string, z.ZodString> = {
  subscriptionId: z.string().min(1).describe("Subscription credentials which uniquely identify the Microsoft Azure subscription"),
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
  applicationGatewayName: z.string().min(1).describe("The name of the application gateway"),
  predefinedPolicyName: z.string().min(1).describe("Name of the SSL predefined policy, e.g. AppGwSslPolicy20150501"),
};

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict();

const onDemandProbeSchema = z
  .object({
    backendAddressPool: subResourceSchema.optional().describe("Backend address pool to probe"),
    backendHttpSettings: subResourceSchema.optional().describe("Backend HTTP settings to probe"),
    host: z.string().optional().describe("Host name to send the probe to"),
    path: z.string().optional().describe("Relative path of probe, starting from '/'"),
    protocol: z.enum(["Http", "Https"]).optional().describe("Protocol used for the probe"),
    timeout: z.number().int().optional().describe("Probe timeout in seconds"),
    pickHostNameFromBackendHttpSettings: z.boolean().optional().describe("Pick host header from backend http settings"),
    match: z
      .object({
        body: z.string().optional().describe("Body that must be contained in the health response"),
        statusCodes: z.array(z.string()).optional().describe("Allowed ranges of healthy status codes"),
      })
      .strict()
      .optional()
      .describe("Probe health response match configuration"),
  })
  .strict();

const applicationGatewayBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    location: z.string().optional().describe("Resource location"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z.record(z.unknown()).optional().describe("Properties of the application gateway"),
    sku: z
      .object({
        name: z
          .enum(["Standard_Small", "Standard_Medium", "Standard_Large", "WAF_Medium", "WAF_Large", "Standard_v2", "WAF_v2"])
          .optional()
          .describe("Name of an application gateway SKU"),
        tier: z.enum(["Standard", "WAF", "Standard_v2", "WAF_v2"]).optional().describe("Tier of an application gateway"),
        capacity: z.number().int().optional().describe("Capacity (instance count) of an application gateway"),
      })
      .strict()
      .optional()
      .describe("SKU of an application gateway"),
    zones: z.array(z.string()).optional().describe("Availability zones of the application gateway"),
  })
  .strict();

const EXTRA_FIELDS: Record<string, z.ZodTypeAny> = {
  CreateOrUpdate: applicationGatewayBodySchema.describe("Parameters supplied to create or update an application gateway"),
  UpdateTags: z.record(z.string()).describe("Resource tags to apply to the application gateway"),
  BackendHealthOnDemand: onDemandProbeSchema.describe("Request body for the on-demand test probe operation"),
};

const EXPAND_DESCRIPTION = "Expands BackendAddressPool and BackendHttpSettings referenced in backend health";

/** Field name carrying the request body for one operation suffix. */
const BODY_FIELD: Record<string, string> = {
  CreateOrUpdate: "body",
  UpdateTags: "tags",
  BackendHealthOnDemand: "probe",
};

/** Zod object schema built from an endpoint row's path parameters and extras. */
export function schemaForPath(path: string, suffix: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const key = match[1] ?? "";
    shape[key] = PATH_FIELDS[key] ?? z.string().min(1);
  }
  shape.apiVersion = z.string().min(1).optional().describe("Client API version query parameter, e.g. 2019-08-01");
  if (path.endsWith("backendhealth") || path.endsWith("getBackendHealthOnDemand")) {
    shape.expand = z.string().optional().describe(EXPAND_DESCRIPTION);
  }
  const extra = EXTRA_FIELDS[suffix];
  if (extra !== undefined) {
    shape[BODY_FIELD[suffix] ?? "payload"] = extra;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const value = data === undefined ? null : data;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

function snake(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function bodyOf(suffix: string, parsed: Record<string, unknown>): unknown {
  const field = BODY_FIELD[suffix];
  if (field === undefined) {
    return undefined;
  }
  return suffix === "UpdateTags" ? { tags: parsed.tags } : parsed[field];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const suffix = endpoint.operationId.replace(/^ApplicationGateways_/, "");
    const schema = schemaForPath(endpoint.path, suffix);
    return {
      name: snake(suffix),
      description: `${suffix} (${endpoint.method} ${endpoint.path}) on the Azure Application Gateway resource provider.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const result = schema.safeParse(input);
        if (!result.success) {
          return errorResult(result.error);
        }
        const parsed = result.data as Record<string, unknown>;
        try {
          const data = await client.call(
            endpoint.method,
            endpoint.path,
            parsed,
            bodyOf(suffix, parsed)
          );
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
