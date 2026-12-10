import { z } from "zod";
import {
  ApiError,
  RunbookClient,
  type JobStream,
  type JobStreamListResult,
  type Runbook,
  type RunbookDraft,
  type RunbookDraftUndoEditResult,
  type RunbookListResult,
  type TestJob,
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

/** Semantic MCP server exposing every operation of the Automation Runbook API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-runbook-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
const RUNBOOK_PATH = `${ACCOUNT_PREFIX}/runbooks/{runbookName}`;
const TEST_JOB_PATH = `${RUNBOOK_PATH}/draft/testJob`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of the Azure Resource group.");
const automationAccountNameSchema = z.string().min(1).describe("The name of the automation account.");
const runbookNameSchema = z.string().min(1).describe("The runbook name.");
const jobStreamIdSchema = z
  .string()
  .min(1)
  .describe("The id of the test job stream, e.g. `<guid>_<ticks>_<sequence>`.");

const accountScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
};

const runbookScopeShape = {
  ...accountScopeShape,
  runbookName: runbookNameSchema,
};

const listRunbooksSchema = z.object(accountScopeShape).strict();
const runbookScopeSchema = z.object(runbookScopeShape).strict();

const contentHashSchema = z
  .object({
    algorithm: z.string().optional().describe("The content hash algorithm."),
    value: z.string().optional().describe("The expected hash value of the content."),
  })
  .strict();

const contentLinkSchema = z
  .object({
    contentHash: contentHashSchema.optional().describe("The hash of the runbook content."),
    uri: z.string().optional().describe("The uri of the runbook content."),
    version: z.string().optional().describe("The version of the content."),
  })
  .strict();

const runbookParameterSchema = z
  .object({
    defaultValue: z.string().optional().describe("The default value of the parameter."),
    isMandatory: z.boolean().optional().describe("Whether the parameter is mandatory."),
    position: z.number().int().optional().describe("The position of the parameter."),
    type: z.string().optional().describe("The type of the parameter."),
  })
  .strict();

const runbookDraftSchema = z
  .object({
    creationTime: z.string().optional().describe("The creation time of the runbook draft."),
    draftContentLink: contentLinkSchema.optional().describe("The draft content link."),
    inEdit: z.boolean().optional().describe("Whether the runbook is in edit mode."),
    lastModifiedTime: z.string().optional().describe("The last modified time of the draft."),
    outputTypes: z.array(z.string()).optional().describe("The runbook output types."),
    parameters: z
      .record(runbookParameterSchema)
      .optional()
      .describe("The runbook draft parameters keyed by name."),
  })
  .strict();

const createOrUpdatePropertiesSchema = z
  .object({
    description: z.string().optional().describe("The description of the runbook."),
    draft: runbookDraftSchema.optional().describe("The draft runbook properties."),
    logActivityTrace: z.number().int().optional().describe("The activity-level tracing option."),
    logProgress: z.boolean().optional().describe("The progress log option."),
    logVerbose: z.boolean().optional().describe("The verbose log option."),
    publishContentLink: contentLinkSchema.optional().describe("The published content link."),
    runbookType: z
      .enum(["Script", "Graph", "PowerShellWorkflow", "PowerShell", "GraphPowerShellWorkflow", "GraphPowerShell"])
      .optional()
      .describe("The type of the runbook."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...runbookScopeShape,
    body: z
      .object({
        location: z.string().optional().describe("The location of the resource."),
        name: z.string().optional().describe("The name of the resource."),
        properties: createOrUpdatePropertiesSchema.describe("The runbook properties."),
        tags: z.record(z.string()).optional().describe("The tags attached to the resource."),
      })
      .strict()
      .describe("The create or update parameters for the runbook."),
  })
  .strict();

const updateSchema = z
  .object({
    ...runbookScopeShape,
    body: z
      .object({
        location: z.string().optional().describe("The location of the resource."),
        name: z.string().optional().describe("The name of the resource."),
        properties: z
          .object({
            description: z.string().optional().describe("The description of the runbook."),
            logActivityTrace: z.number().int().optional().describe("The activity-level tracing option."),
            logProgress: z.boolean().optional().describe("The progress log option."),
            logVerbose: z.boolean().optional().describe("The verbose log option."),
          })
          .strict()
          .optional()
          .describe("The update properties of the runbook."),
        tags: z.record(z.string()).optional().describe("The tags attached to the resource."),
      })
      .strict()
      .describe("The update parameters for the runbook."),
  })
  .strict();

const replaceDraftContentSchema = z
  .object({
    ...runbookScopeShape,
    runbookContent: z.string().describe("The PowerShell content of the runbook draft."),
  })
  .strict();

const listStreamsSchema = z
  .object({
    ...runbookScopeShape,
    filter: z.string().optional().describe("The filter to apply on the operation."),
  })
  .strict();

const getStreamSchema = z
  .object({
    ...runbookScopeShape,
    jobStreamId: jobStreamIdSchema,
  })
  .strict();

const createTestJobSchema = z
  .object({
    ...runbookScopeShape,
    body: z
      .object({
        parameters: z.record(z.string()).optional().describe("The parameters of the test job."),
        runOn: z.string().optional().describe("The group name where the job is executed."),
      })
      .strict()
      .describe("The parameters supplied to the create test job operation."),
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
export function createMcpTools(client: RunbookClient): readonly McpTool[] {
  return [
    {
      name: "runbook_list_by_automation_account",
      description: "Retrieves a list of runbooks in an automation account.",
      method: "GET",
      path: `${ACCOUNT_PREFIX}/runbooks`,
      operationId: "Runbook_ListByAutomationAccount",
      inputSchema: listRunbooksSchema,
      handler: (input) =>
        run(
          listRunbooksSchema,
          input,
          async (parsed): Promise<RunbookListResult> =>
            client.listRunbooks(parsed.subscriptionId, parsed.resourceGroupName, parsed.automationAccountName)
        ),
    },
    {
      name: "runbook_delete",
      description: "Deletes the runbook identified by name.",
      method: "DELETE",
      path: RUNBOOK_PATH,
      operationId: "Runbook_Delete",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(runbookScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteRunbook(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.runbookName
          );
          return null;
        }),
    },
    {
      name: "runbook_get",
      description: "Retrieves the runbook identified by runbook name.",
      method: "GET",
      path: RUNBOOK_PATH,
      operationId: "Runbook_Get",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(
          runbookScopeSchema,
          input,
          async (parsed): Promise<Runbook> =>
            client.getRunbook(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName
            )
        ),
    },
    {
      name: "runbook_update",
      description: "Updates the runbook identified by runbook name.",
      method: "PATCH",
      path: RUNBOOK_PATH,
      operationId: "Runbook_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<Runbook> =>
            client.updateRunbook(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName,
              parsed.body
            )
        ),
    },
    {
      name: "runbook_create_or_update",
      description: "Creates the runbook identified by runbook name.",
      method: "PUT",
      path: RUNBOOK_PATH,
      operationId: "Runbook_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<Runbook> =>
            client.createOrUpdateRunbook(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName,
              parsed.body
            )
        ),
    },
    {
      name: "runbook_get_content",
      description: "Retrieves the published content of the runbook identified by runbook name.",
      method: "GET",
      path: `${RUNBOOK_PATH}/content`,
      operationId: "Runbook_GetContent",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(
          runbookScopeSchema,
          input,
          async (parsed): Promise<string> =>
            client.getRunbookContent(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName
            )
        ),
    },
    {
      name: "runbook_draft_get",
      description: "Retrieves the runbook draft identified by runbook name.",
      method: "GET",
      path: `${RUNBOOK_PATH}/draft`,
      operationId: "RunbookDraft_Get",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(
          runbookScopeSchema,
          input,
          async (parsed): Promise<RunbookDraft> =>
            client.getRunbookDraft(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName
            )
        ),
    },
    {
      name: "runbook_draft_get_content",
      description: "Retrieves the content of the runbook draft identified by runbook name.",
      method: "GET",
      path: `${RUNBOOK_PATH}/draft/content`,
      operationId: "RunbookDraft_GetContent",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(
          runbookScopeSchema,
          input,
          async (parsed): Promise<string> =>
            client.getRunbookDraftContent(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName
            )
        ),
    },
    {
      name: "runbook_draft_replace_content",
      description: "Replaces the runbook draft content.",
      method: "PUT",
      path: `${RUNBOOK_PATH}/draft/content`,
      operationId: "RunbookDraft_ReplaceContent",
      inputSchema: replaceDraftContentSchema,
      handler: (input) =>
        run(replaceDraftContentSchema, input, async (parsed): Promise<null> => {
          await client.replaceRunbookDraftContent(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.runbookName,
            parsed.runbookContent
          );
          return null;
        }),
    },
    {
      name: "runbook_draft_publish",
      description: "Publishes the runbook draft.",
      method: "POST",
      path: `${RUNBOOK_PATH}/draft/publish`,
      operationId: "RunbookDraft_Publish",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(runbookScopeSchema, input, async (parsed): Promise<null> => {
          await client.publishRunbookDraft(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.runbookName
          );
          return null;
        }),
    },
    {
      name: "runbook_draft_undo_edit",
      description: "Undoes the draft edit to the last known published state.",
      method: "POST",
      path: `${RUNBOOK_PATH}/draft/undoEdit`,
      operationId: "RunbookDraft_UndoEdit",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(
          runbookScopeSchema,
          input,
          async (parsed): Promise<RunbookDraftUndoEditResult> =>
            client.undoEditRunbookDraft(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName
            )
        ),
    },
    {
      name: "test_job_get",
      description: "Retrieves the test job for the specified runbook.",
      method: "GET",
      path: TEST_JOB_PATH,
      operationId: "TestJob_Get",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(
          runbookScopeSchema,
          input,
          async (parsed): Promise<TestJob> =>
            client.getTestJob(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName
            )
        ),
    },
    {
      name: "test_job_create",
      description: "Creates a test job of the runbook.",
      method: "PUT",
      path: TEST_JOB_PATH,
      operationId: "TestJob_Create",
      inputSchema: createTestJobSchema,
      handler: (input) =>
        run(
          createTestJobSchema,
          input,
          async (parsed): Promise<TestJob> =>
            client.createTestJob(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName,
              parsed.body
            )
        ),
    },
    {
      name: "test_job_resume",
      description: "Resumes the test job.",
      method: "POST",
      path: `${TEST_JOB_PATH}/resume`,
      operationId: "TestJob_Resume",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(runbookScopeSchema, input, async (parsed): Promise<null> => {
          await client.resumeTestJob(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.runbookName
          );
          return null;
        }),
    },
    {
      name: "test_job_stop",
      description: "Stops the test job.",
      method: "POST",
      path: `${TEST_JOB_PATH}/stop`,
      operationId: "TestJob_Stop",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(runbookScopeSchema, input, async (parsed): Promise<null> => {
          await client.stopTestJob(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.runbookName
          );
          return null;
        }),
    },
    {
      name: "test_job_suspend",
      description: "Suspends the test job.",
      method: "POST",
      path: `${TEST_JOB_PATH}/suspend`,
      operationId: "TestJob_Suspend",
      inputSchema: runbookScopeSchema,
      handler: (input) =>
        run(runbookScopeSchema, input, async (parsed): Promise<null> => {
          await client.suspendTestJob(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.runbookName
          );
          return null;
        }),
    },
    {
      name: "test_job_streams_list_by_test_job",
      description: "Retrieves a list of test job streams identified by runbook name.",
      method: "GET",
      path: `${TEST_JOB_PATH}/streams`,
      operationId: "TestJobStreams_ListByTestJob",
      inputSchema: listStreamsSchema,
      handler: (input) =>
        run(
          listStreamsSchema,
          input,
          async (parsed): Promise<JobStreamListResult> =>
            client.listTestJobStreams(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName,
              parsed.filter
            )
        ),
    },
    {
      name: "test_job_streams_get",
      description: "Retrieves a test job stream identified by runbook name and stream id.",
      method: "GET",
      path: `${TEST_JOB_PATH}/streams/{jobStreamId}`,
      operationId: "TestJobStreams_Get",
      inputSchema: getStreamSchema,
      handler: (input) =>
        run(
          getStreamSchema,
          input,
          async (parsed): Promise<JobStream> =>
            client.getTestJobStream(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.runbookName,
              parsed.jobStreamId
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RunbookClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RunbookClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RunbookClient());
