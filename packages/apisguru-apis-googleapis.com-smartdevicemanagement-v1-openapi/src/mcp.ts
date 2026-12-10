/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Smart
 * Device Management API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link SmartDeviceManagementClient}.
 */
import { z } from "zod";
import { SmartDeviceManagementClient } from "./client";

/** A single MCP tool exposing one Smart Device Management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: SmartDeviceManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: SmartDeviceManagementClient) => Promise<unknown>;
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
    handler: (args: unknown, client: SmartDeviceManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe('Full Google resource name, e.g. "enterprises/XYZ/structures/ABC/rooms/123".');

const parentName = z
  .string()
  .min(1)
  .max(512)
  .describe('Parent Google resource name, e.g. "enterprises/XYZ" or "enterprises/XYZ/structures/ABC".');

const filter = z
  .string()
  .min(1)
  .max(512)
  .optional()
  .describe('Optional filter expression, e.g. "customName=wing".');

const systemParams = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key for the project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier (max 40 characters)."),
  upload_protocol: z.string().optional().describe('Upload protocol for media (e.g. "raw", "multipart").'),
  uploadType: z.string().optional().describe('Legacy upload protocol for media (e.g. "media", "multipart").'),
};

const traits = z.record(z.string(), z.unknown()).describe("Arbitrary trait bag keyed by trait name.");

const executeCommandBody = z
  .object({
    command: z.string().min(1).describe("Fully qualified protobuf command message name."),
    params: traits.optional().describe("Command message parameters represented as a Struct."),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_room",
    description: "Gets a room managed by the enterprise.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...systemParams }).strict(),
    handler: (input, client) => client.getRoom(input.name, input),
  }),
  defineTool({
    name: "execute_device_command",
    description: "Executes a command to a device managed by the enterprise.",
    method: "POST",
    path: "/v1/{name}:executeCommand",
    inputSchema: z.object({ name: resourceName, body: executeCommandBody, ...systemParams }).strict(),
    handler: (input, client) => client.executeCommand(input.name, input.body, input),
  }),
  defineTool({
    name: "list_devices",
    description: "Lists devices managed by the enterprise.",
    method: "GET",
    path: "/v1/{parent}/devices",
    inputSchema: z.object({ parent: parentName, filter, ...systemParams }).strict(),
    handler: (input, client) => client.listDevices(input.parent, input.filter, input),
  }),
  defineTool({
    name: "list_rooms",
    description: "Lists rooms managed by the enterprise.",
    method: "GET",
    path: "/v1/{parent}/rooms",
    inputSchema: z.object({ parent: parentName, ...systemParams }).strict(),
    handler: (input, client) => client.listRooms(input.parent, input),
  }),
  defineTool({
    name: "list_structures",
    description: "Lists structures managed by the enterprise.",
    method: "GET",
    path: "/v1/{parent}/structures",
    inputSchema: z.object({ parent: parentName, filter, ...systemParams }).strict(),
    handler: (input, client) => client.listStructures(input.parent, input.filter, input),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: SmartDeviceManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
