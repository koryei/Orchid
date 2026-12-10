import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ExecuteResponse,
  type ExposedActionResponse,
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

/** Semantic MCP server exposing every operation of the Zapier NLA API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-zapier.com-nla-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const idSchema = z
  .string()
  .regex(/^[A-Z0-9]{26}$/, "Expected a 26 character uppercase alphanumeric id");

const checkSchema = z.object({}).strict();

const configurationLinkSchema = z.object({}).strict();

const executionLogSchema = z
  .object({
    execution_log_id: idSchema.describe("Execution log id, e.g. 01ARZ3NDEKTSV4RRFFQ69G5FAV"),
  })
  .strict();

const exposedActionsSchema = z.object({}).strict();

const executeSchema = z
  .object({
    exposed_app_action_id: idSchema.describe("Exposed app action id, e.g. 01ARZ3NDEKTSV4RRFFQ69G5FAV"),
    instructions: z
      .string()
      .min(1)
      .describe("Plain english instructions. Provide as much detail as possible."),
    preview_only: z
      .boolean()
      .optional()
      .describe("If true, do not execute the action, only return the resolved params."),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "check",
      description: "Test that the Zapier NLA API and the supplied auth are working (GET /api/v1/check/).",
      method: "GET",
      path: "/api/v1/check/",
      operationId: "check",
      inputSchema: checkSchema,
      handler: (input) => run(checkSchema, input, async (): Promise<unknown> => client.check()),
    },
    {
      name: "get_configuration_link",
      description:
        "Get a link to configure more actions for this account (GET /api/v1/configuration-link/).",
      method: "GET",
      path: "/api/v1/configuration-link/",
      operationId: "get_configuration_link",
      inputSchema: configurationLinkSchema,
      handler: (input) =>
        run(configurationLinkSchema, input, async (): Promise<unknown> => client.getConfigurationLink()),
    },
    {
      name: "get_execution_log_endpoint",
      description:
        "Get the execution log for a given execution log id (GET /api/v1/execution-log/{execution_log_id}/).",
      method: "GET",
      path: "/api/v1/execution-log/{execution_log_id}/",
      operationId: "get_execution_log_endpoint",
      inputSchema: executionLogSchema,
      handler: (input) =>
        run(
          executionLogSchema,
          input,
          async (parsed): Promise<ExecuteResponse> => client.getExecutionLog(parsed.execution_log_id)
        ),
    },
    {
      name: "list_exposed_actions",
      description:
        "List all currently exposed actions for the given account (GET /api/v1/exposed/).",
      method: "GET",
      path: "/api/v1/exposed/",
      operationId: "list_exposed_actions",
      inputSchema: exposedActionsSchema,
      handler: (input) =>
        run(
          exposedActionsSchema,
          input,
          async (): Promise<ExposedActionResponse> => client.listExposedActions()
        ),
    },
    {
      name: "execute_app_action_endpoint",
      description:
        "Give a plain english description of the exact action to run and execute it (POST /api/v1/exposed/{exposed_app_action_id}/execute/).",
      method: "POST",
      path: "/api/v1/exposed/{exposed_app_action_id}/execute/",
      operationId: "execute_app_action_endpoint",
      inputSchema: executeSchema,
      handler: (input) =>
        run(executeSchema, input, async (parsed): Promise<ExecuteResponse> =>
          client.executeAppAction(parsed.exposed_app_action_id, {
            instructions: parsed.instructions,
            preview_only: parsed.preview_only,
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
