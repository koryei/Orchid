import { z } from "zod";
import {
  ApiError,
  ServiceDiagnosticSettingsClient,
  type ServiceDiagnosticSettingsResource,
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

/** Semantic MCP server exposing every operation of the service diagnostics settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-servicediagnosticssettings_api-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";
const SERVICE_SETTINGS_PATH = "/{resourceUri}/providers/microsoft.insights/diagnosticSettings/service";

const resourceUriSchema = z
  .string()
  .min(1)
  .describe("The identifier of the Azure resource, e.g. /subscriptions/<id>/resourceGroups/<rg>.");

const retentionPolicySchema = z
  .object({
    days: z
      .number()
      .int()
      .min(0)
      .describe("The number of days for the retention. 0 retains events indefinitely."),
    enabled: z.boolean().describe("Whether the retention policy is enabled."),
  })
  .describe("The retention policy for a log or metric.");

const logSettingsSchema = z
  .object({
    category: z.string().optional().describe("The diagnostic log category name."),
    enabled: z.boolean().describe("Whether this log is enabled."),
    retentionPolicy: retentionPolicySchema.optional(),
  })
  .describe("The settings for a particular log.");

const metricSettingsSchema = z
  .object({
    enabled: z.boolean().describe("Whether this time grain is enabled."),
    retentionPolicy: retentionPolicySchema.optional(),
    timeGrain: z.string().min(1).describe("The time grain of the metric in ISO 8601 format."),
  })
  .describe("The settings for a particular metric.");

const serviceDiagnosticSettingsSchema = z
  .object({
    eventHubAuthorizationRuleId: z
      .string()
      .optional()
      .describe("The resource Id for the event hub namespace authorization rule."),
    logs: z.array(logSettingsSchema).optional().describe("The list of log settings."),
    metrics: z.array(metricSettingsSchema).optional().describe("The list of metric settings."),
    serviceBusRuleId: z
      .string()
      .optional()
      .describe("The service bus rule ID for streaming diagnostic logs."),
    storageAccountId: z
      .string()
      .optional()
      .describe("The resource ID of the storage account receiving diagnostic logs."),
    workspaceId: z
      .string()
      .optional()
      .describe("The workspace ID of the Log Analytics workspace receiving diagnostic logs."),
  })
  .describe("The diagnostic settings for a service.");

const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");

const resourceSchema = z.object({
  id: z.string().optional().describe("Azure resource Id (read only)."),
  location: z.string().describe("Resource location."),
  name: z.string().optional().describe("Azure resource name (read only)."),
  tags: tagsSchema,
  type: z.string().optional().describe("Azure resource type (read only)."),
});

const serviceDiagnosticSettingsResourceSchema = resourceSchema
  .extend({ properties: serviceDiagnosticSettingsSchema.optional() })
  .describe("A service diagnostic setting resource.");

const serviceDiagnosticSettingsResourcePatchSchema = z
  .object({
    properties: serviceDiagnosticSettingsSchema.optional(),
    tags: tagsSchema,
  })
  .strict()
  .describe("A service diagnostic setting resource for patch operations.");

const getSchema = z.object({ resourceUri: resourceUriSchema }).strict();

const updateSchema = z
  .object({
    resourceUri: resourceUriSchema,
    body: serviceDiagnosticSettingsResourcePatchSchema.describe("Parameters supplied to the operation."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceUri: resourceUriSchema,
    body: serviceDiagnosticSettingsResourceSchema.describe("Parameters supplied to the operation."),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceDiagnosticSettingsClient): readonly McpTool[] {
  return [
    {
      name: "service_diagnostic_settings_get",
      description: "Gets the active diagnostic settings for the specified resource.",
      method: "GET",
      path: SERVICE_SETTINGS_PATH,
      operationId: "ServiceDiagnosticSettings_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<ServiceDiagnosticSettingsResource> =>
            client.getServiceDiagnosticSettings(parsed.resourceUri)
        ),
    },
    {
      name: "service_diagnostic_settings_update",
      description:
        "Updates an existing service diagnostic settings resource. To update other fields use create_or_update.",
      method: "PATCH",
      path: SERVICE_SETTINGS_PATH,
      operationId: "ServiceDiagnosticSettings_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ServiceDiagnosticSettingsResource> =>
            client.updateServiceDiagnosticSettings(parsed.resourceUri, parsed.body)
        ),
    },
    {
      name: "service_diagnostic_settings_create_or_update",
      description: "Create or update new diagnostic settings for the specified resource.",
      method: "PUT",
      path: SERVICE_SETTINGS_PATH,
      operationId: "ServiceDiagnosticSettings_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ServiceDiagnosticSettingsResource> =>
            client.createOrUpdateServiceDiagnosticSettings(parsed.resourceUri, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceDiagnosticSettingsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceDiagnosticSettingsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceDiagnosticSettingsClient());
