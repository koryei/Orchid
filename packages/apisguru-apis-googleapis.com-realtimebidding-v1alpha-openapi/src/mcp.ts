/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * Real-time Bidding API (v1alpha).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link RealtimeBiddingClient}.
 */
import { z } from "zod";
import { RealtimeBiddingClient } from "./client";

/** A single MCP tool exposing one real-time bidding operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: RealtimeBiddingClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: RealtimeBiddingClient) => Promise<unknown>;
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
    handler: (args: unknown, client: RealtimeBiddingClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/**
 * Resource name such as `bidders/17/biddingFunctions/loyalty`.
 * Segments are slash separated; `.`/`..`, empty segments, backslashes,
 * `%` escapes and CR/LF are rejected.
 */
const resourceName = z
  .string()
  .min(3)
  .max(512)
  .regex(/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)+$/, "must be a slash-separated resource name")
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), "traversal is not allowed")
  .describe("Resource name, e.g. bidders/{bidder_account_id}/biddingFunctions/{bidding_function_name}");

const commonQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key of the calling project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the response"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier, at most 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol, e.g. media"),
};

const biddingFunctionState = z
  .enum(["STATE_UNSPECIFIED", "ACTIVE", "ARCHIVED"])
  .describe("Lifecycle state of the bidding function");

const biddingFunctionType = z
  .enum(["FUNCTION_TYPE_UNSPECIFIED", "TURTLEDOVE_SIMULATION_BIDDING_FUNCTION", "FLEDGE_BIDDING_FUNCTION"])
  .describe("Runtime flavour of the bidding function");

const emptyRequest = z.object({}).strict().describe("Empty request body; the API defines no fields");

const biddingFunctionSchema = z
  .object({
    biddingFunction: z.string().describe("Raw JavaScript source code of the bidding function").optional(),
    name: z.string().optional().describe("Resource name of the bidding function"),
    state: biddingFunctionState.optional(),
    type: biddingFunctionType.optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "activate_bidding_function",
    description:
      "Activates an existing bidding function so it is available for invocation in server-side TURTLEDOVE simulations.",
    method: "POST",
    path: "/v1alpha/{name}:activate",
    inputSchema: z.object({ name: resourceName, body: emptyRequest.optional(), ...commonQueryShape }).strict(),
    handler: (input, client) => client.activateBiddingFunction(input.name, {}, input),
  }),
  defineTool({
    name: "archive_bidding_function",
    description:
      "Archives an existing bidding function so it is no longer available for invocation unless reactivated.",
    method: "POST",
    path: "/v1alpha/{name}:archive",
    inputSchema: z.object({ name: resourceName, body: emptyRequest.optional(), ...commonQueryShape }).strict(),
    handler: (input, client) => client.archiveBiddingFunction(input.name, {}, input),
  }),
  defineTool({
    name: "list_bidding_functions",
    description: "Lists the bidding functions that a bidder currently has registered.",
    method: "GET",
    path: "/v1alpha/{parent}/biddingFunctions",
    inputSchema: z
      .object({
        parent: resourceName,
        pageSize: z.number().int().positive().max(1000).optional().describe("Maximum number of results"),
        pageToken: z.string().min(1).optional().describe("Token from a previous list response"),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, client) => client.listBiddingFunctions(input.parent, input),
  }),
  defineTool({
    name: "create_bidding_function",
    description: "Creates a new bidding function for a bidder.",
    method: "POST",
    path: "/v1alpha/{parent}/biddingFunctions",
    inputSchema: z
      .object({ parent: resourceName, body: biddingFunctionSchema, ...commonQueryShape })
      .strict(),
    handler: (input, client) => client.createBiddingFunction(input.parent, input.body, input),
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
  client: RealtimeBiddingClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
