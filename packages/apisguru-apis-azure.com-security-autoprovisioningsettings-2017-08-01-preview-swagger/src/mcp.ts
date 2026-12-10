import { z } from "zod";
import {
  ApiError,
  AutoProvisioningSettingsClient,
  type AutoProvisioningSetting,
  type AutoProvisioningSettingList,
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

/** Semantic MCP server exposing every operation of the auto provisioning settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-autoprovisioningsettings-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription ID (GUID).");
const settingNameSchema = z
  .string()
  .min(1)
  .describe("Auto provisioning setting key, for example `default`.");

const provisioningPropertiesSchema: z.ZodType<{ autoProvision: "On" | "Off" }> = z
  .object({
    autoProvision: z
      .enum(["On", "Off"])
      .describe("Describes what kind of security agent provisioning action to take."),
  })
  .strict();

const autoProvisioningSettingSchema: z.ZodType<AutoProvisioningSetting> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: provisioningPropertiesSchema
      .optional()
      .describe("Auto provisioning setting properties."),
  })
  .strict();

const listSettingsSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const getSettingSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    settingName: settingNameSchema,
  })
  .strict();

const createSettingSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    settingName: settingNameSchema,
    body: autoProvisioningSettingSchema.describe("Auto provisioning setting payload."),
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
export function createMcpTools(client: AutoProvisioningSettingsClient): readonly McpTool[] {
  return [
    {
      name: "auto_provisioning_settings_list",
      description:
        "Exposes the auto provisioning settings of the subscription (paginated by nextLink).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings",
      operationId: "AutoProvisioningSettings_List",
      inputSchema: listSettingsSchema,
      handler: (input) =>
        run(
          listSettingsSchema,
          input,
          async (parsed): Promise<AutoProvisioningSettingList> =>
            client.listAutoProvisioningSettings(parsed.subscriptionId)
        ),
    },
    {
      name: "auto_provisioning_settings_get",
      description: "Returns the details of a specific auto provisioning setting.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
      operationId: "AutoProvisioningSettings_Get",
      inputSchema: getSettingSchema,
      handler: (input) =>
        run(
          getSettingSchema,
          input,
          async (parsed): Promise<AutoProvisioningSetting> =>
            client.getAutoProvisioningSetting(parsed.subscriptionId, parsed.settingName)
        ),
    },
    {
      name: "auto_provisioning_settings_create",
      description:
        "Creates or replaces the auto provisioning setting, enabling or disabling automatic security agent installation.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
      operationId: "AutoProvisioningSettings_Create",
      inputSchema: createSettingSchema,
      handler: (input) =>
        run(
          createSettingSchema,
          input,
          async (parsed): Promise<AutoProvisioningSetting> =>
            client.createAutoProvisioningSetting(parsed.subscriptionId, parsed.settingName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AutoProvisioningSettingsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AutoProvisioningSettingsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AutoProvisioningSettingsClient());
