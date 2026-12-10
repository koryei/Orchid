import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JobStream,
  type JobStreamListResult,
  type Runbook,
  type RunbookCreateOrUpdateParameters,
  type RunbookDraft,
  type RunbookDraftUndoEditResult,
  type RunbookListResult,
  type RunbookUpdateParameters,
  type TestJob,
  type TestJobCreateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Automation Runbook RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-runbook-2018-06-30-swagger";
const SERVER_VERSION = "0.0.1";

const RUNBOOKS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation" +
  "/automationAccounts/{automationAccountName}/runbooks";
const RUNBOOK_PATH = `${RUNBOOKS_PATH}/{runbookName}`;
const DRAFT_PATH = `${RUNBOOK_PATH}/draft`;
const TEST_JOB_PATH = `${DRAFT_PATH}/testJob`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-30");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group");

const automationAccountNameSchema = z.string().min(1).describe("The name of the automation account");

const runbookNameSchema = z.string().min(1).describe("The runbook name");

const jobStreamIdSchema = z.string().min(1).describe("The job stream id");

const accountScope = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
  apiVersion: apiVersionSchema,
};

const runbookScope = {
  ...accountScope,
  runbookName: runbookNameSchema,
};

const runbookTypeSchema = z
  .enum(["Script", "Graph", "PowerShellWorkflow", "PowerShell", "GraphPowerShellWorkflow", "GraphPowerShell"])
  .describe("The type of the runbook");

const runbookListSchema = z.object(accountScope).strict();

const runbookNameSchema_ = z.object(runbookScope).strict();

const runbookCreateOrUpdateBodySchema = z
  .object({
    location: z.string().optional().describe("The location of the resource"),
    name: z.string().optional().describe("The name of the resource"),
    tags: z.record(z.string()).optional().describe("Tags attached to the resource"),
    properties: z
      .object({
        description: z.string().optional().describe("The description of the runbook"),
        logActivityTrace: z.number().int().optional().describe("The activity-level tracing option"),
        logProgress: z.boolean().optional().describe("Progress log option"),
        logVerbose: z.boolean().optional().describe("Verbose log option"),
        runbookType: runbookTypeSchema,
      })
      .strict(),
  })
  .strict()
  .describe("The create or update parameters for runbook");

const runbookCreateOrUpdateSchema = z
  .object({ ...runbookScope, body: runbookCreateOrUpdateBodySchema })
  .strict();

const runbookUpdateBodySchema = z
  .object({
    location: z.string().optional().describe("The location of the resource"),
    name: z.string().optional().describe("The name of the resource"),
    tags: z.record(z.string()).optional().describe("Tags attached to the resource"),
    properties: z
      .object({
        description: z.string().optional().describe("The description of the runbook"),
        logActivityTrace: z.number().int().optional().describe("The activity-level tracing option"),
        logProgress: z.boolean().optional().describe("Progress log option"),
        logVerbose: z.boolean().optional().describe("Verbose log option"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The update parameters for runbook");

const runbookUpdateSchema = z.object({ ...runbookScope, body: runbookUpdateBodySchema }).strict();

const runbookDraftReplaceContentSchema = z
  .object({ ...runbookScope, content: z.string().describe("The runbook draft content") })
  .strict();

const testJobCreateSchema = z
  .object({
    ...runbookScope,
    body: z
      .object({
        parameters: z.record(z.string()).optional().describe("The parameters of the test job"),
        runOn: z.string().optional().describe("The group name where the job is to be executed"),
      })
      .strict()
      .describe("The parameters supplied to the create test job operation"),
  })
  .strict();

const testJobStreamsListSchema = z
  .object({ ...runbookScope, filter: z.string().optional().describe("The filter to apply on the operation") })
  .strict();

const testJobStreamsGetSchema = z.object({ ...runbookScope, jobStreamId: jobStreamIdSchema }).strict();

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
      name: "runbook_list_by_automation_account",
      description: `Retrieve a list of runbooks from GET ${RUNBOOKS_PATH}.`,
      method: "GET",
      path: RUNBOOKS_PATH,
      operationId: "Runbook_ListByAutomationAccount",
      inputSchema: runbookListSchema,
      handler: (input) =>
        run(runbookListSchema, input, async (parsed): Promise<RunbookListResult> =>
          client.runbookListByAutomationAccount(parsed)
        ),
    },
    {
      name: "runbook_delete",
      description: `Delete the runbook by name with DELETE ${RUNBOOK_PATH}.`,
      method: "DELETE",
      path: RUNBOOK_PATH,
      operationId: "Runbook_Delete",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<undefined> => client.runbookDelete(parsed)),
    },
    {
      name: "runbook_get",
      description: `Retrieve the runbook identified by runbook name from GET ${RUNBOOK_PATH}.`,
      method: "GET",
      path: RUNBOOK_PATH,
      operationId: "Runbook_Get",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<Runbook> => client.runbookGet(parsed)),
    },
    {
      name: "runbook_update",
      description: `Update the runbook identified by runbook name with PATCH ${RUNBOOK_PATH}.`,
      method: "PATCH",
      path: RUNBOOK_PATH,
      operationId: "Runbook_Update",
      inputSchema: runbookUpdateSchema,
      handler: (input) =>
        run(runbookUpdateSchema, input, async (parsed): Promise<Runbook> =>
          client.runbookUpdate({
            ...parsed,
            body: parsed.body as RunbookUpdateParameters,
          })
        ),
    },
    {
      name: "runbook_create_or_update",
      description: `Create the runbook identified by runbook name with PUT ${RUNBOOK_PATH}.`,
      method: "PUT",
      path: RUNBOOK_PATH,
      operationId: "Runbook_CreateOrUpdate",
      inputSchema: runbookCreateOrUpdateSchema,
      handler: (input) =>
        run(runbookCreateOrUpdateSchema, input, async (parsed): Promise<Runbook> =>
          client.runbookCreateOrUpdate({
            ...parsed,
            body: parsed.body as RunbookCreateOrUpdateParameters,
          })
        ),
    },
    {
      name: "runbook_get_content",
      description: `Retrieve the content of the runbook from GET ${RUNBOOK_PATH}/content.`,
      method: "GET",
      path: `${RUNBOOK_PATH}/content`,
      operationId: "Runbook_GetContent",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<string> => client.runbookGetContent(parsed)),
    },
    {
      name: "runbook_draft_get",
      description: `Retrieve the runbook draft from GET ${DRAFT_PATH}.`,
      method: "GET",
      path: DRAFT_PATH,
      operationId: "RunbookDraft_Get",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<RunbookDraft> => client.runbookDraftGet(parsed)),
    },
    {
      name: "runbook_draft_get_content",
      description: `Retrieve the runbook draft content from GET ${DRAFT_PATH}/content.`,
      method: "GET",
      path: `${DRAFT_PATH}/content`,
      operationId: "RunbookDraft_GetContent",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<string> =>
          client.runbookDraftGetContent(parsed)
        ),
    },
    {
      name: "runbook_draft_replace_content",
      description: `Replace the runbook draft content with PUT ${DRAFT_PATH}/content.`,
      method: "PUT",
      path: `${DRAFT_PATH}/content`,
      operationId: "RunbookDraft_ReplaceContent",
      inputSchema: runbookDraftReplaceContentSchema,
      handler: (input) =>
        run(runbookDraftReplaceContentSchema, input, async (parsed): Promise<string | undefined> =>
          client.runbookDraftReplaceContent(parsed)
        ),
    },
    {
      name: "test_job_get",
      description: `Retrieve the test job for the runbook from GET ${TEST_JOB_PATH}.`,
      method: "GET",
      path: TEST_JOB_PATH,
      operationId: "TestJob_Get",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<TestJob> => client.testJobGet(parsed)),
    },
    {
      name: "test_job_create",
      description: `Create a test job of the runbook with PUT ${TEST_JOB_PATH}.`,
      method: "PUT",
      path: TEST_JOB_PATH,
      operationId: "TestJob_Create",
      inputSchema: testJobCreateSchema,
      handler: (input) =>
        run(testJobCreateSchema, input, async (parsed): Promise<TestJob> =>
          client.testJobCreate({
            ...parsed,
            body: parsed.body as TestJobCreateParameters,
          })
        ),
    },
    {
      name: "test_job_resume",
      description: `Resume the test job with POST ${TEST_JOB_PATH}/resume.`,
      method: "POST",
      path: `${TEST_JOB_PATH}/resume`,
      operationId: "TestJob_Resume",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<undefined> => client.testJobResume(parsed)),
    },
    {
      name: "test_job_stop",
      description: `Stop the test job with POST ${TEST_JOB_PATH}/stop.`,
      method: "POST",
      path: `${TEST_JOB_PATH}/stop`,
      operationId: "TestJob_Stop",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<undefined> => client.testJobStop(parsed)),
    },
    {
      name: "test_job_streams_list_by_test_job",
      description: `Retrieve a list of test job streams from GET ${TEST_JOB_PATH}/streams.`,
      method: "GET",
      path: `${TEST_JOB_PATH}/streams`,
      operationId: "TestJobStreams_ListByTestJob",
      inputSchema: testJobStreamsListSchema,
      handler: (input) =>
        run(testJobStreamsListSchema, input, async (parsed): Promise<JobStreamListResult> =>
          client.testJobStreamsListByTestJob(parsed)
        ),
    },
    {
      name: "test_job_streams_get",
      description: `Retrieve one test job stream from GET ${TEST_JOB_PATH}/streams/{jobStreamId}.`,
      method: "GET",
      path: `${TEST_JOB_PATH}/streams/{jobStreamId}`,
      operationId: "TestJobStreams_Get",
      inputSchema: testJobStreamsGetSchema,
      handler: (input) =>
        run(testJobStreamsGetSchema, input, async (parsed): Promise<JobStream> =>
          client.testJobStreamsGet(parsed)
        ),
    },
    {
      name: "test_job_suspend",
      description: `Suspend the test job with POST ${TEST_JOB_PATH}/suspend.`,
      method: "POST",
      path: `${TEST_JOB_PATH}/suspend`,
      operationId: "TestJob_Suspend",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<undefined> => client.testJobSuspend(parsed)),
    },
    {
      name: "runbook_draft_undo_edit",
      description: `Undo the draft edit to the last known published state with POST ${DRAFT_PATH}/undoEdit.`,
      method: "POST",
      path: `${DRAFT_PATH}/undoEdit`,
      operationId: "RunbookDraft_UndoEdit",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<RunbookDraftUndoEditResult> =>
          client.runbookDraftUndoEdit(parsed)
        ),
    },
    {
      name: "runbook_publish",
      description: `Publish the runbook draft with POST ${RUNBOOK_PATH}/publish.`,
      method: "POST",
      path: `${RUNBOOK_PATH}/publish`,
      operationId: "Runbook_Publish",
      inputSchema: runbookNameSchema_,
      handler: (input) =>
        run(runbookNameSchema_, input, async (parsed): Promise<undefined> => client.runbookPublish(parsed)),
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
