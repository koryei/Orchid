/**
 * Semantic MCP server for Amazon Connect Contact Lens (2020-08-21).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ContactLensClient,
  ANALYSIS_SEGMENTS_PATH,
  type JsonObject,
  type ListRealtimeContactAnalysisSegmentsRequest,
} from "./client";

const nonBlank = (max: number, describe: string): z.ZodString =>
  z.string().min(1).max(max).regex(/.*\S.*/, "must contain a non-whitespace character").describe(describe);

const instanceIdSchema = nonBlank(256, "The identifier of the Amazon Connect instance.");
const contactIdSchema = nonBlank(256, "The identifier of the contact.");
const nextTokenSchema = nonBlank(
  131070,
  "The token for the next set of results, taken from the previous response."
);
const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("The maximum number of results to return per page.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ContactLensClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ContactLensClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ContactLensClient) => Promise<unknown>;
}

let sharedClient: ContactLensClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ContactLensClient {
  if (sharedClient === null) {
    sharedClient = new ContactLensClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ContactLensClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const listSegmentsInputSchema = z
  .object({
    InstanceId: instanceIdSchema,
    ContactId: contactIdSchema,
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .describe("Request body for listing real-time contact analysis segments.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ListRealtimeContactAnalysisSegments",
    description:
      "Provides a list of analysis segments (analyzed transcripts and matched category rules) for a real-time analysis session.",
    method: "POST",
    path: ANALYSIS_SEGMENTS_PATH,
    inputSchema: listSegmentsInputSchema,
    handler: (input, client) => {
      const request: ListRealtimeContactAnalysisSegmentsRequest = {
        InstanceId: input.InstanceId,
        ContactId: input.ContactId,
      };
      if (input.MaxResults !== undefined) {
        request.MaxResults = input.MaxResults;
      }
      if (input.NextToken !== undefined) {
        request.NextToken = input.NextToken;
      }
      return client.listRealtimeContactAnalysisSegments(request);
    },
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ContactLensClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
