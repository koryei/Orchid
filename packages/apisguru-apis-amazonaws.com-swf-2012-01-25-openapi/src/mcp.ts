/**
 * Semantic MCP server for Amazon Simple Workflow Service (2012-01-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SwfClient,
  OPERATION_IDS,
  targetPath,
  type JsonObject,
  type SwfOperation,
} from "./client";

const DOMAIN = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of the SWF domain that owns the registered types or executions.");
const TASK_LIST = z
  .object({ name: z.string().min(1).max(256) })
  .describe("Task list to poll or count tasks in.");
const TYPE_REF = z
  .object({ name: z.string().min(1).max(256), version: z.string().min(1).max(64) })
  .describe("Type identified by its name and version.");
const EXECUTION = z
  .object({ workflowId: z.string().min(1).max(256), runId: z.string().min(1).max(256) })
  .describe("Workflow execution identified by workflowId and runId.");
const TASK_TOKEN = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque task token from a polled activity or decision task.");
const REGISTRATION_STATUS = z
  .enum(["REGISTERED", "DEPRECATED"])
  .describe("Registration status of the types or domains to list.");
const RESOURCE_ARN = z
  .string()
  .min(1)
  .max(1600)
  .describe("Amazon Resource Name of the SWF domain.");
const TAG = z
  .object({ key: z.string().min(1), value: z.string().min(1) })
  .describe("Tag key/value pair attached to a domain.");
const TIME_FILTER = z
  .object({
    oldestDate: z.string().describe("Oldest start or close timestamp in ISO 8601 form."),
    latestDate: z.string().optional().describe("Latest start or close timestamp."),
  })
  .describe("Time range filter for visibility operations.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SwfClient) => Promise<unknown>;
}

interface ToolMeta {
  readonly summary: string;
  readonly shape: z.ZodRawShape;
}

const OPERATION_META: Record<SwfOperation, ToolMeta> = {
  CountClosedWorkflowExecutions: {
    summary: "Counts closed workflow executions matching the filters.",
    shape: { domain: DOMAIN, startTimeFilter: TIME_FILTER.optional() },
  },
  CountOpenWorkflowExecutions: {
    summary: "Counts open workflow executions matching the filters.",
    shape: { domain: DOMAIN, startTimeFilter: TIME_FILTER },
  },
  CountPendingActivityTasks: {
    summary: "Counts pending activity tasks in a task list.",
    shape: { domain: DOMAIN, taskList: TASK_LIST },
  },
  CountPendingDecisionTasks: {
    summary: "Counts pending decision tasks in a task list.",
    shape: { domain: DOMAIN, taskList: TASK_LIST },
  },
  DeprecateActivityType: {
    summary: "Deprecates an activity type.",
    shape: { domain: DOMAIN, activityType: TYPE_REF },
  },
  DeprecateDomain: {
    summary: "Deprecates a domain and all types registered in it.",
    shape: { name: DOMAIN },
  },
  DeprecateWorkflowType: {
    summary: "Deprecates a workflow type.",
    shape: { domain: DOMAIN, workflowType: TYPE_REF },
  },
  DescribeActivityType: {
    summary: "Describes a registered activity type.",
    shape: { domain: DOMAIN, activityType: TYPE_REF },
  },
  DescribeDomain: {
    summary: "Describes a domain including its status and retention.",
    shape: { name: DOMAIN },
  },
  DescribeWorkflowExecution: {
    summary: "Describes a workflow execution including its statistics.",
    shape: { domain: DOMAIN, execution: EXECUTION },
  },
  DescribeWorkflowType: {
    summary: "Describes a registered workflow type.",
    shape: { domain: DOMAIN, workflowType: TYPE_REF },
  },
  GetWorkflowExecutionHistory: {
    summary: "Returns the paginated history of a workflow execution.",
    shape: { domain: DOMAIN, execution: EXECUTION },
  },
  ListActivityTypes: {
    summary: "Lists activity types registered in a domain.",
    shape: { domain: DOMAIN, registrationStatus: REGISTRATION_STATUS },
  },
  ListClosedWorkflowExecutions: {
    summary: "Lists closed workflow executions in a domain.",
    shape: { domain: DOMAIN, startTimeFilter: TIME_FILTER.optional() },
  },
  ListDomains: {
    summary: "Lists domains registered in the account.",
    shape: { registrationStatus: REGISTRATION_STATUS },
  },
  ListOpenWorkflowExecutions: {
    summary: "Lists open workflow executions in a domain.",
    shape: { domain: DOMAIN, startTimeFilter: TIME_FILTER },
  },
  ListTagsForResource: {
    summary: "Lists the tags attached to a domain.",
    shape: { resourceArn: RESOURCE_ARN },
  },
  ListWorkflowTypes: {
    summary: "Lists workflow types registered in a domain.",
    shape: { domain: DOMAIN, registrationStatus: REGISTRATION_STATUS },
  },
  PollForActivityTask: {
    summary: "Long-polls for an activity task from a task list.",
    shape: { domain: DOMAIN, taskList: TASK_LIST },
  },
  PollForDecisionTask: {
    summary: "Long-polls for a decision task from a task list.",
    shape: { domain: DOMAIN, taskList: TASK_LIST },
  },
  RecordActivityTaskHeartbeat: {
    summary: "Reports activity progress and checks for cancellation.",
    shape: { taskToken: TASK_TOKEN, details: z.string().max(2048).optional().describe("Progress details.") },
  },
  RegisterActivityType: {
    summary: "Registers a new activity type in a domain.",
    shape: { domain: DOMAIN, name: z.string().min(1).max(256).describe("Activity type name."), version: z.string().min(1).max(64).describe("Activity type version.") },
  },
  RegisterDomain: {
    summary: "Registers a new domain.",
    shape: {
      name: DOMAIN,
      workflowExecutionRetentionPeriodInDays: z
        .string()
        .min(1)
        .describe("Days to retain workflow execution history."),
    },
  },
  RegisterWorkflowType: {
    summary: "Registers a new workflow type in a domain.",
    shape: { domain: DOMAIN, name: z.string().min(1).max(256).describe("Workflow type name."), version: z.string().min(1).max(64).describe("Workflow type version.") },
  },
  RequestCancelWorkflowExecution: {
    summary: "Requests cancellation of a workflow execution.",
    shape: {
      domain: DOMAIN,
      workflowId: z.string().min(1).max(256).describe("Workflow id to cancel."),
      runId: z.string().min(1).max(256).optional().describe("Run id to cancel."),
    },
  },
  RespondActivityTaskCanceled: {
    summary: "Marks an activity task as canceled.",
    shape: { taskToken: TASK_TOKEN, details: z.string().max(32768).optional().describe("Cancellation details.") },
  },
  RespondActivityTaskCompleted: {
    summary: "Marks an activity task as completed.",
    shape: { taskToken: TASK_TOKEN, result: z.string().max(32768).optional().describe("Activity result.") },
  },
  RespondActivityTaskFailed: {
    summary: "Marks an activity task as failed.",
    shape: {
      taskToken: TASK_TOKEN,
      reason: z.string().max(256).optional().describe("Failure reason."),
      details: z.string().max(32768).optional().describe("Failure details."),
    },
  },
  RespondDecisionTaskCompleted: {
    summary: "Completes a decision task with the decider's decisions.",
    shape: {
      taskToken: TASK_TOKEN,
      decisions: z.array(z.record(z.unknown())).optional().describe("Decisions made by the decider."),
      executionContext: z.string().max(32768).optional().describe("Context stored in history."),
    },
  },
  SignalWorkflowExecution: {
    summary: "Signals a workflow execution.",
    shape: {
      domain: DOMAIN,
      workflowId: z.string().min(1).max(256).describe("Workflow id to signal."),
      runId: z.string().min(1).max(256).optional().describe("Run id to signal."),
      signalName: z.string().min(1).max(256).describe("Signal name."),
      input: z.string().max(32768).optional().describe("Signal payload."),
    },
  },
  StartWorkflowExecution: {
    summary: "Starts a workflow execution.",
    shape: {
      domain: DOMAIN,
      workflowId: z.string().min(1).max(256).describe("User defined workflow id."),
      workflowType: TYPE_REF,
    },
  },
  TagResource: {
    summary: "Adds tags to a domain.",
    shape: { resourceArn: RESOURCE_ARN, tags: z.array(TAG).min(1).describe("Tags to add.") },
  },
  TerminateWorkflowExecution: {
    summary: "Terminates a workflow execution.",
    shape: {
      domain: DOMAIN,
      workflowId: z.string().min(1).max(256).describe("Workflow id to terminate."),
      runId: z.string().min(1).max(256).optional().describe("Run id to terminate."),
      reason: z.string().max(256).optional().describe("Termination reason."),
    },
  },
  UndeprecateActivityType: {
    summary: "Undeprecates a deprecated activity type.",
    shape: { domain: DOMAIN, activityType: TYPE_REF },
  },
  UndeprecateDomain: {
    summary: "Undeprecates a deprecated domain.",
    shape: { name: DOMAIN },
  },
  UndeprecateWorkflowType: {
    summary: "Undeprecates a deprecated workflow type.",
    shape: { domain: DOMAIN, workflowType: TYPE_REF },
  },
  UntagResource: {
    summary: "Removes tags from a domain.",
    shape: {
      resourceArn: RESOURCE_ARN,
      tagKeys: z.array(z.string().min(1)).min(1).describe("Tag keys to remove."),
    },
  },
};

/** Converts camelCase tool input into the PascalCase SWF JSON body. */
export function toRequestBody(input: JsonObject): JsonObject {
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    body[`${key.charAt(0).toUpperCase()}${key.slice(1)}`] = value;
  }
  return body;
}

type JsonCall = (client: SwfClient, body: JsonObject) => Promise<unknown>;

function call<T>(fn: (input: T) => Promise<unknown>, body: JsonObject): Promise<unknown> {
  return fn(body as T);
}

const OPERATION_CALLS: Record<SwfOperation, JsonCall> = {
  CountClosedWorkflowExecutions: (c, b) => call(c.countClosedWorkflowExecutions.bind(c), b),
  CountOpenWorkflowExecutions: (c, b) => call(c.countOpenWorkflowExecutions.bind(c), b),
  CountPendingActivityTasks: (c, b) => call(c.countPendingActivityTasks.bind(c), b),
  CountPendingDecisionTasks: (c, b) => call(c.countPendingDecisionTasks.bind(c), b),
  DeprecateActivityType: (c, b) => call(c.deprecateActivityType.bind(c), b),
  DeprecateDomain: (c, b) => call(c.deprecateDomain.bind(c), b),
  DeprecateWorkflowType: (c, b) => call(c.deprecateWorkflowType.bind(c), b),
  DescribeActivityType: (c, b) => call(c.describeActivityType.bind(c), b),
  DescribeDomain: (c, b) => call(c.describeDomain.bind(c), b),
  DescribeWorkflowExecution: (c, b) => call(c.describeWorkflowExecution.bind(c), b),
  DescribeWorkflowType: (c, b) => call(c.describeWorkflowType.bind(c), b),
  GetWorkflowExecutionHistory: (c, b) => call(c.getWorkflowExecutionHistory.bind(c), b),
  ListActivityTypes: (c, b) => call(c.listActivityTypes.bind(c), b),
  ListClosedWorkflowExecutions: (c, b) => call(c.listClosedWorkflowExecutions.bind(c), b),
  ListDomains: (c, b) => call(c.listDomains.bind(c), b),
  ListOpenWorkflowExecutions: (c, b) => call(c.listOpenWorkflowExecutions.bind(c), b),
  ListTagsForResource: (c, b) => call(c.listTagsForResource.bind(c), b),
  ListWorkflowTypes: (c, b) => call(c.listWorkflowTypes.bind(c), b),
  PollForActivityTask: (c, b) => call(c.pollForActivityTask.bind(c), b),
  PollForDecisionTask: (c, b) => call(c.pollForDecisionTask.bind(c), b),
  RecordActivityTaskHeartbeat: (c, b) => call(c.recordActivityTaskHeartbeat.bind(c), b),
  RegisterActivityType: (c, b) => call(c.registerActivityType.bind(c), b),
  RegisterDomain: (c, b) => call(c.registerDomain.bind(c), b),
  RegisterWorkflowType: (c, b) => call(c.registerWorkflowType.bind(c), b),
  RequestCancelWorkflowExecution: (c, b) => call(c.requestCancelWorkflowExecution.bind(c), b),
  RespondActivityTaskCanceled: (c, b) => call(c.respondActivityTaskCanceled.bind(c), b),
  RespondActivityTaskCompleted: (c, b) => call(c.respondActivityTaskCompleted.bind(c), b),
  RespondActivityTaskFailed: (c, b) => call(c.respondActivityTaskFailed.bind(c), b),
  RespondDecisionTaskCompleted: (c, b) => call(c.respondDecisionTaskCompleted.bind(c), b),
  SignalWorkflowExecution: (c, b) => call(c.signalWorkflowExecution.bind(c), b),
  StartWorkflowExecution: (c, b) => call(c.startWorkflowExecution.bind(c), b),
  TagResource: (c, b) => call(c.tagResource.bind(c), b),
  TerminateWorkflowExecution: (c, b) => call(c.terminateWorkflowExecution.bind(c), b),
  UndeprecateActivityType: (c, b) => call(c.undeprecateActivityType.bind(c), b),
  UndeprecateDomain: (c, b) => call(c.undeprecateDomain.bind(c), b),
  UndeprecateWorkflowType: (c, b) => call(c.undeprecateWorkflowType.bind(c), b),
  UntagResource: (c, b) => call(c.untagResource.bind(c), b),
};

let sharedClient: SwfClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SwfClient {
  if (sharedClient === null) {
    sharedClient = new SwfClient();
  }
  return sharedClient;
}

function buildTool(operationId: SwfOperation): McpTool {
  const meta = OPERATION_META[operationId];
  const schema = z.object(meta.shape).strict();
  return {
    name: operationId,
    description: `${meta.summary} Calls POST ${targetPath(operationId)}.`,
    method: "POST",
    path: targetPath(operationId),
    inputSchema: schema,
    handler: (input: unknown, client?: SwfClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return OPERATION_CALLS[operationId](active, toRequestBody(parsed));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = OPERATION_IDS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SwfClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
