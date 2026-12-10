/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Data Portability API v1beta.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link DataPortabilityClient}.
 */
import { z } from "zod";
import { DataPortabilityClient } from "./client";

/** A single MCP tool exposing one data-portability operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DataPortabilityClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DataPortabilityClient) => Promise<unknown>;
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
    handler: (args: unknown, client: DataPortabilityClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const commonQueryFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key identifying the project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks"),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Arbitrary string for quota purposes, at most 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media, e.g. raw or multipart"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media, e.g. media or multipart"),
};

const querySchema = z.object(commonQueryFields).strict();

const archiveName = z
  .string()
  .min(1)
  .max(1024)
  .describe(
    "Archive job resource name. Format: archiveJobs/{archive_job}/portabilityArchiveState, where archive_job is the ID returned by the initiate response."
  );

const resetAuthorizationBody = z.object({}).strict();

const initiateBody = z
  .object({
    resources: z
      .array(z.string().min(1))
      .optional()
      .describe("The resources from which you're exporting data. These values have a 1:1 correspondence with the OAuth scopes."),
  })
  .strict();

const retryBody = z.object({}).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "reset_authorization",
    description:
      "Revokes OAuth tokens and resets exhausted scopes for a user/project pair, allowing a new consent request and garbage collection of previous archives.",
    method: "POST",
    path: "/v1beta/authorization:reset",
    inputSchema: z.object({ body: resetAuthorizationBody.optional(), query: querySchema.optional() }).strict(),
    handler: (input, client) => client.resetAuthorization(input.body ?? {}, input.query),
  }),
  defineTool({
    name: "initiate_portability_archive",
    description:
      "Initiates a new Archive job for the Portability API and returns the archive job ID used to poll state or retry.",
    method: "POST",
    path: "/v1beta/portabilityArchive:initiate",
    inputSchema: z.object({ body: initiateBody, query: querySchema.optional() }).strict(),
    handler: (input, client) => client.initiatePortabilityArchive(input.body, input.query),
  }),
  defineTool({
    name: "get_portability_archive_state",
    description:
      "Retrieves the state of an Archive job; once complete it returns the signed URLs of the exported objects.",
    method: "GET",
    path: "/v1beta/{name}",
    inputSchema: z.object({ name: archiveName, query: querySchema.optional() }).strict(),
    handler: (input, client) => client.getPortabilityArchiveState(input.name, input.query),
  }),
  defineTool({
    name: "retry_portability_archive",
    description: "Retries a failed Portability Archive job and returns the archive job ID of the new job.",
    method: "POST",
    path: "/v1beta/{name}:retry",
    inputSchema: z
      .object({ name: archiveName, body: retryBody.optional(), query: querySchema.optional() })
      .strict(),
    handler: (input, client) => client.retryPortabilityArchive(input.name, input.body ?? {}, input.query),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: DataPortabilityClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
