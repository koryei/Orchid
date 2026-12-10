/**
 * Semantic MCP server for the PageSpeed Insights API (v1).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { PageSpeedClient, type ClientOptions, type Result } from "./client.js";

const urlSchema = z
  .string()
  .min(1)
  .describe("The URL to fetch and analyze, for example https://example.com.");

const strategySchema = z
  .enum(["desktop", "mobile"])
  .describe("The analysis strategy to use: desktop or mobile.");

const ruleSchema = z
  .array(z.string().min(1))
  .describe("PageSpeed rules to run; when none are given, every rule runs.");

/** Query input for GET /runPagespeed. */
export const runPageSpeedInput = z
  .object({
    url: urlSchema,
    filter_third_party_resources: z
      .boolean()
      .optional()
      .describe("Indicates if third party resources should be filtered out before PageSpeed analysis."),
    locale: z.string().min(1).optional().describe("The locale used to localize formatted results."),
    rule: ruleSchema.optional(),
    screenshot: z
      .boolean()
      .optional()
      .describe("Indicates if binary data containing a screenshot should be included."),
    strategy: strategySchema.optional(),
    alt: z.literal("json").optional().describe("Data format for the response."),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Selector specifying which fields to include in a partial response."),
    key: z
      .string()
      .min(1)
      .optional()
      .describe("API key identifying your project; required unless an OAuth 2.0 token is provided."),
    oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z
      .boolean()
      .optional()
      .describe("Returns response with indentations and line breaks."),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("An opaque string that represents a user for quota purposes; at most 40 characters."),
    userIp: z.string().min(1).optional().describe("Deprecated. Please use quotaUser instead."),
  })
  .strict();

export type RunPageSpeedInput = z.infer<typeof runPageSpeedInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: PageSpeedClient): readonly McpTool[] {
  return [
    {
      name: "pagespeed_run_pagespeed",
      description:
        "Runs PageSpeed analysis on the page at the specified URL and returns a PageSpeed score, a list of suggestions to make the page faster, and page statistics.",
      method: "GET",
      path: "/runPagespeed",
      operationId: "pagespeedonline.pagespeedapi.runpagespeed",
      inputSchema: runPageSpeedInput,
      handler: async (input: unknown): Promise<Result> => client.runPageSpeed(runPageSpeedInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new PageSpeedClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new PageSpeedClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
