/**
 * Semantic MCP (Model Context Protocol) server surface for the Twilio Studio API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link StudioClient}.
 */
import { z } from "zod";
import { StudioClient } from "./client";

/** A single MCP tool exposing one Studio operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: StudioClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: StudioClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: StudioClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const flowSid = z
  .string()
  .regex(/^FW[0-9a-fA-F]{32}$/)
  .describe("The SID of the Studio Flow (starts with FW, 32 hex characters)");

const engagementSid = z
  .string()
  .regex(/^FN[0-9a-fA-F]{32}$/)
  .describe("The SID of the Studio Engagement (starts with FN, 32 hex characters)");

const executionSid = z
  .string()
  .regex(/^FN[0-9a-fA-F]{32}$/)
  .describe("The SID of the Studio Execution (starts with FN, 32 hex characters)");

const stepSid = z
  .string()
  .regex(/^FT[0-9a-fA-F]{32}$/)
  .describe("The SID of the Studio Step (starts with FT, 32 hex characters)");

const pageSize = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("How many resources to return in each list page (default 50, maximum 1000)");
const page = z.number().int().min(0).optional().describe("The page index, used for client state");
const pageToken = z.string().optional().describe("The page token provided by the API");

const pageQuery = { PageSize: pageSize, Page: page, PageToken: pageToken };

const executionListQuery = {
  ...pageQuery,
  DateCreatedFrom: z
    .string()
    .optional()
    .describe("Only show Execution resources starting on or after this ISO 8601 date-time"),
  DateCreatedTo: z
    .string()
    .optional()
    .describe("Only show Execution resources starting before this ISO 8601 date-time"),
};

const phoneNumber = z.string().min(1).describe("Phone number in E.164 format, e.g. +16175551212");

const parametersJson = z
  .string()
  .optional()
  .describe("A JSON string added to the flow context and readable as variables inside the flow");

const executionStatus = z.enum(["active", "ended"]).describe("Execution status; only `ended` may be set");

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_flows",
    description: "Retrieve a paginated list of all Studio Flows.",
    method: "GET",
    path: "/v1/Flows",
    inputSchema: z.object(pageQuery).strict(),
    handler: (input, client) => client.listFlows(input),
  }),
  defineTool({
    name: "fetch_flow",
    description: "Retrieve a specific Studio Flow by SID.",
    method: "GET",
    path: "/v1/Flows/{Sid}",
    inputSchema: z.object({ Sid: flowSid }).strict(),
    handler: (input, client) => client.fetchFlow(input.Sid),
  }),
  defineTool({
    name: "delete_flow",
    description: "Delete a specific Studio Flow.",
    method: "DELETE",
    path: "/v1/Flows/{Sid}",
    inputSchema: z.object({ Sid: flowSid }).strict(),
    handler: (input, client) => client.deleteFlow(input.Sid),
  }),
  defineTool({
    name: "list_engagements",
    description: "Retrieve a list of all Engagements for a Flow (deprecated Studio resource).",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements",
    inputSchema: z.object({ FlowSid: flowSid, ...pageQuery }).strict(),
    handler: (input, client) => client.listEngagements(input.FlowSid, pageQueryOf(input)),
  }),
  defineTool({
    name: "create_engagement",
    description: "Trigger a new Engagement for a Flow.",
    method: "POST",
    path: "/v1/Flows/{FlowSid}/Engagements",
    inputSchema: z
      .object({ FlowSid: flowSid, To: phoneNumber, From: phoneNumber, Parameters: parametersJson })
      .strict(),
    handler: (input, client) =>
      client.createEngagement(input.FlowSid, { To: input.To, From: input.From, Parameters: input.Parameters }),
  }),
  defineTool({
    name: "fetch_engagement",
    description: "Retrieve a single Engagement by SID.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements/{Sid}",
    inputSchema: z.object({ FlowSid: flowSid, Sid: engagementSid }).strict(),
    handler: (input, client) => client.fetchEngagement(input.FlowSid, input.Sid),
  }),
  defineTool({
    name: "delete_engagement",
    description: "Delete an Engagement and all Steps relating to it.",
    method: "DELETE",
    path: "/v1/Flows/{FlowSid}/Engagements/{Sid}",
    inputSchema: z.object({ FlowSid: flowSid, Sid: engagementSid }).strict(),
    handler: (input, client) => client.deleteEngagement(input.FlowSid, input.Sid),
  }),
  defineTool({
    name: "fetch_engagement_context",
    description: "Retrieve the most recent JSON context for an Engagement.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Context",
    inputSchema: z.object({ FlowSid: flowSid, EngagementSid: engagementSid }).strict(),
    handler: (input, client) => client.fetchEngagementContext(input.FlowSid, input.EngagementSid),
  }),
  defineTool({
    name: "list_engagement_steps",
    description: "Retrieve a list of all Steps for an Engagement.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps",
    inputSchema: z.object({ FlowSid: flowSid, EngagementSid: engagementSid, ...pageQuery }).strict(),
    handler: (input, client) => client.listEngagementSteps(input.FlowSid, input.EngagementSid, pageQueryOf(input)),
  }),
  defineTool({
    name: "fetch_engagement_step",
    description: "Retrieve a single Step of an Engagement.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{Sid}",
    inputSchema: z.object({ FlowSid: flowSid, EngagementSid: engagementSid, Sid: stepSid }).strict(),
    handler: (input, client) => client.fetchEngagementStep(input.FlowSid, input.EngagementSid, input.Sid),
  }),
  defineTool({
    name: "fetch_engagement_step_context",
    description: "Retrieve the JSON context for an Engagement Step.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{StepSid}/Context",
    inputSchema: z.object({ FlowSid: flowSid, EngagementSid: engagementSid, StepSid: stepSid }).strict(),
    handler: (input, client) =>
      client.fetchEngagementStepContext(input.FlowSid, input.EngagementSid, input.StepSid),
  }),
  defineTool({
    name: "list_executions",
    description: "Retrieve a list of all Executions for a Flow, optionally filtered by creation date.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions",
    inputSchema: z.object({ FlowSid: flowSid, ...executionListQuery }).strict(),
    handler: (input, client) =>
      client.listExecutions(input.FlowSid, {
        ...pageQueryOf(input),
        DateCreatedFrom: input.DateCreatedFrom,
        DateCreatedTo: input.DateCreatedTo,
      }),
  }),
  defineTool({
    name: "create_execution",
    description: "Trigger a new Execution for a Flow.",
    method: "POST",
    path: "/v1/Flows/{FlowSid}/Executions",
    inputSchema: z
      .object({ FlowSid: flowSid, To: phoneNumber, From: phoneNumber, Parameters: parametersJson })
      .strict(),
    handler: (input, client) =>
      client.createExecution(input.FlowSid, { To: input.To, From: input.From, Parameters: input.Parameters }),
  }),
  defineTool({
    name: "fetch_execution",
    description: "Retrieve a single Execution by SID.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{Sid}",
    inputSchema: z.object({ FlowSid: flowSid, Sid: executionSid }).strict(),
    handler: (input, client) => client.fetchExecution(input.FlowSid, input.Sid),
  }),
  defineTool({
    name: "update_execution",
    description: "Update the status of an Execution to `ended`.",
    method: "POST",
    path: "/v1/Flows/{FlowSid}/Executions/{Sid}",
    inputSchema: z.object({ FlowSid: flowSid, Sid: executionSid, Status: executionStatus }).strict(),
    handler: (input, client) => client.updateExecution(input.FlowSid, input.Sid, { Status: input.Status }),
  }),
  defineTool({
    name: "delete_execution",
    description: "Delete an Execution and all Steps relating to it.",
    method: "DELETE",
    path: "/v1/Flows/{FlowSid}/Executions/{Sid}",
    inputSchema: z.object({ FlowSid: flowSid, Sid: executionSid }).strict(),
    handler: (input, client) => client.deleteExecution(input.FlowSid, input.Sid),
  }),
  defineTool({
    name: "fetch_execution_context",
    description: "Retrieve the most recent JSON context for an Execution.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Context",
    inputSchema: z.object({ FlowSid: flowSid, ExecutionSid: executionSid }).strict(),
    handler: (input, client) => client.fetchExecutionContext(input.FlowSid, input.ExecutionSid),
  }),
  defineTool({
    name: "list_execution_steps",
    description: "Retrieve a list of all Steps for an Execution.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps",
    inputSchema: z.object({ FlowSid: flowSid, ExecutionSid: executionSid, ...pageQuery }).strict(),
    handler: (input, client) => client.listExecutionSteps(input.FlowSid, input.ExecutionSid, pageQueryOf(input)),
  }),
  defineTool({
    name: "fetch_execution_step",
    description: "Retrieve a single Step of an Execution.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}",
    inputSchema: z.object({ FlowSid: flowSid, ExecutionSid: executionSid, Sid: stepSid }).strict(),
    handler: (input, client) => client.fetchExecutionStep(input.FlowSid, input.ExecutionSid, input.Sid),
  }),
  defineTool({
    name: "fetch_execution_step_context",
    description: "Retrieve the JSON context for an Execution Step.",
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context",
    inputSchema: z.object({ FlowSid: flowSid, ExecutionSid: executionSid, StepSid: stepSid }).strict(),
    handler: (input, client) =>
      client.fetchExecutionStepContext(input.FlowSid, input.ExecutionSid, input.StepSid),
  }),
];

/** Extracts the shared pagination parameters from a validated tool input. */
function pageQueryOf(input: { PageSize?: number; Page?: number; PageToken?: string }): {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
} {
  return { PageSize: input.PageSize, Page: input.Page, PageToken: input.PageToken };
}

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: StudioClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
