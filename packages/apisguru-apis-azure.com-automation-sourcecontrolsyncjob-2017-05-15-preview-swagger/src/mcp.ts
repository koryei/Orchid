import { z } from "zod";
import {
  SourceControlSyncJobClient,
  ApiError,
  type SourceControlSyncJob,
  type SourceControlSyncJobById,
  type SourceControlSyncJobCreateParameters,
  type SourceControlSyncJobListResult,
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

/** Semantic MCP server exposing every operation of the source control sync job API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-sourcecontrolsyncjob-2017-05-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const JOBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs";

const JOB_PATH = `${JOBS_PATH}/{sourceControlSyncJobId}`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group.");
const automationAccountNameSchema = z.string().min(1).describe("The name of the automation account.");
const sourceControlNameSchema = z.string().min(1).describe("The source control name.");
const sourceControlSyncJobIdSchema = z.string().uuid().describe("The source control sync job id.");

const createParametersSchema: z.ZodType<SourceControlSyncJobCreateParameters> = z
  .object({
    properties: z
      .object({
        commitId: z
          .string()
          .describe(
            "The commit id of the source control sync job. If not syncing to a commitId, enter an empty string."
          ),
      })
      .strict()
      .describe("Definition of create source control sync job properties."),
  })
  .strict()
  .describe("The parameters supplied to the create source control sync job operation.");

const listSyncJobsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    sourceControlName: sourceControlNameSchema,
    filter: z.string().optional().describe("The filter to apply on the operation."),
  })
  .strict();

const syncJobKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    sourceControlName: sourceControlNameSchema,
    sourceControlSyncJobId: sourceControlSyncJobIdSchema,
  })
  .strict();

const createSyncJobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    sourceControlName: sourceControlNameSchema,
    sourceControlSyncJobId: sourceControlSyncJobIdSchema,
    body: createParametersSchema,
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
export function createMcpTools(client: SourceControlSyncJobClient): readonly McpTool[] {
  return [
    {
      name: "source_control_sync_jobs_list",
      description: "Retrieve a list of source control sync jobs.",
      method: "GET",
      path: JOBS_PATH,
      operationId: "SourceControlSyncJob_ListByAutomationAccount",
      inputSchema: listSyncJobsSchema,
      handler: (input) =>
        run(
          listSyncJobsSchema,
          input,
          async (parsed): Promise<SourceControlSyncJobListResult> =>
            client.listSyncJobs({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              sourceControlName: parsed.sourceControlName,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "source_control_sync_jobs_get",
      description: "Retrieve the source control sync job identified by job id.",
      method: "GET",
      path: JOB_PATH,
      operationId: "SourceControlSyncJob_Get",
      inputSchema: syncJobKeySchema,
      handler: (input) =>
        run(
          syncJobKeySchema,
          input,
          async (parsed): Promise<SourceControlSyncJobById> => client.getSyncJob(parsed)
        ),
    },
    {
      name: "source_control_sync_jobs_create",
      description: "Creates the sync job for a source control.",
      method: "PUT",
      path: JOB_PATH,
      operationId: "SourceControlSyncJob_Create",
      inputSchema: createSyncJobSchema,
      handler: (input) =>
        run(
          createSyncJobSchema,
          input,
          async (parsed): Promise<SourceControlSyncJob> =>
            client.createSyncJob(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                automationAccountName: parsed.automationAccountName,
                sourceControlName: parsed.sourceControlName,
                sourceControlSyncJobId: parsed.sourceControlSyncJobId,
              },
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SourceControlSyncJobClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SourceControlSyncJobClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SourceControlSyncJobClient());
