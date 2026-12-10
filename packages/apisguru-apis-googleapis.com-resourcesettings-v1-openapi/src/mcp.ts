import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ListSettingsResponse, type Setting } from "./client";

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

/** Semantic MCP server exposing every operation of the Resource Settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-resourcesettings-v1-openapi";
const SERVER_VERSION = "0.0.1";

const viewSchema = z
  .enum([
    "SETTING_VIEW_UNSPECIFIED",
    "SETTING_VIEW_BASIC",
    "SETTING_VIEW_EFFECTIVE_VALUE",
    "SETTING_VIEW_LOCAL_VALUE",
  ])
  .describe("The SettingView selecting which setting fields are populated");

const sharedQuery = {
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota-scoped user identifier (max 40 chars)"),
};

const enumValueSchema = z.object({ value: z.string().optional() }).strict();

const stringMapSchema = z.object({ mappings: z.record(z.string()).optional() }).strict();

const stringSetSchema = z.object({ values: z.array(z.string()).optional() }).strict();

const valueSchema = z
  .object({
    booleanValue: z.boolean().optional(),
    durationValue: z.string().optional(),
    enumValue: enumValueSchema.optional(),
    stringMapValue: stringMapSchema.optional(),
    stringSetValue: stringSetSchema.optional(),
    stringValue: z.string().optional(),
  })
  .strict();

const metadataSchema = z
  .object({
    dataType: z
      .enum([
        "DATA_TYPE_UNSPECIFIED",
        "BOOLEAN",
        "STRING",
        "STRING_SET",
        "ENUM_VALUE",
        "DURATION_VALUE",
        "STRING_MAP",
      ])
      .optional(),
    defaultValue: valueSchema.optional(),
    description: z.string().optional(),
    displayName: z.string().optional(),
    readOnly: z.boolean().optional(),
  })
  .strict();

const settingSchema = z
  .object({
    effectiveValue: valueSchema.optional(),
    etag: z.string().optional(),
    localValue: valueSchema.optional(),
    metadata: metadataSchema.optional(),
    name: z.string().optional(),
  })
  .strict();

const nameSchema = z
  .string()
  .min(1)
  .regex(/^(projects|folders|organizations)\/[^/]+\/settings\/[^/]+$/, {
    message: "name must look like projects/{id}/settings/{setting}",
  })
  .describe("Resource name of the setting, e.g. projects/123/settings/gcp-enableMyFeature");

const getSchema = z
  .object({
    name: nameSchema,
    view: viewSchema.optional(),
    ...sharedQuery,
  })
  .strict();

const patchSchema = z
  .object({
    name: nameSchema,
    setting: settingSchema.describe("The setting to write; performs a full overwrite of localValue"),
    ...sharedQuery,
  })
  .strict();

const listSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .regex(/^(projects|folders|organizations)\/[^/]+$/, {
        message: "parent must look like projects/{id}, folders/{id} or organizations/{id}",
      })
      .describe("The project, folder or organization that is the parent resource"),
    pageSize: z.number().int().min(0).optional().describe("Unused. The size of the page to be returned"),
    pageToken: z.string().optional().describe("Unused. A page token used to retrieve the next page"),
    view: viewSchema.optional(),
    ...sharedQuery,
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
      name: "get_setting",
      description:
        "Return a specified setting by resource name from GET /v1/{name}; fails with NOT_FOUND when it does not exist.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "resourcesettings.projects.settings.get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Setting> =>
          client.getSetting({
            name: parsed.name,
            view: parsed.view,
            fields: parsed.fields,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "patch_setting",
      description:
        "Update a specified setting from PATCH /v1/{name}; the etag guards optimistic concurrency and localValue is fully overwritten.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "resourcesettings.projects.settings.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<Setting> =>
          client.patchSetting({
            name: parsed.name,
            setting: parsed.setting,
            fields: parsed.fields,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "list_settings",
      description:
        "List all settings available on a Cloud resource parent from GET /v1/{parent}/settings.",
      method: "GET",
      path: "/v1/{parent}/settings",
      operationId: "resourcesettings.projects.settings.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListSettingsResponse> =>
          client.listSettings({
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            view: parsed.view,
            fields: parsed.fields,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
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
