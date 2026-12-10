import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type UpdateRun,
  type UpdateRunList,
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

/** Semantic MCP server exposing every operation of the Update Runs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-updateruns-2016-05-01-swagger";
const SERVER_VERSION = "2016.5.1";

const TOP_LEVEL_COLLECTION =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updateRuns";
const TOP_LEVEL_ITEM = `${TOP_LEVEL_COLLECTION}/{runName}`;
const UPDATE_COLLECTION =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updates/{updateName}/updateRuns";
const UPDATE_ITEM = `${UPDATE_COLLECTION}/{runName}`;
const UPDATE_RERUN = `${UPDATE_ITEM}/rerun`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription credentials which uniquely identify the Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).optional().describe("Resource group name.");
const updateLocationSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The name of the update location.");
const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Client API version, e.g. 2016-05-01.");
const runNameSchema = z.string().min(1).describe("Update run identifier.");
const updateNameSchema = z.string().min(1).describe("Name of the update.");

const updateRunsListTopLevelSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    updateLocation: updateLocationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateRunsGetTopLevelSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    updateLocation: updateLocationSchema,
    runName: runNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateRunsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    updateLocation: updateLocationSchema,
    updateName: updateNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateRunsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    updateLocation: updateLocationSchema,
    updateName: updateNameSchema,
    runName: runNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateRunsRerunSchema = updateRunsGetSchema;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
      name: "update_runs_list_top_level",
      description: `Get the list of update runs via GET ${TOP_LEVEL_COLLECTION}.`,
      method: "GET",
      path: TOP_LEVEL_COLLECTION,
      operationId: "UpdateRuns_ListTopLevel",
      inputSchema: updateRunsListTopLevelSchema,
      handler: (input) =>
        run(updateRunsListTopLevelSchema, input, async (parsed): Promise<UpdateRunList> =>
          client.updateRunsListTopLevel({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            updateLocation: parsed.updateLocation,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_runs_get_top_level",
      description: `Get an instance of update run using the ID via GET ${TOP_LEVEL_ITEM}.`,
      method: "GET",
      path: TOP_LEVEL_ITEM,
      operationId: "UpdateRuns_GetTopLevel",
      inputSchema: updateRunsGetTopLevelSchema,
      handler: (input) =>
        run(updateRunsGetTopLevelSchema, input, async (parsed): Promise<UpdateRun> =>
          client.updateRunsGetTopLevel({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            updateLocation: parsed.updateLocation,
            runName: parsed.runName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_runs_list",
      description: `Get the list of update runs for an update via GET ${UPDATE_COLLECTION}.`,
      method: "GET",
      path: UPDATE_COLLECTION,
      operationId: "UpdateRuns_List",
      inputSchema: updateRunsListSchema,
      handler: (input) =>
        run(updateRunsListSchema, input, async (parsed): Promise<UpdateRunList> =>
          client.updateRunsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            updateLocation: parsed.updateLocation,
            updateName: parsed.updateName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_runs_get",
      description: `Get an instance of update run using the ID via GET ${UPDATE_ITEM}.`,
      method: "GET",
      path: UPDATE_ITEM,
      operationId: "UpdateRuns_Get",
      inputSchema: updateRunsGetSchema,
      handler: (input) =>
        run(updateRunsGetSchema, input, async (parsed): Promise<UpdateRun> =>
          client.updateRunsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            updateLocation: parsed.updateLocation,
            updateName: parsed.updateName,
            runName: parsed.runName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_runs_rerun",
      description: `Resume a failed update via POST ${UPDATE_RERUN}.`,
      method: "POST",
      path: UPDATE_RERUN,
      operationId: "UpdateRuns_Rerun",
      inputSchema: updateRunsRerunSchema,
      handler: (input) =>
        run(updateRunsRerunSchema, input, async (parsed) => {
          await client.updateRunsRerun({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            updateLocation: parsed.updateLocation,
            updateName: parsed.updateName,
            runName: parsed.runName,
            apiVersion: parsed.apiVersion,
          });
          return { rerun: "accepted", runName: parsed.runName };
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
