/**
 * Semantic MCP (Model Context Protocol) server surface for the Twilio Content API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link ContentClient}.
 */
import { z } from "zod";
import { ContentClient } from "./client";

/** A single MCP tool exposing one content-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ContentClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ContentClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ContentClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const sid = z
  .string()
  .length(34)
  .regex(/^HX[0-9a-fA-F]{32}$/)
  .describe("The Twilio-provided string that uniquely identifies the Content resource (HX + 32 hex chars)");

const listParams = {
  PageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page. The default is 50, and the maximum is 1000."),
  Page: z.number().int().min(0).optional().describe("The page index. This value is simply for client state."),
  PageToken: z.string().optional().describe("The page token. This is provided by the API."),
};

const listSchema = z.object(listParams).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_content",
    description: "Retrieve a list of Contents belonging to the account used to make the request.",
    method: "GET",
    path: "/v1/Content",
    inputSchema: listSchema,
    handler: (input, client) => client.listContent(input),
  }),
  defineTool({
    name: "delete_content",
    description: "Deletes a Content resource.",
    method: "DELETE",
    path: "/v1/Content/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteContent(input.Sid),
  }),
  defineTool({
    name: "fetch_content",
    description: "Fetch a Content resource by its unique Content Sid.",
    method: "GET",
    path: "/v1/Content/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchContent(input.Sid),
  }),
  defineTool({
    name: "fetch_approval_fetch",
    description: "Fetch a Content resource's approval status by its unique Content Sid.",
    method: "GET",
    path: "/v1/Content/{Sid}/ApprovalRequests",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchApprovalFetch(input.Sid),
  }),
  defineTool({
    name: "list_content_and_approvals",
    description: "Retrieve a list of Contents with approval statuses belonging to the account used to make the request.",
    method: "GET",
    path: "/v1/ContentAndApprovals",
    inputSchema: listSchema,
    handler: (input, client) => client.listContentAndApprovals(input),
  }),
  defineTool({
    name: "list_legacy_content",
    description: "Retrieve a list of Legacy Contents belonging to the account used to make the request.",
    method: "GET",
    path: "/v1/LegacyContent",
    inputSchema: listSchema,
    handler: (input, client) => client.listLegacyContent(input),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ContentClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
