import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SourceControlSyncJobStreamById,
  type SourceControlSyncJobStreamsListBySyncJob,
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

/** Semantic MCP server exposing every operation of the sync job streams RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-automation-sourcecontrolsyncjobstreams-2017-05-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const STREAMS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs/{sourceControlSyncJobId}/streams";
const STREAM_PATH = `${STREAMS_PATH}/{streamId}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-05-15-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group");

const automationAccountNameSchema = z.string().min(1).describe("The name of the automation account");

const sourceControlNameSchema = z.string().min(1).describe("The source control name");

const sourceControlSyncJobIdSchema = z
  .string()
  .min(1)
  .describe("The source control sync job id");

const syncJobPathSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
  sourceControlName: sourceControlNameSchema,
  sourceControlSyncJobId: sourceControlSyncJobIdSchema,
} as const;

const listBySyncJobSchema = z
  .object({
    ...syncJobPathSchema,
    apiVersion: apiVersionSchema,
    filter: z.string().optional().describe("The filter to apply on the operation"),
  })
  .strict();

const getStreamSchema = z
  .object({
    ...syncJobPathSchema,
    streamId: z.string().min(1).describe("The id of the sync job stream"),
    apiVersion: apiVersionSchema,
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
      name: "source_control_sync_job_streams_list_by_sync_job",
      description:
        "Retrieves a list of sync job streams identified by sync job id from GET " +
        `${STREAMS_PATH}, supporting the $filter query parameter and nextLink paging.`,
      method: "GET",
      path: STREAMS_PATH,
      operationId: "SourceControlSyncJobStreams_ListBySyncJob",
      inputSchema: listBySyncJobSchema,
      handler: (input) =>
        run(
          listBySyncJobSchema,
          input,
          async (parsed): Promise<SourceControlSyncJobStreamsListBySyncJob> =>
            client.listBySyncJob({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              sourceControlName: parsed.sourceControlName,
              sourceControlSyncJobId: parsed.sourceControlSyncJobId,
              apiVersion: parsed.apiVersion,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "source_control_sync_job_streams_get",
      description:
        "Retrieves a sync job stream identified by stream id from GET " + `${STREAM_PATH}.`,
      method: "GET",
      path: STREAM_PATH,
      operationId: "SourceControlSyncJobStreams_Get",
      inputSchema: getStreamSchema,
      handler: (input) =>
        run(
          getStreamSchema,
          input,
          async (parsed): Promise<SourceControlSyncJobStreamById> =>
            client.getStream({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              sourceControlName: parsed.sourceControlName,
              sourceControlSyncJobId: parsed.sourceControlSyncJobId,
              streamId: parsed.streamId,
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
