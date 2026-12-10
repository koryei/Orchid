/**
 * Semantic MCP (Model Context Protocol) server surface for the GKE Hub API v2alpha.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link GkeHubClient}.
 */
import { z } from "zod";
import { GkeHubClient } from "./client";

/** A single MCP tool exposing one GKE Hub operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: GkeHubClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: GkeHubClient) => Promise<unknown>;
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
    handler: (args: unknown, client: GkeHubClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Resource name, for example projects/my-project/locations/us-east1/operations/op-1");

/** The discovery-system query parameters attached to every GKE Hub endpoint. */
const systemParamShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project for quota and access."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string for server-side quota accounting."),
  upload_protocol: z.string().optional().describe("Upload protocol for media, for example raw or multipart."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media, for example media or multipart."),
};

/** `CancelOperationRequest` has no declared fields but accepts arbitrary message content. */
const cancelOperationRequestSchema = z
  .record(z.string(), z.unknown())
  .default({})
  .describe("The request message for Operations.CancelOperation.");

const getOperationSchema = z.object({ name: resourceName, ...systemParamShape }).strict();

const listLocationsSchema = z
  .object({
    name: resourceName.describe("The resource that owns the locations collection, if applicable."),
    filter: z
      .string()
      .optional()
      .describe('A filter such as "displayName=tokyo", documented in AIP-160.'),
    pageSize: z.number().int().positive().optional().describe("The maximum number of results to return."),
    pageToken: z
      .string()
      .optional()
      .describe("A page token received from the next_page_token field in the response."),
    ...systemParamShape,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: resourceName.describe("The name of the operation's parent resource."),
    filter: z.string().optional().describe("The standard list filter."),
    pageSize: z.number().int().positive().optional().describe("The standard list page size."),
    pageToken: z.string().optional().describe("The standard list page token."),
    ...systemParamShape,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: resourceName.describe("The name of the operation resource to be cancelled."),
    body: cancelOperationRequestSchema,
    ...systemParamShape,
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running GKE Hub operation; poll this to read the operation result.",
    method: "GET",
    path: "/v2alpha/{name}",
    inputSchema: getOperationSchema,
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.getOperation(name, params);
    },
  }),
  defineTool({
    name: "list_locations",
    description: "Lists information about the supported locations for the GKE Hub service.",
    method: "GET",
    path: "/v2alpha/{name}/locations",
    inputSchema: listLocationsSchema,
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.listLocations(name, params);
    },
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations under a parent resource that match the specified filter.",
    method: "GET",
    path: "/v2alpha/{name}/operations",
    inputSchema: listOperationsSchema,
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.listOperations(name, params);
    },
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation on a long-running operation and returns an empty message.",
    method: "POST",
    path: "/v2alpha/{name}:cancel",
    inputSchema: cancelOperationSchema,
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.cancelOperation(name, body, params);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: GkeHubClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
