import { z } from "zod";
import {
  AdvancedThreatProtectionClient,
  ApiError,
  type AdvancedThreatProtectionSetting,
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

/** Semantic MCP server exposing every operation of the Advanced Threat Protection API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-security-advancedthreatprotectionsettings-2017-08-01-preview-swagg";
const SERVER_VERSION = "0.0.1";

const SETTING_PATH =
  "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}";

const resourceIdSchema = z
  .string()
  .min(1)
  .describe("The identifier of the resource, e.g. subscriptions/{id}/resourceGroups/{rg}/providers/...");

const settingNameSchema = z
  .enum(["current"])
  .describe("Advanced Threat Protection setting name. Only \"current\" is supported.");

const advancedThreatProtectionPropertiesSchema = z
  .object({
    isEnabled: z
      .boolean()
      .optional()
      .describe("Indicates whether Advanced Threat Protection is enabled."),
  })
  .strict();

const advancedThreatProtectionSettingSchema: z.ZodType<AdvancedThreatProtectionSetting> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: advancedThreatProtectionPropertiesSchema
      .optional()
      .describe("The Advanced Threat Protection settings."),
  })
  .strict();

const settingKeySchema = z
  .object({
    resourceId: resourceIdSchema,
    settingName: settingNameSchema,
  })
  .strict();

const createSettingSchema = z
  .object({
    resourceId: resourceIdSchema,
    settingName: settingNameSchema,
    body: advancedThreatProtectionSettingSchema.describe("Advanced Threat Protection Settings."),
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
export function createMcpTools(client: AdvancedThreatProtectionClient): readonly McpTool[] {
  return [
    {
      name: "advanced_threat_protection_get",
      description:
        "Gets the Advanced Threat Protection settings for the specified resource.",
      method: "GET",
      path: SETTING_PATH,
      operationId: "AdvancedThreatProtection_Get",
      inputSchema: settingKeySchema,
      handler: (input) =>
        run(
          settingKeySchema,
          input,
          async (parsed): Promise<AdvancedThreatProtectionSetting> =>
            client.getSetting(parsed.resourceId, parsed.settingName)
        ),
    },
    {
      name: "advanced_threat_protection_create",
      description:
        "Creates or updates the Advanced Threat Protection settings on a specified resource.",
      method: "PUT",
      path: SETTING_PATH,
      operationId: "AdvancedThreatProtection_Create",
      inputSchema: createSettingSchema,
      handler: (input) =>
        run(
          createSettingSchema,
          input,
          async (parsed): Promise<AdvancedThreatProtectionSetting> =>
            client.createOrUpdateSetting(parsed.resourceId, parsed.settingName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AdvancedThreatProtectionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AdvancedThreatProtectionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AdvancedThreatProtectionClient());
