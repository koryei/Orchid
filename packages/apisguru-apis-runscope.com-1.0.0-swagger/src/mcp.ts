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

/** Semantic MCP server exposing every operation of the Runscope API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-runscope.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const bucketKey = z.string().min(1).describe("Unique identifier for a bucket");
const testId = z.string().min(1).describe("Unique identifier for a test");
const stepId = z.string().min(1).describe("Unique identifier for a test step");
const environmentId = z.string().min(1).describe("Unique identifier for a test environment");
const teamId = z.string().min(1).describe("Unique identifier for team");
const messageId = z.string().min(1).describe("The unique identifier for this message");
const listFilters = {
  count: z.number().int().positive().max(1000).optional().describe("Maximum number of messages to return"),
  since: z.number().int().optional().describe("Only return messages after the given Unix timestamp"),
  before: z.number().int().optional().describe("Only return messages before the given Unix timestamp"),
};

const bucketPath = { bucketKey };
const testPath = { bucketKey, testId };
const stepPath = { bucketKey, testId, stepId };
const envPath = { bucketKey, testId, environmentId };
const teamPath = { teamId };

const newBucketSchema = z
  .object({
    name: z.string().min(1).describe("Name of this bucket"),
    team_id: z.string().min(1).describe("Unique identifier for the team to create this bucket for"),
  })
  .strict();

const environmentSchema = z
  .object({
    name: z.string().min(1).describe("Name of this environment"),
    initial_variables: z.record(z.unknown()).optional().describe("Initial variables of the environment"),
    headers: z.record(z.unknown()).optional().describe("Headers applied to every request"),
    script: z.string().optional().describe("Initial script of the environment"),
    preserve_cookies: z.boolean().optional().describe("Preserve cookies between steps"),
    regions: z.array(z.string()).optional().describe("Region codes used by this environment"),
    retry_on_failure: z.boolean().optional().describe("Retry failed steps"),
    stop_on_failure: z.boolean().optional().describe("Stop after the first failed step"),
    verify_ssl: z.boolean().optional().describe("Validate SSL certificates"),
    webhooks: z.string().optional().describe("Webhook URL of the environment"),
  })
  .strict()
  .passthrough();

const messageSchema = z
  .object({
    request: z
      .object({
        method: z.string().optional(),
        url: z.string().optional(),
        headers: z.record(z.unknown()).optional(),
        body: z.string().optional(),
        body_encoding: z.string().optional(),
        form: z.record(z.unknown()).optional(),
        timestamp: z.number().optional(),
      })
      .strict()
      .optional(),
    response: z
      .object({
        status: z.number().int().optional(),
        reason: z.string().optional(),
        headers: z.record(z.unknown()).optional(),
        body: z.string().optional(),
        body_encoding: z.string().optional(),
        response_time: z.number().optional(),
        timestamp: z.number().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const testSchema = z
  .object({
    name: z.string().min(1).describe("The name for the test"),
    description: z.string().optional().describe("The description for the test"),
    default_environment_id: z.string().optional(),
    trigger_url: z.string().optional(),
    steps: z.array(z.unknown()).optional().describe("Test steps"),
    schedules: z.array(z.unknown()).optional().describe("Test schedules"),
    environments: z.record(z.unknown()).optional().describe("Test environments"),
  })
  .strict()
  .passthrough();

const testStepSchema = z
  .object({
    step_type: z
      .string()
      .min(1)
      .describe("Type of test step -- request, pause, condition, ghost-inspector, or subtest"),
    method: z.string().optional().describe("HTTP method for a request step"),
    url: z.string().optional().describe("URL to request for this step"),
    body: z.string().optional(),
    headers: z.record(z.unknown()).optional(),
    form: z.record(z.unknown()).optional(),
    assertions: z.array(z.unknown()).optional(),
    scripts: z.array(z.string()).optional(),
    before_scripts: z.array(z.string()).optional(),
    variables: z.array(z.unknown()).optional(),
    note: z.string().optional(),
    auth: z.record(z.unknown()).optional(),
  })
  .strict()
  .passthrough();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function buildTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  spec: ToolSpec<Schema>
): McpTool<Schema> {
  const { schema } = spec;
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; "))
        );
      }
      try {
        return textResult(await spec.execute(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const empty = z.object({}).strict();

  return [
    buildTool(client, {
      name: "get_account",
      description: "Information about the authorized account, including owner and team details.",
      method: "GET",
      path: "/account",
      operationId: "getAccount",
      schema: empty,
      execute: (c) => c.getAccount(),
    }),
    buildTool(client, {
      name: "list_buckets",
      description: "Returns the list of buckets associated with the authenticated account.",
      method: "GET",
      path: "/buckets",
      operationId: "listBuckets",
      schema: empty,
      execute: (c) => c.listBuckets(),
    }),
    buildTool(client, {
      name: "create_bucket",
      description: "Create a new bucket for a team.",
      method: "POST",
      path: "/buckets",
      operationId: "createBucket",
      schema: newBucketSchema,
      execute: (c, input) => c.createBucket(input),
    }),
    buildTool(client, {
      name: "get_bucket",
      description: "Returns a single bucket resource by key.",
      method: "GET",
      path: "/buckets/{bucketKey}",
      operationId: "getBucket",
      schema: z.object(bucketPath).strict(),
      execute: (c, input) => c.getBucket(input),
    }),
    buildTool(client, {
      name: "delete_bucket",
      description: "Delete a single bucket resource.",
      method: "DELETE",
      path: "/buckets/{bucketKey}",
      operationId: "deleteBucket",
      schema: z.object(bucketPath).strict(),
      execute: (c, input) => c.deleteBucket(input),
    }),
    buildTool(client, {
      name: "list_shared_environments",
      description: "Returns the list of shared environments for a specified bucket.",
      method: "GET",
      path: "/buckets/{bucketKey}/environments",
      operationId: "listSharedEnvironments",
      schema: z.object(bucketPath).strict(),
      execute: (c, input) => c.listSharedEnvironments(input),
    }),
    buildTool(client, {
      name: "create_shared_environment",
      description: "Create a new shared environment inside a bucket.",
      method: "POST",
      path: "/buckets/{bucketKey}/environments",
      operationId: "createSharedEnvironment",
      schema: z.object({ ...bucketPath, environment: environmentSchema }).strict(),
      execute: (c, input) => c.createSharedEnvironment({ bucketKey: input.bucketKey }, input.environment),
    }),
    buildTool(client, {
      name: "update_shared_environment",
      description: "Update the details of a shared environment.",
      method: "PUT",
      path: "/buckets/{bucketKey}/environments/{environmentId}",
      operationId: "updateSharedEnvironment",
      schema: z.object({ ...bucketPath, environmentId, environment: environmentSchema }).strict(),
      execute: (c, input) =>
        c.updateSharedEnvironment(
          { bucketKey: input.bucketKey, environmentId: input.environmentId },
          input.environment
        ),
    }),
    buildTool(client, {
      name: "list_bucket_errors",
      description: "Retrieve a list of error messages captured in a bucket.",
      method: "GET",
      path: "/buckets/{bucketKey}/errors",
      operationId: "listBucketErrors",
      schema: z.object({ ...bucketPath, ...listFilters }).strict(),
      execute: (c, input) =>
        c.listBucketErrors({
          bucketKey: input.bucketKey,
          count: input.count,
          since: input.since,
          before: input.before,
        }),
    }),
    buildTool(client, {
      name: "list_bucket_messages",
      description: "Retrieve a list of messages captured in a bucket.",
      method: "GET",
      path: "/buckets/{bucketKey}/messages",
      operationId: "listBucketMessages",
      schema: z.object({ ...bucketPath, ...listFilters }).strict(),
      execute: (c, input) =>
        c.listBucketMessages({
          bucketKey: input.bucketKey,
          count: input.count,
          since: input.since,
          before: input.before,
        }),
    }),
    buildTool(client, {
      name: "clear_bucket_messages",
      description: "Clear a bucket by removing all of its messages.",
      method: "DELETE",
      path: "/buckets/{bucketKey}/messages",
      operationId: "clearBucketMessages",
      schema: z.object(bucketPath).strict(),
      execute: (c, input) => c.clearBucketMessages(input),
    }),
    buildTool(client, {
      name: "create_message",
      description: "Create a message inside a bucket.",
      method: "POST",
      path: "/buckets/{bucketKey}/messages",
      operationId: "createMessage",
      schema: z.object({ ...bucketPath, message: messageSchema }).strict(),
      execute: (c, input) => c.createMessage({ bucketKey: input.bucketKey }, input.message),
    }),
    buildTool(client, {
      name: "get_message",
      description: "Retrieve the details for a single message.",
      method: "GET",
      path: "/buckets/{bucketKey}/messages/{messageId}",
      operationId: "getMessage",
      schema: z.object({ bucketKey, messageId }).strict(),
      execute: (c, input) => c.getMessage(input),
    }),
    buildTool(client, {
      name: "list_tests",
      description: "Returns the list of tests for a bucket.",
      method: "GET",
      path: "/buckets/{bucketKey}/tests",
      operationId: "listTests",
      schema: z.object(bucketPath).strict(),
      execute: (c, input) => c.listTests(input),
    }),
    buildTool(client, {
      name: "create_test",
      description: "Create a test inside a bucket.",
      method: "POST",
      path: "/buckets/{bucketKey}/tests",
      operationId: "createTest",
      schema: z.object({ ...bucketPath, test: testSchema }).strict(),
      execute: (c, input) => c.createTest({ bucketKey: input.bucketKey }, input.test),
    }),
    buildTool(client, {
      name: "get_test",
      description: "Retrieve the details of a given test by ID.",
      method: "GET",
      path: "/buckets/{bucketKey}/tests/{testId}",
      operationId: "getTest",
      schema: z.object(testPath).strict(),
      execute: (c, input) => c.getTest(input),
    }),
    buildTool(client, {
      name: "update_test",
      description: "Modify a test's name, description, default environment and steps.",
      method: "PUT",
      path: "/buckets/{bucketKey}/tests/{testId}",
      operationId: "updateTest",
      schema: z.object({ ...testPath, test: testSchema }).strict(),
      execute: (c, input) => c.updateTest({ bucketKey: input.bucketKey, testId: input.testId }, input.test),
    }),
    buildTool(client, {
      name: "delete_test",
      description: "Delete a test including its steps, schedules, environments and results.",
      method: "DELETE",
      path: "/buckets/{bucketKey}/tests/{testId}",
      operationId: "deleteTest",
      schema: z.object(testPath).strict(),
      execute: (c, input) => c.deleteTest(input),
    }),
    buildTool(client, {
      name: "list_test_environments",
      description: "Return the environments belonging to a specific test.",
      method: "GET",
      path: "/buckets/{bucketKey}/tests/{testId}/environments",
      operationId: "listTestEnvironments",
      schema: z.object(testPath).strict(),
      execute: (c, input) => c.listTestEnvironments(input),
    }),
    buildTool(client, {
      name: "create_test_environment",
      description: "Create a new environment for a test.",
      method: "POST",
      path: "/buckets/{bucketKey}/tests/{testId}/environments",
      operationId: "createTestEnvironment",
      schema: z.object({ ...testPath, environment: environmentSchema }).strict(),
      execute: (c, input) =>
        c.createTestEnvironment(
          { bucketKey: input.bucketKey, testId: input.testId },
          input.environment
        ),
    }),
    buildTool(client, {
      name: "update_test_environment",
      description: "Update the details of a test environment.",
      method: "PUT",
      path: "/buckets/{bucketKey}/tests/{testId}/environments/{environmentId}",
      operationId: "updateTestEnvironment",
      schema: z.object({ ...envPath, environment: environmentSchema }).strict(),
      execute: (c, input) =>
        c.updateTestEnvironment(
          { bucketKey: input.bucketKey, testId: input.testId, environmentId: input.environmentId },
          input.environment
        ),
    }),
    buildTool(client, {
      name: "get_test_metrics",
      description: "Return average response times and performance metrics for a test.",
      method: "GET",
      path: "/buckets/{bucketKey}/tests/{testId}/metrics",
      operationId: "getTestMetrics",
      schema: z.object(testPath).strict(),
      execute: (c, input) => c.getTestMetrics(input),
    }),
    buildTool(client, {
      name: "list_test_steps",
      description: "List the test steps of a test.",
      method: "GET",
      path: "/buckets/{bucketKey}/tests/{testId}/steps",
      operationId: "listTestSteps",
      schema: z.object(testPath).strict(),
      execute: (c, input) => c.listTestSteps(input),
    }),
    buildTool(client, {
      name: "create_test_step",
      description: "Add a new step to a test.",
      method: "POST",
      path: "/buckets/{bucketKey}/tests/{testId}/steps",
      operationId: "createTestStep",
      schema: z.object({ ...testPath, step: testStepSchema }).strict(),
      execute: (c, input) => c.createTestStep({ bucketKey: input.bucketKey, testId: input.testId }, input.step),
    }),
    buildTool(client, {
      name: "update_test_step",
      description: "Update the details of a single test step.",
      method: "PUT",
      path: "/buckets/{bucketKey}/tests/{testId}/steps/{stepId}",
      operationId: "updateTestStep",
      schema: z.object({ ...stepPath, step: testStepSchema }).strict(),
      execute: (c, input) =>
        c.updateTestStep(
          { bucketKey: input.bucketKey, testId: input.testId, stepId: input.stepId },
          input.step
        ),
    }),
    buildTool(client, {
      name: "delete_test_step",
      description: "Delete a step from a test.",
      method: "DELETE",
      path: "/buckets/{bucketKey}/tests/{testId}/steps/{stepId}",
      operationId: "deleteTestStep",
      schema: z.object(stepPath).strict(),
      execute: (c, input) => c.deleteTestStep(input),
    }),
    buildTool(client, {
      name: "list_team_agents",
      description: "List currently connected agents associated with a given team.",
      method: "GET",
      path: "/teams/{teamId}/agents",
      operationId: "listTeamAgents",
      schema: z.object(teamPath).strict(),
      execute: (c, input) => c.listTeamAgents(input),
    }),
    buildTool(client, {
      name: "list_team_integrations",
      description: "Returns a list of integrations configured for the team.",
      method: "GET",
      path: "/teams/{teamId}/integrations",
      operationId: "listTeamIntegrations",
      schema: z.object(teamPath).strict(),
      execute: (c, input) => c.listTeamIntegrations(input),
    }),
    buildTool(client, {
      name: "list_team_people",
      description: "List people and integrations associated with a given team.",
      method: "GET",
      path: "/teams/{teamId}/people",
      operationId: "listTeamPeople",
      schema: z.object(teamPath).strict(),
      execute: (c, input) => c.listTeamPeople(input),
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
