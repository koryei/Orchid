/**
 * Semantic MCP (Model Context Protocol) server surface for the Fun Generators
 * Riddle API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link RiddleClient}.
 */
import { z } from "zod";
import { RiddleClient } from "./client";

/** A single MCP tool exposing one riddle operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: RiddleClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: RiddleClient) => Promise<unknown>;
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
    handler: (args: unknown, client: RiddleClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const riddleId = z.string().min(1).max(256).describe("Identifier of a private riddle");

const question = z.string().min(1).max(2000).describe("The riddle question");
const category = z.string().max(256).describe("Category the riddle belongs to");
const answer = z.string().min(1).max(2000).describe("Answer (or comma separated answers) to the riddle");

const categoryFilter = z.string().max(256).optional().describe("Restrict results to a single category");

const createRiddleSchema = z
  .object({
    question,
    category,
    answer,
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_riddle",
    description: "Fetches a stored riddle (question and answers) by its identifier.",
    method: "GET",
    path: "/riddle",
    inputSchema: z.object({ id: riddleId.optional() }).strict(),
    handler: (input, client) => client.getRiddle(input),
  }),
  defineTool({
    name: "create_riddle",
    description: "Creates a private riddle via POST, for clients that cannot issue PUT.",
    method: "POST",
    path: "/riddle",
    inputSchema: createRiddleSchema,
    handler: (input, client) => client.createRiddle(input),
  }),
  defineTool({
    name: "replace_riddle",
    description: "Creates (or replaces) a private riddle with PUT.",
    method: "PUT",
    path: "/riddle",
    inputSchema: createRiddleSchema,
    handler: (input, client) => client.replaceRiddle(input),
  }),
  defineTool({
    name: "delete_riddle",
    description: "Permanently deletes a private riddle by its identifier.",
    method: "DELETE",
    path: "/riddle",
    inputSchema: z.object({ id: riddleId }).strict(),
    handler: (input, client) => client.deleteRiddle(input.id),
  }),
  defineTool({
    name: "get_random_riddle",
    description: "Returns a random riddle, optionally restricted to a category.",
    method: "GET",
    path: "/riddle/random",
    inputSchema: z.object({ category: categoryFilter }).strict(),
    handler: (input, client) => client.getRandomRiddle(input),
  }),
  defineTool({
    name: "search_riddles",
    description: "Searches riddles whose text matches the query, optionally within a category.",
    method: "GET",
    path: "/riddle/search",
    inputSchema: z
      .object({
        query: z.string().max(512).optional().describe("Text to search for in the riddle"),
        category: categoryFilter,
      })
      .strict(),
    handler: (input, client) => client.searchRiddles(input),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: RiddleClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
