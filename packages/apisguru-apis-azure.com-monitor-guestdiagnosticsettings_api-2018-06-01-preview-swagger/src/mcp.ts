import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GuestDiagnosticSettingsList,
  type GuestDiagnosticSettingsPatchResource,
  type GuestDiagnosticSettingsResource,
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

/** Semantic MCP server exposing every operation of the Guest Diagnostic Settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-guestdiagnosticsettings_api-2018-06-01-preview-swagger";
const SERVER_VERSION = "2018-06-01-preview";

const SUBSCRIPTION_SCOPE = "/subscriptions/{subscriptionId}/providers/microsoft.insights/guestDiagnosticSettings";
const RESOURCE_GROUP_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings";
const RESOURCE_SCOPE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings/{diagnosticSettingsName}";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const diagnosticSettingsName = z.string().min(1).describe("The name of the diagnostic setting");

const sinkConfiguration = z
  .object({ kind: z.enum(["EventHub", "ApplicationInsights", "LogAnalytics"]) })
  .strict()
  .describe("A sink receiving collected telemetry");

const dataSourceConfiguration = z
  .object({
    eventLogs: z
      .array(z.object({ filter: z.string().optional(), logName: z.string() }).strict())
      .optional()
      .describe("Windows event logs configuration"),
    perfCounters: z
      .array(
        z
          .object({
            instance: z.string().optional(),
            name: z.string(),
            samplingPeriod: z.string(),
          })
          .strict()
      )
      .optional()
      .describe("Performance counter configuration"),
    providers: z
      .array(
        z
          .object({
            events: z.array(z.object({ filter: z.string().optional(), id: z.number().int(), name: z.string() }).strict()),
            id: z.string(),
          })
          .strict()
      )
      .optional()
      .describe("ETW providers configuration"),
  })
  .strict();

const guestDiagnosticSettings = z
  .object({
    dataSources: z
      .array(
        z
          .object({
            configuration: dataSourceConfiguration,
            kind: z.enum(["PerformanceCounter", "ETWProviders", "WindowsEventLogs"]),
            sinks: z.array(sinkConfiguration),
          })
          .strict()
      )
      .optional()
      .describe("The array of data source objects collecting and sending data"),
    osType: z.enum(["Windows", "Linux"]).optional().describe("Operating system type for the configuration"),
    proxySetting: z.string().optional(),
  })
  .strict();

const resourceBody = z
  .object({
    id: z.string().optional(),
    location: z.string().describe("Resource location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: guestDiagnosticSettings,
  })
  .strict();

const patchBody = z
  .object({
    properties: guestDiagnosticSettings.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const listSchema = z.object({ subscriptionId }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const resourceKeySchema = z.object({ subscriptionId, resourceGroupName, diagnosticSettingsName }).strict();
const updateSchema = z
  .object({ subscriptionId, resourceGroupName, diagnosticSettingsName, body: patchBody })
  .strict();
const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, diagnosticSettingsName, body: resourceBody })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "guest_diagnostics_settings_list",
      description:
        "Get a list of all guest diagnostic settings in a subscription from GET /subscriptions/{subscriptionId}/providers/microsoft.insights/guestDiagnosticSettings.",
      method: "GET",
      path: SUBSCRIPTION_SCOPE,
      operationId: "guestDiagnosticsSettings_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<GuestDiagnosticSettingsList> => client.list(parsed.subscriptionId)),
    },
    {
      name: "guest_diagnostics_settings_list_by_resource_group",
      description:
        "Get a list of all guest diagnostic settings in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings.",
      method: "GET",
      path: RESOURCE_GROUP_SCOPE,
      operationId: "guestDiagnosticsSettings_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<GuestDiagnosticSettingsList> =>
            client.listByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "guest_diagnostics_settings_delete",
      description: "Delete guest diagnostics settings for a resource.",
      method: "DELETE",
      path: RESOURCE_SCOPE,
      operationId: "guestDiagnosticsSettings_Delete",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(resourceKeySchema, input, async (parsed): Promise<void> => {
          await client.delete(parsed.resourceGroupName, parsed.diagnosticSettingsName, parsed.subscriptionId);
        }),
    },
    {
      name: "guest_diagnostics_settings_get",
      description: "Gets guest diagnostics settings for a resource.",
      method: "GET",
      path: RESOURCE_SCOPE,
      operationId: "guestDiagnosticsSettings_Get",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(
          resourceKeySchema,
          input,
          async (parsed): Promise<GuestDiagnosticSettingsResource> =>
            client.get(parsed.resourceGroupName, parsed.diagnosticSettingsName, parsed.subscriptionId)
        ),
    },
    {
      name: "guest_diagnostics_settings_update",
      description: "Updates existing guest diagnostics settings with a partial patch body.",
      method: "PATCH",
      path: RESOURCE_SCOPE,
      operationId: "guestDiagnosticsSettings_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<GuestDiagnosticSettingsResource> =>
            client.update(
              parsed.resourceGroupName,
              parsed.diagnosticSettingsName,
              parsed.body as GuestDiagnosticSettingsPatchResource,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "guest_diagnostics_settings_create_or_update",
      description: "Creates or updates guest diagnostics settings for a resource.",
      method: "PUT",
      path: RESOURCE_SCOPE,
      operationId: "guestDiagnosticsSettings_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<GuestDiagnosticSettingsResource> =>
            client.createOrUpdate(
              parsed.resourceGroupName,
              parsed.diagnosticSettingsName,
              parsed.body as GuestDiagnosticSettingsResource,
              parsed.subscriptionId
            )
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
