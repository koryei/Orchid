/**
 * Semantic MCP (Model Context Protocol) server surface for the Firebase ML API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link FirebaseMlClient}.
 */
import { z } from "zod";
import { FirebaseMlClient } from "./client";

/** A single MCP tool exposing one Firebase ML operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: FirebaseMlClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: FirebaseMlClient) => Promise<unknown>;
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
    handler: (args: unknown, client: FirebaseMlClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9._~/-]+$/, "Resource names may only contain letters, digits, '.', '_', '~', '-' and '/'")
  .refine(
    (value) => value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
    "Resource names must not contain empty or dot path segments"
  )
  .describe("Operation resource name, for example `operations/abc123` or `projects/p/locations/l/operations/abc123`");

const googleApiQuery = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota accounting."),
  upload_protocol: z.string().optional().describe("Upload protocol for media (e.g. `raw`, `multipart`)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (e.g. `media`, `multipart`)."),
};

const queryShape = z.object(googleApiQuery).strict();

const cancelOperationRequestSchema = z
  .object({})
  .strict()
  .describe("The request message for Operations.CancelOperation; it carries no fields.");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_operation",
    description:
      "Deletes a long-running operation. The client is no longer interested in the result; the operation is not cancelled.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, query: queryShape.optional() }).strict(),
    handler: (input, client) => client.deleteOperation(input.name, input.query ?? {}),
  }),
  defineTool({
    name: "list_operations",
    description:
      "Lists operations that match the specified filter for a parent resource, with optional page size and page token.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        filter: z.string().optional().describe("The standard list filter."),
        pageSize: z.number().int().positive().optional().describe("The standard list page size."),
        pageToken: z.string().optional().describe("The standard list page token."),
        query: queryShape.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listOperations(input.name, {
        ...(input.query ?? {}),
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "cancel_operation",
    description:
      "Starts asynchronous cancellation of a long-running operation. On success the operation keeps existing with an error status of CANCELLED.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z
      .object({
        name: resourceName,
        body: cancelOperationRequestSchema.optional(),
        query: queryShape.optional(),
      })
      .strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body ?? {}, input.query ?? {}),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: FirebaseMlClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
