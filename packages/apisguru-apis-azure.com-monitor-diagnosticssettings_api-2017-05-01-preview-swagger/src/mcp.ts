import { z } from "zod";
import {
  ApiError,
  DiagnosticSettingsClient,
  type DiagnosticSettingsResource,
  type DiagnosticSettingsResourceCollection,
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

/** Semantic MCP server exposing every operation of the diagnostic settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-diagnosticssettings_api-2017-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const resourceUriSchema = z
  .string()
  .min(1)
  .describe(
    "The identifier of the resource, e.g. subscriptions/{subscriptionId}/resourcegroups/{rg}/providers/{namespace}/{type}/{name}."
  );
const nameSchema = z.string().min(1).describe("The name of the diagnostic setting.");

const retentionPolicySchema: z.ZodType<{ days?: number; enabled?: boolean }> = z
  .object({
    days: z.number().int().min(0).optional().describe("The number of days for the retention; 0 retains indefinitely."),
    enabled: z.boolean().optional().describe("Whether the retention policy is enabled."),
  })
  .strict();

const logSettingsSchema: z.ZodType<{
  category?: string;
  enabled?: boolean;
  retentionPolicy?: { days?: number; enabled?: boolean };
}> = z
  .object({
    category: z.string().optional().describe("Name of the diagnostic log category."),
    enabled: z.boolean().optional().describe("Whether this log is enabled."),
    retentionPolicy: retentionPolicySchema.optional().describe("The retention policy for the log."),
  })
  .strict();

const metricSettingsSchema: z.ZodType<{
  category?: string;
  enabled?: boolean;
  retentionPolicy?: { days?: number; enabled?: boolean };
  timeGrain?: string;
}> = z
  .object({
    category: z.string().optional().describe("Name of the diagnostic metric category."),
    enabled: z.boolean().optional().describe("Whether this metric category is enabled."),
    retentionPolicy: retentionPolicySchema.optional().describe("The retention policy for the metric."),
    timeGrain: z.string().optional().describe("The timegrain of the metric in ISO8601 format."),
  })
  .strict();

const diagnosticSettingsSchema = z
  .object({
    eventHubAuthorizationRuleId: z
      .string()
      .optional()
      .describe("The resource Id for the event hub authorization rule."),
    eventHubName: z
      .string()
      .optional()
      .describe("The name of the event hub; the default event hub is used when omitted."),
    logAnalyticsDestinationType: z
      .string()
      .optional()
      .describe("Whether the Log Analytics export uses the default destination type or a dedicated one."),
    logs: z.array(logSettingsSchema).optional().describe("The list of log settings."),
    metrics: z.array(metricSettingsSchema).optional().describe("The list of metric settings."),
    serviceBusRuleId: z
      .string()
      .optional()
      .describe("The service bus rule Id of the diagnostic setting (backwards compatibility)."),
    storageAccountId: z
      .string()
      .optional()
      .describe("The resource ID of the storage account receiving diagnostic logs."),
    workspaceId: z
      .string()
      .optional()
      .describe("The full ARM resource ID of the Log Analytics workspace receiving diagnostic logs."),
  })
  .strict();

const diagnosticSettingsResourceSchema: z.ZodType<DiagnosticSettingsResource> = z
  .object({
    id: z.string().optional().describe("Azure resource Id."),
    name: z.string().optional().describe("Azure resource name."),
    type: z.string().optional().describe("Azure resource type."),
    properties: diagnosticSettingsSchema.optional().describe("The diagnostic settings payload."),
  })
  .strict();

const listSchema = z.object({ resourceUri: resourceUriSchema }).strict();

const keySchema = z
  .object({
    resourceUri: resourceUriSchema,
    name: nameSchema,
  })
  .strict();

const createSchema = z
  .object({
    resourceUri: resourceUriSchema,
    name: nameSchema,
    body: diagnosticSettingsResourceSchema.describe("Parameters supplied to the operation."),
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
export function createMcpTools(client: DiagnosticSettingsClient): readonly McpTool[] {
  return [
    {
      name: "diagnostic_settings_list",
      description: "Gets the active diagnostic settings list for the specified resource.",
      method: "GET",
      path: "/{resourceUri}/providers/microsoft.insights/diagnosticSettings",
      operationId: "DiagnosticSettings_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<DiagnosticSettingsResourceCollection> =>
            client.listDiagnosticSettings(parsed.resourceUri)
        ),
    },
    {
      name: "diagnostic_settings_delete",
      description: "Deletes existing diagnostic settings for the specified resource.",
      method: "DELETE",
      path: "/{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}",
      operationId: "DiagnosticSettings_Delete",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<null> => {
          await client.deleteDiagnosticSetting(parsed.resourceUri, parsed.name);
          return null;
        }),
    },
    {
      name: "diagnostic_settings_get",
      description: "Gets the active diagnostic settings for the specified resource.",
      method: "GET",
      path: "/{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}",
      operationId: "DiagnosticSettings_Get",
      inputSchema: keySchema,
      handler: (input) =>
        run(
          keySchema,
          input,
          async (parsed): Promise<DiagnosticSettingsResource> =>
            client.getDiagnosticSetting(parsed.resourceUri, parsed.name)
        ),
    },
    {
      name: "diagnostic_settings_create_or_update",
      description: "Creates or updates diagnostic settings for the specified resource.",
      method: "PUT",
      path: "/{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}",
      operationId: "DiagnosticSettings_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(
          createSchema,
          input,
          async (parsed): Promise<DiagnosticSettingsResource> =>
            client.createOrUpdateDiagnosticSetting(parsed.resourceUri, parsed.name, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DiagnosticSettingsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DiagnosticSettingsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DiagnosticSettingsClient());
