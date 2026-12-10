/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Scheduler API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link CloudSchedulerClient}.
 */
import { z } from "zod";
import { CloudSchedulerClient } from "./client";

/** A single MCP tool exposing one Cloud Scheduler operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CloudSchedulerClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: CloudSchedulerClient) => Promise<unknown>;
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
    handler: (args: unknown, client: CloudSchedulerClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/**
 * Google resource name, e.g. `projects/PROJECT_ID/locations/LOCATION_ID/jobs/JOB_ID`.
 * Segments are validated to block traversal and CRLF injection.
 */
const resourceName = z
  .string()
  .min(1)
  .max(500)
  .refine((value) => !/[\r\n\\]/.test(value), "must not contain CR, LF or backslashes")
  .refine(
    (value) => value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
    "must not contain empty, '.' or '..' path segments"
  )
  .describe("Resource name, e.g. projects/PROJECT_ID/locations/LOCATION_ID/jobs/JOB_ID");

const standardParams = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for server-side applications"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
};

const httpMethod = z
  .enum(["HTTP_METHOD_UNSPECIFIED", "POST", "GET", "HEAD", "PUT", "DELETE", "PATCH", "OPTIONS"])
  .describe("HTTP method used for the target request");

const jobState = z
  .enum(["STATE_UNSPECIFIED", "ENABLED", "PAUSED", "DISABLED", "UPDATE_FAILED"])
  .describe("Output only lifecycle state of the job");

const appEngineRoutingSchema = z
  .object({
    host: z.string().optional(),
    instance: z.string().optional(),
    service: z.string().optional(),
    version: z.string().optional(),
  })
  .strict();

const appEngineHttpTargetSchema = z
  .object({
    appEngineRouting: appEngineRoutingSchema.optional(),
    body: z.string().optional(),
    headers: z.record(z.string(), z.string()).optional(),
    httpMethod: httpMethod.optional(),
    relativeUri: z.string().optional(),
  })
  .strict();

const oauthTokenSchema = z.object({ scope: z.string().optional(), serviceAccountEmail: z.string().optional() }).strict();

const oidcTokenSchema = z
  .object({ audience: z.string().optional(), serviceAccountEmail: z.string().optional() })
  .strict();

const httpTargetSchema = z
  .object({
    body: z.string().optional(),
    headers: z.record(z.string(), z.string()).optional(),
    httpMethod: httpMethod.optional(),
    oauthToken: oauthTokenSchema.optional(),
    oidcToken: oidcTokenSchema.optional(),
    uri: z.string().optional(),
  })
  .strict();

const pubsubTargetSchema = z
  .object({
    attributes: z.record(z.string(), z.string()).optional(),
    data: z.string().optional(),
    topicName: z.string().optional(),
  })
  .strict();

const retryConfigSchema = z
  .object({
    maxBackoffDuration: z.string().optional(),
    maxDoublings: z.number().int().optional(),
    maxRetryDuration: z.string().optional(),
    minBackoffDuration: z.string().optional(),
    retryCount: z.number().int().min(0).max(5).optional(),
  })
  .strict();

const statusSchema = z
  .object({
    code: z.number().int().optional(),
    details: z.array(z.record(z.string(), z.unknown())).optional(),
    message: z.string().optional(),
  })
  .strict();

const jobSchema = z
  .object({
    appEngineHttpTarget: appEngineHttpTargetSchema.optional(),
    attemptDeadline: z.string().optional(),
    description: z.string().max(500).optional(),
    httpTarget: httpTargetSchema.optional(),
    lastAttemptTime: z.string().optional(),
    name: z.string().optional(),
    pubsubTarget: pubsubTargetSchema.optional(),
    retryConfig: retryConfigSchema.optional(),
    schedule: z.string().optional(),
    scheduleTime: z.string().optional(),
    state: jobState.optional(),
    status: statusSchema.optional(),
    timeZone: z.string().optional(),
    userUpdateTime: z.string().optional(),
  })
  .strict();

const emptyRequestSchema = z.object({}).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_job",
    description: "Gets a Cloud Scheduler job by resource name.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...standardParams }).strict(),
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.getJob(name, params);
    },
  }),
  defineTool({
    name: "delete_job",
    description: "Deletes a Cloud Scheduler job.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...standardParams }).strict(),
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.deleteJob(name, params);
    },
  }),
  defineTool({
    name: "patch_job",
    description: "Updates a job, optionally limited by an update mask.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({ name: resourceName, updateMask: z.string().optional(), body: jobSchema, ...standardParams })
      .strict(),
    handler: (input, client) => {
      const { name, updateMask, body, ...params } = input;
      return client.patchJob(name, body, { ...params, updateMask });
    },
  }),
  defineTool({
    name: "list_locations",
    description: "Lists the locations supported by Cloud Scheduler.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({
        name: resourceName,
        filter: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...standardParams,
      })
      .strict(),
    handler: (input, client) => {
      const { name, filter, pageSize, pageToken, ...params } = input;
      return client.listLocations(name, { ...params, filter, pageSize, pageToken });
    },
  }),
  defineTool({
    name: "pause_job",
    description: "Pauses an enabled job so it stops executing.",
    method: "POST",
    path: "/v1/{name}:pause",
    inputSchema: z.object({ name: resourceName, body: emptyRequestSchema.optional(), ...standardParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.pauseJob(name, body ?? {}, params);
    },
  }),
  defineTool({
    name: "resume_job",
    description: "Resumes a paused job and re-enables its schedule.",
    method: "POST",
    path: "/v1/{name}:resume",
    inputSchema: z.object({ name: resourceName, body: emptyRequestSchema.optional(), ...standardParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.resumeJob(name, body ?? {}, params);
    },
  }),
  defineTool({
    name: "run_job",
    description: "Forces a job to run immediately, even if it is already running.",
    method: "POST",
    path: "/v1/{name}:run",
    inputSchema: z.object({ name: resourceName, body: emptyRequestSchema.optional(), ...standardParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.runJob(name, body ?? {}, params);
    },
  }),
  defineTool({
    name: "list_jobs",
    description: "Lists the jobs defined in a location, with pagination.",
    method: "GET",
    path: "/v1/{parent}/jobs",
    inputSchema: z
      .object({
        parent: resourceName,
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...standardParams,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, pageSize, pageToken, ...params } = input;
      return client.listJobs(parent, { ...params, pageSize, pageToken });
    },
  }),
  defineTool({
    name: "create_job",
    description: "Creates a job in a location.",
    method: "POST",
    path: "/v1/{parent}/jobs",
    inputSchema: z.object({ parent: resourceName, body: jobSchema, ...standardParams }).strict(),
    handler: (input, client) => {
      const { parent, body, ...params } = input;
      return client.createJob(parent, body, params);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: CloudSchedulerClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
