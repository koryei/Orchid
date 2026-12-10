import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Twilio Studio v2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_studio_v2-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const pageFields = {
  PageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page (default 50, maximum 1000)."),
  Page: z.number().int().min(0).optional().describe("The page index. This value is simply for client state."),
  PageToken: z.string().optional().describe("The page token. This is provided by the API."),
};

const flowSid = z
  .string()
  .regex(/^FW[0-9a-fA-F]{32}$/)
  .describe("The SID of the Flow resource, 34 characters starting with FW.");
const executionSid = z
  .string()
  .regex(/^FN[0-9a-fA-F]{32}$/)
  .describe("The SID of the Execution resource, 34 characters starting with FN.");
const stepSid = z
  .string()
  .regex(/^FT[0-9a-fA-F]{32}$/)
  .describe("The SID of the ExecutionStep resource, 34 characters starting with FT.");
const flowStatus = z.enum(["draft", "published"]).describe("The status of the Flow: draft or published.");
const definition = z
  .union([z.string(), z.record(z.unknown())])
  .describe("JSON representation of the flow definition, as a JSON string or an object.");

const listFlowSchema = z.object({ ...pageFields }).strict();
const createFlowSchema = z
  .object({
    FriendlyName: z.string().min(1).describe("The string that you assigned to describe the Flow."),
    Status: flowStatus,
    Definition: definition,
    CommitMessage: z.string().optional().describe("Description of change made in the revision."),
  })
  .strict();
const flowValidateSchema = z
  .object({
    FriendlyName: z.string().min(1).describe("The string that you assigned to describe the Flow."),
    Status: flowStatus,
    Definition: definition,
    CommitMessage: z.string().optional().describe("Description of change made in the revision."),
  })
  .strict();
const listExecutionSchema = z
  .object({
    FlowSid: flowSid,
    DateCreatedFrom: z
      .string()
      .datetime({ offset: true })
      .optional()
      .describe("Only show Execution resources starting on or after this ISO 8601 date-time."),
    DateCreatedTo: z
      .string()
      .datetime({ offset: true })
      .optional()
      .describe("Only show Execution resources starting before this ISO 8601 date-time."),
    ...pageFields,
  })
  .strict();
const createExecutionSchema = z
  .object({
    FlowSid: flowSid,
    To: z.string().min(1).describe("The contact phone number that starts the Execution."),
    From: z.string().min(1).describe("The Twilio phone number or Messaging Service SID to send from."),
    Parameters: z
      .union([z.string(), z.record(z.unknown())])
      .optional()
      .describe("JSON data added to the Flow context and readable as variables inside the Flow."),
  })
  .strict();
const fetchExecutionContextSchema = z.object({ FlowSid: flowSid, ExecutionSid: executionSid }).strict();
const listExecutionStepSchema = z
  .object({ FlowSid: flowSid, ExecutionSid: executionSid, ...pageFields })
  .strict();
const fetchExecutionStepSchema = z
  .object({ FlowSid: flowSid, ExecutionSid: executionSid, Sid: stepSid })
  .strict();
const fetchExecutionStepContextSchema = z
  .object({ FlowSid: flowSid, ExecutionSid: executionSid, StepSid: stepSid })
  .strict();
const deleteExecutionSchema = z.object({ FlowSid: flowSid, Sid: executionSid }).strict();
const fetchExecutionSchema = z.object({ FlowSid: flowSid, Sid: executionSid }).strict();
const updateExecutionSchema = z
  .object({
    FlowSid: flowSid,
    Sid: executionSid,
    Status: z.literal("ended").describe("The status of the Execution. Can only be ended."),
  })
  .strict();
const deleteFlowSchema = z.object({ Sid: flowSid }).strict();
const fetchFlowSchema = z.object({ Sid: flowSid }).strict();
const updateFlowSchema = z
  .object({
    Sid: flowSid,
    Status: flowStatus,
    FriendlyName: z.string().min(1).optional().describe("The string that you assigned to describe the Flow."),
    Definition: definition.optional(),
    CommitMessage: z.string().optional().describe("Description of change made in the revision."),
  })
  .strict();
const listFlowRevisionSchema = z.object({ Sid: flowSid, ...pageFields }).strict();
const fetchFlowRevisionSchema = z
  .object({
    Sid: flowSid,
    Revision: z
      .string()
      .min(1)
      .describe("Specific revision number, or LatestPublished / LatestRevision."),
  })
  .strict();
const fetchTestUserSchema = z.object({ Sid: flowSid }).strict();
const updateTestUserSchema = z
  .object({
    Sid: flowSid,
    TestUsers: z
      .array(z.string().min(1))
      .describe("List of test user identities that can test draft versions of the flow."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : String(error);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny>(tool: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema,
    handler: (input) => run(tool.inputSchema, input, tool.execute),
  };
}

/** Build the semantic MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "list_flow",
      description: "List every Studio Flow for the account, with optional paging, from GET /v2/Flows.",
      method: "GET",
      path: "/v2/Flows",
      operationId: "ListFlow",
      inputSchema: listFlowSchema,
      execute: (parsed) =>
        client.listFlows({ PageSize: parsed.PageSize, Page: parsed.Page, PageToken: parsed.PageToken }),
    }),
    defineTool({
      name: "create_flow",
      description: "Create a Studio Flow from a definition, friendly name and status via POST /v2/Flows.",
      method: "POST",
      path: "/v2/Flows",
      operationId: "CreateFlow",
      inputSchema: createFlowSchema,
      execute: (parsed) =>
        client.createFlow({
          FriendlyName: parsed.FriendlyName,
          Status: parsed.Status,
          Definition: parsed.Definition,
          CommitMessage: parsed.CommitMessage,
        }),
    }),
    defineTool({
      name: "validate_flow",
      description: "Validate a flow JSON definition before saving it via POST /v2/Flows/Validate.",
      method: "POST",
      path: "/v2/Flows/Validate",
      operationId: "UpdateFlowValidate",
      inputSchema: flowValidateSchema,
      execute: (parsed) =>
        client.updateFlowValidate({
          FriendlyName: parsed.FriendlyName,
          Status: parsed.Status,
          Definition: parsed.Definition,
          CommitMessage: parsed.CommitMessage,
        }),
    }),
    defineTool({
      name: "list_execution",
      description: "List the Executions of a Flow, filtered by creation date, from GET /v2/Flows/{FlowSid}/Executions.",
      method: "GET",
      path: "/v2/Flows/{FlowSid}/Executions",
      operationId: "ListExecution",
      inputSchema: listExecutionSchema,
      execute: (parsed) =>
        client.listExecutions(
          parsed.FlowSid,
          {
            DateCreatedFrom: parsed.DateCreatedFrom,
            DateCreatedTo: parsed.DateCreatedTo,
            PageSize: parsed.PageSize,
            Page: parsed.Page,
            PageToken: parsed.PageToken,
          }
        ),
    }),
    defineTool({
      name: "create_execution",
      description: "Trigger a new Execution of a Flow between two phone numbers via POST /v2/Flows/{FlowSid}/Executions.",
      method: "POST",
      path: "/v2/Flows/{FlowSid}/Executions",
      operationId: "CreateExecution",
      inputSchema: createExecutionSchema,
      execute: (parsed) =>
        client.createExecution(parsed.FlowSid, {
          To: parsed.To,
          From: parsed.From,
          Parameters: parsed.Parameters,
        }),
    }),
    defineTool({
      name: "fetch_execution_context",
      description: "Retrieve the most recent JSON context of an Execution from GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Context.",
      method: "GET",
      path: "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Context",
      operationId: "FetchExecutionContext",
      inputSchema: fetchExecutionContextSchema,
      execute: (parsed) => client.fetchExecutionContext(parsed.FlowSid, parsed.ExecutionSid),
    }),
    defineTool({
      name: "list_execution_step",
      description: "List every Step of an Execution from GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps.",
      method: "GET",
      path: "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps",
      operationId: "ListExecutionStep",
      inputSchema: listExecutionStepSchema,
      execute: (parsed) =>
        client.listExecutionSteps(parsed.FlowSid, parsed.ExecutionSid, {
          PageSize: parsed.PageSize,
          Page: parsed.Page,
          PageToken: parsed.PageToken,
        }),
    }),
    defineTool({
      name: "fetch_execution_step",
      description: "Retrieve a single Step of an Execution from GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}.",
      method: "GET",
      path: "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}",
      operationId: "FetchExecutionStep",
      inputSchema: fetchExecutionStepSchema,
      execute: (parsed) => client.fetchExecutionStep(parsed.FlowSid, parsed.ExecutionSid, parsed.Sid),
    }),
    defineTool({
      name: "fetch_execution_step_context",
      description: "Retrieve the context of an Execution Step from GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context.",
      method: "GET",
      path: "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context",
      operationId: "FetchExecutionStepContext",
      inputSchema: fetchExecutionStepContextSchema,
      execute: (parsed) =>
        client.fetchExecutionStepContext(parsed.FlowSid, parsed.ExecutionSid, parsed.StepSid),
    }),
    defineTool({
      name: "delete_execution",
      description: "Delete an Execution and all of its Steps via DELETE /v2/Flows/{FlowSid}/Executions/{Sid}.",
      method: "DELETE",
      path: "/v2/Flows/{FlowSid}/Executions/{Sid}",
      operationId: "DeleteExecution",
      inputSchema: deleteExecutionSchema,
      execute: (parsed) => client.deleteExecution(parsed.FlowSid, parsed.Sid),
    }),
    defineTool({
      name: "fetch_execution",
      description: "Retrieve one Execution of a Flow from GET /v2/Flows/{FlowSid}/Executions/{Sid}.",
      method: "GET",
      path: "/v2/Flows/{FlowSid}/Executions/{Sid}",
      operationId: "FetchExecution",
      inputSchema: fetchExecutionSchema,
      execute: (parsed) => client.fetchExecution(parsed.FlowSid, parsed.Sid),
    }),
    defineTool({
      name: "update_execution",
      description: "End an Execution by setting its status to ended via POST /v2/Flows/{FlowSid}/Executions/{Sid}.",
      method: "POST",
      path: "/v2/Flows/{FlowSid}/Executions/{Sid}",
      operationId: "UpdateExecution",
      inputSchema: updateExecutionSchema,
      execute: (parsed) => client.updateExecution(parsed.FlowSid, parsed.Sid, { Status: parsed.Status }),
    }),
    defineTool({
      name: "delete_flow",
      description: "Delete a Studio Flow via DELETE /v2/Flows/{Sid}.",
      method: "DELETE",
      path: "/v2/Flows/{Sid}",
      operationId: "DeleteFlow",
      inputSchema: deleteFlowSchema,
      execute: (parsed) => client.deleteFlow(parsed.Sid),
    }),
    defineTool({
      name: "fetch_flow",
      description: "Retrieve a single Studio Flow from GET /v2/Flows/{Sid}.",
      method: "GET",
      path: "/v2/Flows/{Sid}",
      operationId: "FetchFlow",
      inputSchema: fetchFlowSchema,
      execute: (parsed) => client.fetchFlow(parsed.Sid),
    }),
    defineTool({
      name: "update_flow",
      description: "Update a Studio Flow definition, status or friendly name via POST /v2/Flows/{Sid}.",
      method: "POST",
      path: "/v2/Flows/{Sid}",
      operationId: "UpdateFlow",
      inputSchema: updateFlowSchema,
      execute: (parsed) =>
        client.updateFlow(parsed.Sid, {
          Status: parsed.Status,
          FriendlyName: parsed.FriendlyName,
          Definition: parsed.Definition,
          CommitMessage: parsed.CommitMessage,
        }),
    }),
    defineTool({
      name: "list_flow_revision",
      description: "List every revision of a Flow from GET /v2/Flows/{Sid}/Revisions.",
      method: "GET",
      path: "/v2/Flows/{Sid}/Revisions",
      operationId: "ListFlowRevision",
      inputSchema: listFlowRevisionSchema,
      execute: (parsed) =>
        client.listFlowRevisions(parsed.Sid, {
          PageSize: parsed.PageSize,
          Page: parsed.Page,
          PageToken: parsed.PageToken,
        }),
    }),
    defineTool({
      name: "fetch_flow_revision",
      description: "Retrieve one Flow revision from GET /v2/Flows/{Sid}/Revisions/{Revision}.",
      method: "GET",
      path: "/v2/Flows/{Sid}/Revisions/{Revision}",
      operationId: "FetchFlowRevision",
      inputSchema: fetchFlowRevisionSchema,
      execute: (parsed) => client.fetchFlowRevision(parsed.Sid, parsed.Revision),
    }),
    defineTool({
      name: "fetch_test_user",
      description: "Fetch the test users of a Flow from GET /v2/Flows/{Sid}/TestUsers.",
      method: "GET",
      path: "/v2/Flows/{Sid}/TestUsers",
      operationId: "FetchTestUser",
      inputSchema: fetchTestUserSchema,
      execute: (parsed) => client.fetchTestUser(parsed.Sid),
    }),
    defineTool({
      name: "update_test_user",
      description: "Replace the test users of a Flow via POST /v2/Flows/{Sid}/TestUsers.",
      method: "POST",
      path: "/v2/Flows/{Sid}/TestUsers",
      operationId: "UpdateTestUser",
      inputSchema: updateTestUserSchema,
      execute: (parsed) => client.updateTestUser(parsed.Sid, { TestUsers: parsed.TestUsers }),
    }),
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
