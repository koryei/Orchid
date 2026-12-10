import { z } from "zod";
import {
  ApiError,
  LogProfilesClient,
  type LogProfileCollection,
  type LogProfileProperties,
  type LogProfileResource,
  type LogProfileResourcePatch,
  type RetentionPolicy,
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

/** Semantic MCP server exposing every operation of the Log Profiles API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-logprofiles_api-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription Id.");
const logProfileNameSchema = z.string().min(1).describe("The name of the log profile.");

const retentionPolicySchema: z.ZodType<RetentionPolicy> = z
  .object({
    days: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Days to retain events; 0 retains them indefinitely."),
    enabled: z.boolean().describe("Whether the retention policy is enabled."),
  })
  .strict();

const logProfilePropertiesSchema: z.ZodType<LogProfileProperties> = z
  .object({
    categories: z.array(z.string()).describe("The categories of the logs, e.g. Write, Delete, Action."),
    locations: z.array(z.string()).describe("Regions for which Activity Log events are stored or streamed."),
    retentionPolicy: retentionPolicySchema,
    serviceBusRuleId: z.string().optional().describe("Service bus rule id used to stream the Activity Log."),
    storageAccountId: z.string().optional().describe("Storage account resource id receiving the Activity Log."),
  })
  .strict();

const logProfileResourceSchema: z.ZodType<LogProfileResource> = z
  .object({
    id: z.string().optional().describe("Azure resource Id."),
    location: z.string().describe("Resource location."),
    name: z.string().optional().describe("Azure resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Azure resource type."),
    properties: logProfilePropertiesSchema,
  })
  .strict();

const logProfilePatchSchema: z.ZodType<LogProfileResourcePatch> = z
  .object({
    properties: logProfilePropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const listLogProfilesSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const logProfileKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    logProfileName: logProfileNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    logProfileName: logProfileNameSchema,
    body: logProfileResourceSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    logProfileName: logProfileNameSchema,
    body: logProfilePatchSchema.describe("Parameters supplied to the update operation."),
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
export function createMcpTools(client: LogProfilesClient): readonly McpTool[] {
  return [
    {
      name: "logprofiles_list",
      description: "List the log profiles of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles",
      operationId: "LogProfiles_List",
      inputSchema: listLogProfilesSchema,
      handler: (input) =>
        run(
          listLogProfilesSchema,
          input,
          async (parsed): Promise<LogProfileCollection> => client.listLogProfiles(parsed.subscriptionId)
        ),
    },
    {
      name: "logprofiles_delete",
      description: "Delete a log profile.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      operationId: "LogProfiles_Delete",
      inputSchema: logProfileKeySchema,
      handler: (input) =>
        run(logProfileKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteLogProfile(parsed.subscriptionId, parsed.logProfileName);
          return null;
        }),
    },
    {
      name: "logprofiles_get",
      description: "Get a single log profile.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      operationId: "LogProfiles_Get",
      inputSchema: logProfileKeySchema,
      handler: (input) =>
        run(
          logProfileKeySchema,
          input,
          async (parsed): Promise<LogProfileResource> =>
            client.getLogProfile(parsed.subscriptionId, parsed.logProfileName)
        ),
    },
    {
      name: "logprofiles_update",
      description: "Update an existing log profile (PATCH). Use create-or-update to replace other fields.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      operationId: "LogProfiles_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<LogProfileResource> =>
            client.updateLogProfile(parsed.subscriptionId, parsed.logProfileName, parsed.body)
        ),
    },
    {
      name: "logprofiles_create_or_update",
      description: "Create or update a log profile in the Azure Monitoring REST API.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      operationId: "LogProfiles_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<LogProfileResource> =>
            client.createOrUpdateLogProfile(parsed.subscriptionId, parsed.logProfileName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LogProfilesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LogProfilesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LogProfilesClient());
