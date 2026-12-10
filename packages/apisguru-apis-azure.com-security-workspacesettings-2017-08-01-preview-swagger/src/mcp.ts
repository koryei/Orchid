import { z } from "zod";
import {
  ApiError,
  WorkspaceSettingsClient,
  type WorkspaceSetting,
  type WorkspaceSettingList,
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

/** Semantic MCP server exposing every operation of the workspace settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-workspacesettings-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Azure subscription ID.");
const workspaceSettingNameSchema = z
  .string()
  .min(1)
  .describe("Name of the security workspace setting.");

const workspaceSettingPropertiesSchema: z.ZodType<WorkspaceSetting["properties"]> = z
  .object({
    scope: z
      .string()
      .min(1)
      .describe(
        "All the VMs in this scope will send their security data to the mentioned workspace unless overridden by a setting with more specific scope."
      ),
    workspaceId: z
      .string()
      .min(1)
      .describe("The full Azure ID of the workspace to save the data in."),
  })
  .strict();

const workspaceSettingSchema: z.ZodType<WorkspaceSetting> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: workspaceSettingPropertiesSchema.optional().describe("Workspace setting data."),
  })
  .strict();

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const keySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    workspaceSettingName: workspaceSettingNameSchema,
  })
  .strict();

const writeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    workspaceSettingName: workspaceSettingNameSchema,
    body: workspaceSettingSchema.describe("Security data setting object."),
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
export function createMcpTools(client: WorkspaceSettingsClient): readonly McpTool[] {
  return [
    {
      name: "workspace_settings_list",
      description: "Lists the workspace settings for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings",
      operationId: "WorkspaceSettings_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<WorkspaceSettingList> =>
          client.listWorkspaceSettings(parsed.subscriptionId)
        ),
    },
    {
      name: "workspace_settings_delete",
      description:
        "Deletes the custom workspace settings for a subscription; new VMs will report to the default workspace.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      operationId: "WorkspaceSettings_Delete",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<null> => {
          await client.deleteWorkspaceSetting(parsed.subscriptionId, parsed.workspaceSettingName);
          return null;
        }),
    },
    {
      name: "workspace_settings_get",
      description: "Gets the workspace setting stored for a subscription and setting name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      operationId: "WorkspaceSettings_Get",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<WorkspaceSetting> =>
          client.getWorkspaceSetting(parsed.subscriptionId, parsed.workspaceSettingName)
        ),
    },
    {
      name: "workspace_settings_update",
      description: "Updates the settings about where security data and logs are stored.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      operationId: "WorkspaceSettings_Update",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<WorkspaceSetting> =>
          client.updateWorkspaceSetting(parsed.subscriptionId, parsed.workspaceSettingName, parsed.body)
        ),
    },
    {
      name: "workspace_settings_create",
      description: "Creates the settings about where security data and logs are stored.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      operationId: "WorkspaceSettings_Create",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<WorkspaceSetting> =>
          client.createWorkspaceSetting(parsed.subscriptionId, parsed.workspaceSettingName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WorkspaceSettingsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorkspaceSettingsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WorkspaceSettingsClient());
