/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Play
 * Integrity API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link PlayIntegrityClient}.
 */
import { z } from "zod";
import { PlayIntegrityClient } from "./client";

/** A single MCP tool exposing one Play Integrity operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: PlayIntegrityClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: PlayIntegrityClient) => Promise<unknown>;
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
    handler: (args: unknown, client: PlayIntegrityClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const packageName = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/, "Android package name, e.g. com.example.app")
  .describe("Package name of the app the attached integrity token belongs to");

const integrityToken = z
  .string()
  .min(1)
  .describe("Encoded integrity token produced by the Play Integrity standard or classic request");

const googleApiQuery = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
    access_token: z.string().optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().optional().describe("JSONP callback name"),
    fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
    key: z.string().optional().describe("API key identifying the project"),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
    quotaUser: z.string().optional().describe("Quota bucket for server-side applications"),
    uploadType: z.string().optional().describe("Legacy upload protocol for media"),
    upload_protocol: z.string().optional().describe("Upload protocol for media"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "decode_integrity_token",
    description:
      "Decodes a Play Integrity token for an Android package and returns the token payload with app, device, account, environment and request verdicts.",
    method: "POST",
    path: "/v1/{packageName}:decodeIntegrityToken",
    inputSchema: z
      .object({
        packageName,
        body: z
          .object({ integrityToken })
          .strict()
          .describe("Request to decode the integrity token"),
        query: googleApiQuery.optional().describe("Optional Google API query parameters"),
      })
      .strict(),
    handler: (input, client) => client.decodeIntegrityToken(input.packageName, input.body, input.query),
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
  client: PlayIntegrityClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
