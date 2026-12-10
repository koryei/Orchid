import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SubscriptionDiagnosticSettingsResource,
  type SubscriptionDiagnosticSettingsResourceCollection,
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

/** Semantic MCP server exposing every operation of the subscription diagnostics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-subscriptiondiagnosticssettings_api-2017-05-01-preview-swa";
const SERVER_VERSION = "0.0.1";

const SETTINGS_PATH = "/subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings";
const SETTING_PATH = "/subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-05-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription id that identifies the Microsoft Azure subscription");

const nameSchema = z.string().min(1).describe("The name of the diagnostic setting");

const logSettingsSchema = z
  .object({
    category: z.string().optional().describe("Name of a subscription diagnostic log category"),
    enabled: z.boolean().describe("Whether this log is enabled"),
  })
  .strict();

const settingsBodySchema = z
  .object({
    id: z.string().optional().describe("Azure resource Id"),
    location: z.string().optional().describe("Location of the resource"),
    name: z.string().optional().describe("Azure resource name"),
    type: z.string().optional().describe("Azure resource type"),
    properties: z
      .object({
        eventHubAuthorizationRuleId: z.string().optional().describe("Event hub authorization rule resource Id"),
        eventHubName: z.string().optional().describe("The name of the event hub"),
        logs: z.array(logSettingsSchema).optional().describe("The list of logs settings"),
        serviceBusRuleId: z.string().optional().describe("The service bus rule Id"),
        storageAccountId: z.string().optional().describe("Storage account resource Id for diagnostic logs"),
        workspaceId: z.string().optional().describe("Log Analytics workspace ARM resource Id"),
      })
      .strict()
      .optional()
      .describe("The subscription diagnostic settings payload"),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const settingSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
    body: settingsBodySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "subscription_diagnostic_settings_list",
      description:
        "Gets the active subscription diagnostic settings list for the specified subscriptionId from GET " +
        `${SETTINGS_PATH}.`,
      method: "GET",
      path: SETTINGS_PATH,
      operationId: "SubscriptionDiagnosticSettings_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SubscriptionDiagnosticSettingsResourceCollection> =>
          client.subscriptionDiagnosticSettingsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subscription_diagnostic_settings_get",
      description:
        `Gets the active subscription diagnostic setting with the given name from GET ${SETTING_PATH}.`,
      method: "GET",
      path: SETTING_PATH,
      operationId: "SubscriptionDiagnosticSettings_Get",
      inputSchema: settingSchema,
      handler: (input) =>
        run(settingSchema, input, async (parsed): Promise<SubscriptionDiagnosticSettingsResource> =>
          client.subscriptionDiagnosticSettingsGet({
            subscriptionId: parsed.subscriptionId,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subscription_diagnostic_settings_create_or_update",
      description:
        `Creates or updates the subscription diagnostic setting with the given name via PUT ${SETTING_PATH}.`,
      method: "PUT",
      path: SETTING_PATH,
      operationId: "SubscriptionDiagnosticSettings_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<SubscriptionDiagnosticSettingsResource> =>
          client.subscriptionDiagnosticSettingsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "subscription_diagnostic_settings_delete",
      description: `Deletes the subscription diagnostic setting with the given name via DELETE ${SETTING_PATH}.`,
      method: "DELETE",
      path: SETTING_PATH,
      operationId: "SubscriptionDiagnosticSettings_Delete",
      inputSchema: settingSchema,
      handler: (input) =>
        run(settingSchema, input, async (parsed): Promise<undefined> =>
          client.subscriptionDiagnosticSettingsDelete({
            subscriptionId: parsed.subscriptionId,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
