import { z } from "zod";
import {
  ApiError,
  CloudDebuggerClient,
  type Breakpoint,
  type ClientOptions,
  type RegisterDebuggeeRequest,
  type UpdateActiveBreakpointRequest,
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

/** Semantic MCP server exposing every operation of the Cloud Debugger API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-clouddebugger-v2-openapi";
const SERVER_VERSION = "2.0.0";

/** Path identifier segment (debuggee id, breakpoint id). */
const idSegment = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

/** Google-standard system query parameters shared by every operation. */
const googleQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().optional().describe("API key."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota user identifier."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const sourceLocationSchema: z.ZodType<Record<string, unknown>> = z.object({
  column: z.number().int().optional(),
  line: z.number().int().optional(),
  path: z.string().optional(),
});

const statusMessageSchema: z.ZodType<Record<string, unknown>> = z.object({
  description: z.object({ format: z.string().optional(), parameters: z.array(z.string()).optional() }).optional(),
  isError: z.boolean().optional(),
  refersTo: z.string().optional(),
});

const variableSchema: z.ZodType<Record<string, unknown>> = z.lazy(() =>
  z.object({
    members: z.array(variableSchema).optional(),
    name: z.string().optional(),
    status: statusMessageSchema.optional(),
    type: z.string().optional(),
    value: z.string().optional(),
    varTableIndex: z.number().int().optional(),
  })
);

const stackFrameSchema = z.object({
  arguments: z.array(variableSchema).optional(),
  function: z.string().optional(),
  locals: z.array(variableSchema).optional(),
  location: sourceLocationSchema.optional(),
});

const breakpointSchema = z.object({
  action: z.enum(["CAPTURE", "LOG"]).optional(),
  canaryExpireTime: z.string().optional(),
  condition: z.string().optional(),
  createTime: z.string().optional(),
  evaluatedExpressions: z.array(variableSchema).optional(),
  expressions: z.array(z.string()).optional(),
  finalTime: z.string().optional(),
  id: z.string().optional(),
  isFinalState: z.boolean().optional(),
  labels: z.record(z.string()).optional(),
  location: sourceLocationSchema.optional(),
  logLevel: z.enum(["INFO", "WARNING", "ERROR"]).optional(),
  logMessageFormat: z.string().optional(),
  stackFrames: z.array(stackFrameSchema).optional(),
  state: z
    .enum([
      "STATE_UNSPECIFIED",
      "STATE_CANARY_PENDING_AGENTS",
      "STATE_CANARY_ACTIVE",
      "STATE_ROLLING_TO_ALL",
      "STATE_IS_FINAL",
    ])
    .optional(),
  status: statusMessageSchema.optional(),
  userEmail: z.string().optional(),
  variableTable: z.array(variableSchema).optional(),
});

const debuggeeSchema = z.object({
  agentVersion: z.string().optional(),
  canaryMode: z.string().optional(),
  description: z.string().optional(),
  id: z.string().optional(),
  isDisabled: z.boolean().optional(),
  isInactive: z.boolean().optional(),
  labels: z.record(z.string()).optional(),
  project: z.string().optional(),
  status: statusMessageSchema.optional(),
  uniquifier: z.string().optional(),
});

const registerSchema = z
  .object({
    body: z.object({ debuggee: debuggeeSchema.optional() }),
    params: z.object(googleQueryShape).optional(),
  })
  .strict();

const controllerListSchema = z
  .object({
    debuggeeId: idSegment("debuggeeId", "gcp:my-project:us-central1:app"),
    agentId: z.string().optional(),
    successOnTimeout: z.boolean().optional(),
    waitToken: z.string().optional(),
    params: z.object(googleQueryShape).optional(),
  })
  .strict();

const controllerUpdateSchema = z
  .object({
    debuggeeId: idSegment("debuggeeId", "gcp:my-project:us-central1:app"),
    id: idSegment("breakpoint id", "b-0001"),
    body: z.object({ breakpoint: breakpointSchema.optional() }),
    params: z.object(googleQueryShape).optional(),
  })
  .strict();

const debuggeesListSchema = z
  .object({
    clientVersion: z.string().optional(),
    includeInactive: z.boolean().optional(),
    project: z.string().optional(),
    params: z.object(googleQueryShape).optional(),
  })
  .strict();

const debuggerListSchema = z
  .object({
    debuggeeId: idSegment("debuggeeId", "gcp:my-project:us-central1:app"),
    actionValue: z.enum(["CAPTURE", "LOG"]).optional(),
    clientVersion: z.string().optional(),
    includeAllUsers: z.boolean().optional(),
    includeInactive: z.boolean().optional(),
    stripResults: z.boolean().optional(),
    waitToken: z.string().optional(),
    params: z.object(googleQueryShape).optional(),
  })
  .strict();

const setBreakpointSchema = z
  .object({
    debuggeeId: idSegment("debuggeeId", "gcp:my-project:us-central1:app"),
    body: breakpointSchema,
    canaryOption: z
      .enum(["CANARY_OPTION_UNSPECIFIED", "CANARY_OPTION_TRY_ENABLE", "CANARY_OPTION_TRY_DISABLE"])
      .optional(),
    clientVersion: z.string().optional(),
    params: z.object(googleQueryShape).optional(),
  })
  .strict();

const breakpointIdSchema = z
  .object({
    debuggeeId: idSegment("debuggeeId", "gcp:my-project:us-central1:app"),
    breakpointId: idSegment("breakpointId", "b-0001"),
    clientVersion: z.string().optional(),
    params: z.object(googleQueryShape).optional(),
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
export function createMcpTools(client: CloudDebuggerClient): readonly McpTool[] {
  return [
    {
      name: "controller_debuggees_register",
      description:
        "Registers the debuggee with the controller service so agents attached to the same application share one stable debuggee_id.",
      method: "POST",
      path: "/v2/controller/debuggees/register",
      operationId: "clouddebugger.controller.debuggees.register",
      inputSchema: registerSchema,
      handler: (input) =>
        run(registerSchema, input, async (parsed) =>
          client.controllerDebuggeesRegister(
            parsed.body as RegisterDebuggeeRequest,
            parsed.params ?? {}
          )
        ),
    },
    {
      name: "controller_breakpoints_list",
      description:
        "Returns the list of all active breakpoints for the debuggee, optionally blocking on a wait token until the list changes.",
      method: "GET",
      path: "/v2/controller/debuggees/{debuggeeId}/breakpoints",
      operationId: "clouddebugger.controller.debuggees.breakpoints.list",
      inputSchema: controllerListSchema,
      handler: (input) =>
        run(controllerListSchema, input, async (parsed) =>
          client.controllerBreakpointsList(
            parsed.debuggeeId,
            {
              ...(parsed.params ?? {}),
              agentId: parsed.agentId,
              successOnTimeout: parsed.successOnTimeout,
              waitToken: parsed.waitToken,
            }
          )
        ),
    },
    {
      name: "controller_breakpoints_update",
      description:
        "Updates the breakpoint state or mutable fields, echoing the entire Breakpoint message back to the controller.",
      method: "PUT",
      path: "/v2/controller/debuggees/{debuggeeId}/breakpoints/{id}",
      operationId: "clouddebugger.controller.debuggees.breakpoints.update",
      inputSchema: controllerUpdateSchema,
      handler: (input) =>
        run(controllerUpdateSchema, input, async (parsed) =>
          client.controllerBreakpointsUpdate(
            parsed.debuggeeId,
            parsed.id,
            parsed.body as UpdateActiveBreakpointRequest,
            parsed.params ?? {}
          )
        ),
    },
    {
      name: "debugger_debuggees_list",
      description: "Lists all the debuggees that the user has access to, optionally including inactive ones.",
      method: "GET",
      path: "/v2/debugger/debuggees",
      operationId: "clouddebugger.debugger.debuggees.list",
      inputSchema: debuggeesListSchema,
      handler: (input) =>
        run(debuggeesListSchema, input, async (parsed) =>
          client.debuggerDebuggeesList({
            ...(parsed.params ?? {}),
            clientVersion: parsed.clientVersion,
            includeInactive: parsed.includeInactive,
            project: parsed.project,
          })
        ),
    },
    {
      name: "debugger_breakpoints_list",
      description:
        "Lists all breakpoints for the debuggee, filterable by action, user, active state and wait token.",
      method: "GET",
      path: "/v2/debugger/debuggees/{debuggeeId}/breakpoints",
      operationId: "clouddebugger.debugger.debuggees.breakpoints.list",
      inputSchema: debuggerListSchema,
      handler: (input) =>
        run(debuggerListSchema, input, async (parsed) =>
          client.debuggerBreakpointsList(parsed.debuggeeId, {
            ...(parsed.params ?? {}),
            actionValue: parsed.actionValue,
            clientVersion: parsed.clientVersion,
            includeAllUsers: parsed.includeAllUsers,
            includeInactive: parsed.includeInactive,
            stripResults: parsed.stripResults,
            waitToken: parsed.waitToken,
          })
        ),
    },
    {
      name: "debugger_breakpoints_set",
      description: "Sets the breakpoint to the debuggee and returns the created breakpoint resource.",
      method: "POST",
      path: "/v2/debugger/debuggees/{debuggeeId}/breakpoints/set",
      operationId: "clouddebugger.debugger.debuggees.breakpoints.set",
      inputSchema: setBreakpointSchema,
      handler: (input) =>
        run(setBreakpointSchema, input, async (parsed) =>
          client.debuggerBreakpointsSet(parsed.debuggeeId, parsed.body as Breakpoint, {
            ...(parsed.params ?? {}),
            canaryOption: parsed.canaryOption,
            clientVersion: parsed.clientVersion,
          })
        ),
    },
    {
      name: "debugger_breakpoints_delete",
      description: "Deletes the breakpoint from the debuggee.",
      method: "DELETE",
      path: "/v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}",
      operationId: "clouddebugger.debugger.debuggees.breakpoints.delete",
      inputSchema: breakpointIdSchema,
      handler: (input) =>
        run(breakpointIdSchema, input, async (parsed) =>
          client.debuggerBreakpointsDelete(parsed.debuggeeId, parsed.breakpointId, {
            ...(parsed.params ?? {}),
            clientVersion: parsed.clientVersion,
          })
        ),
    },
    {
      name: "debugger_breakpoints_get",
      description: "Gets breakpoint information for a single breakpoint of a debuggee.",
      method: "GET",
      path: "/v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}",
      operationId: "clouddebugger.debugger.debuggees.breakpoints.get",
      inputSchema: breakpointIdSchema,
      handler: (input) =>
        run(breakpointIdSchema, input, async (parsed) =>
          client.debuggerBreakpointsGet(parsed.debuggeeId, parsed.breakpointId, {
            ...(parsed.params ?? {}),
            clientVersion: parsed.clientVersion,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudDebuggerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudDebuggerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudDebuggerClient());

export type { ClientOptions };
