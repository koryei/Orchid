/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * PageSpeed Insights API v2.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link PagespeedClient}.
 */
import { z } from "zod";
import { PagespeedClient } from "./client";

/** A single MCP tool exposing one PageSpeed API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: PagespeedClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: PagespeedClient) => Promise<unknown>;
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
    handler: (args: unknown, client: PagespeedClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const commonParams = {
  alt: z.literal("json").optional().describe("Data format for the response"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key identifying the project"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string representing a user for quota purposes (max 40 characters)"),
  userIp: z.string().min(1).optional().describe("Deprecated. Use quotaUser instead"),
};

const targetUrl = z
  .string()
  .min(1)
  .max(2048)
  .refine((value) => /^https?:\/\//i.test(value), "url must be an absolute http(s) URL")
  .describe("The URL to fetch and analyze");

const strategy = z.enum(["desktop", "mobile"]).describe("The analysis strategy to use");

const ruleName = z.string().min(1).max(128).describe("A PageSpeed rule to run, e.g. Speed or Usability");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "run_pagespeed",
    description:
      "Runs PageSpeed analysis on the page at the specified URL, returning PageSpeed scores, a list of suggestions to make that page faster, and other information.",
    method: "GET",
    path: "/runPagespeed",
    inputSchema: z
      .object({
        url: targetUrl,
        filter_third_party_resources: z
          .boolean()
          .optional()
          .describe("Indicates if third party resources should be filtered out before PageSpeed analysis"),
        locale: z.string().min(1).optional().describe("The locale used to localize formatted results"),
        rule: z.array(ruleName).optional().describe("PageSpeed rules to run; if none are given, all rules are run"),
        screenshot: z
          .boolean()
          .optional()
          .describe("Indicates if binary data containing a screenshot should be included"),
        strategy: strategy.optional(),
        ...commonParams,
      })
      .strict(),
    handler: (input, client) => client.runPagespeed(input),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: PagespeedClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
