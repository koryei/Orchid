import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Watcher,
  type WatcherListResult,
  type WatcherUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-watcher-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const WATCHERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/watchers";
const WATCHER_PATH = `${WATCHERS_PATH}/{watcherName}`;
const WATCHER_START_PATH = `${WATCHER_PATH}/start`;
const WATCHER_STOP_PATH = `${WATCHER_PATH}/stop`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify Microsoft Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._]+$/)
    .describe("Name of an Azure Resource group."),
  automationAccountName: z.string().min(1).describe("The name of the automation account."),
  apiVersion: z.string().min(1).optional().describe("Client Api Version, defaults to 2015-10-31."),
};

const watcherPropertiesSchema = z
  .object({
    creationTime: z.string().optional().describe("Gets or sets the creation time."),
    description: z.string().optional().describe("Gets or sets the description."),
    executionFrequencyInSeconds: z
      .number()
      .int()
      .optional()
      .describe("Gets or sets the frequency at which the watcher is invoked."),
    lastModifiedBy: z.string().optional().describe("Details of the user who last modified the watcher."),
    lastModifiedTime: z.string().optional().describe("Gets or sets the last modified time."),
    scriptName: z
      .string()
      .optional()
      .describe("Gets or sets the name of the script the watcher is attached to."),
    scriptParameters: z
      .record(z.string())
      .optional()
      .describe("Gets or sets the parameters of the script."),
    scriptRunOn: z
      .string()
      .optional()
      .describe("Gets or sets the name of the hybrid worker group the watcher will run on."),
    status: z.string().optional().describe("Gets the current status of the watcher."),
  })
  .strict();

const watcherSchema = z
  .object({
    etag: z.string().optional().describe("Gets or sets the etag of the resource."),
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    location: z.string().optional().describe("The Azure Region where the resource lives."),
    name: z.string().optional().describe("The name of the resource."),
    properties: watcherPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const updateSchema = z
  .object({
    name: z.string().optional().describe("Gets or sets the name of the resource."),
    properties: z
      .object({
        executionFrequencyInSeconds: z
          .number()
          .int()
          .optional()
          .describe("Gets or sets the frequency at which the watcher is invoked."),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("The filter to apply on the operation."),
  })
  .strict();

const refSchema = z
  .object({ ...scopeShape, watcherName: z.string().min(1).describe("The watcher name.") })
  .strict();

const createSchema = z
  .object({
    ...scopeShape,
    watcherName: z.string().min(1).describe("The watcher name."),
    body: watcherSchema.describe("The create or update parameters for watcher."),
  })
  .strict();

const updateInputSchema = z
  .object({
    ...scopeShape,
    watcherName: z.string().min(1).describe("The watcher name."),
    body: updateSchema.describe("The update parameters for watcher."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function scopeOf(parsed: z.infer<typeof refSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  apiVersion: string | undefined;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    automationAccountName: parsed.automationAccountName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "watcher_list_by_automation_account",
      description: "Retrieve a list of watchers from GET /watchers.",
      method: "GET",
      path: WATCHERS_PATH,
      operationId: "Watcher_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<WatcherListResult> =>
          client.listWatchers({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "watcher_get",
      description: "Retrieve the watcher identified by watcher name from GET /watchers/{watcherName}.",
      method: "GET",
      path: WATCHER_PATH,
      operationId: "Watcher_Get",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<Watcher> =>
          client.getWatcher({ ...scopeOf(parsed), watcherName: parsed.watcherName })
        ),
    },
    {
      name: "watcher_create_or_update",
      description: "Create the watcher identified by watcher name from PUT /watchers/{watcherName}.",
      method: "PUT",
      path: WATCHER_PATH,
      operationId: "Watcher_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Watcher> =>
          client.createOrUpdateWatcher({
            ...scopeOf(parsed),
            watcherName: parsed.watcherName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "watcher_update",
      description: "Update the watcher identified by watcher name from PATCH /watchers/{watcherName}.",
      method: "PATCH",
      path: WATCHER_PATH,
      operationId: "Watcher_Update",
      inputSchema: updateInputSchema,
      handler: (input) =>
        run(updateInputSchema, input, async (parsed): Promise<Watcher> => {
          const body: WatcherUpdateParameters = {
            name: parsed.body.name,
            properties: parsed.body.properties,
          };
          return client.updateWatcher({ ...scopeOf(parsed), watcherName: parsed.watcherName, body });
        }),
    },
    {
      name: "watcher_delete",
      description: "Delete the watcher by name from DELETE /watchers/{watcherName}.",
      method: "DELETE",
      path: WATCHER_PATH,
      operationId: "Watcher_Delete",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<string> => {
          await client.deleteWatcher({ ...scopeOf(parsed), watcherName: parsed.watcherName });
          return "deleted";
        }),
    },
    {
      name: "watcher_start",
      description: "Resume the watcher identified by watcher name from POST /watchers/{watcherName}/start.",
      method: "POST",
      path: WATCHER_START_PATH,
      operationId: "Watcher_Start",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<string> => {
          await client.startWatcher({ ...scopeOf(parsed), watcherName: parsed.watcherName });
          return "started";
        }),
    },
    {
      name: "watcher_stop",
      description: "Stop the watcher identified by watcher name from POST /watchers/{watcherName}/stop.",
      method: "POST",
      path: WATCHER_STOP_PATH,
      operationId: "Watcher_Stop",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<string> => {
          await client.stopWatcher({ ...scopeOf(parsed), watcherName: parsed.watcherName });
          return "stopped";
        }),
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
