import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DiagnosticSettingsCategoryResourceCollection,
  type DiagnosticSettingsResource,
  type DiagnosticSettingsResourceCollection,
  type OperationsDiscoveryCollection,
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

/** Semantic MCP server exposing every operation of the AadIam API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azureactivedirectory-2017-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure API version override, e.g. 2017-04-01");

const nameField = z
  .string()
  .min(1)
  .describe("The name of the diagnostic setting, e.g. mysetting");

const logSettingsSchema = z
  .object({
    category: z.string().min(1).optional().describe("Diagnostic log category, e.g. SignInLogs"),
    enabled: z.boolean().describe("Whether this log is enabled"),
    retentionPolicy: z
      .object({
        days: z.number().int().min(0).describe("Retention in days, 0 retains indefinitely"),
        enabled: z.boolean().describe("Whether the retention policy is enabled"),
      })
      .strict()
      .optional()
      .describe("Retention policy for the log"),
  })
  .strict();

const diagnosticSettingsSchema = z
  .object({
    eventHubAuthorizationRuleId: z.string().optional().describe("Event hub authorization rule resource id"),
    eventHubName: z.string().optional().describe("Event hub name"),
    logs: z.array(logSettingsSchema).optional().describe("Log settings"),
    serviceBusRuleId: z.string().optional().describe("Service bus rule id"),
    storageAccountId: z.string().optional().describe("Storage account resource id"),
    workspaceId: z.string().optional().describe("Log Analytics workspace resource id"),
  })
  .strict();

const diagnosticSettingsResourceSchema = z
  .object({
    properties: diagnosticSettingsSchema.optional().describe("Diagnostic settings payload"),
  })
  .strict();

const listSchema = z.object({ apiVersion: apiVersionField }).strict();
const getSchema = z.object({ name: nameField, apiVersion: apiVersionField }).strict();
const deleteSchema = z.object({ name: nameField, apiVersion: apiVersionField }).strict();
const putSchema = z
  .object({
    name: nameField,
    body: diagnosticSettingsResourceSchema.describe("Diagnostic setting to create or update"),
    apiVersion: apiVersionField,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "diagnostic_settings_list",
      description:
        "Gets the active diagnostic settings list for AadIam (GET /providers/microsoft.aadiam/diagnosticSettings).",
      method: "GET",
      path: "/providers/microsoft.aadiam/diagnosticSettings",
      operationId: "DiagnosticSettings_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DiagnosticSettingsResourceCollection> =>
          client.diagnosticSettingsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "diagnostic_settings_get",
      description:
        "Gets the active diagnostic setting for AadIam (GET /providers/microsoft.aadiam/diagnosticSettings/{name}).",
      method: "GET",
      path: "/providers/microsoft.aadiam/diagnosticSettings/{name}",
      operationId: "DiagnosticSettings_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DiagnosticSettingsResource> =>
          client.diagnosticSettingsGet(parsed.name, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "diagnostic_settings_create_or_update",
      description:
        "Creates or updates diagnostic settings for AadIam (PUT /providers/microsoft.aadiam/diagnosticSettings/{name}).",
      method: "PUT",
      path: "/providers/microsoft.aadiam/diagnosticSettings/{name}",
      operationId: "DiagnosticSettings_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed): Promise<DiagnosticSettingsResource> =>
          client.diagnosticSettingsCreateOrUpdate(parsed.name, parsed.body, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "diagnostic_settings_delete",
      description:
        "Deletes an existing diagnostic setting for AadIam (DELETE /providers/microsoft.aadiam/diagnosticSettings/{name}).",
      method: "DELETE",
      path: "/providers/microsoft.aadiam/diagnosticSettings/{name}",
      operationId: "DiagnosticSettings_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.diagnosticSettingsDelete(parsed.name, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "diagnostic_settings_category_list",
      description:
        "Lists the diagnostic settings categories for AadIam (GET /providers/microsoft.aadiam/diagnosticSettingsCategories).",
      method: "GET",
      path: "/providers/microsoft.aadiam/diagnosticSettingsCategories",
      operationId: "DiagnosticSettingsCategory_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DiagnosticSettingsCategoryResourceCollection> =>
          client.diagnosticSettingsCategoryList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_list",
      description:
        "Returns the list of available operations (GET /providers/microsoft.aadiam/operations).",
      method: "GET",
      path: "/providers/microsoft.aadiam/operations",
      operationId: "Operations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OperationsDiscoveryCollection> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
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
