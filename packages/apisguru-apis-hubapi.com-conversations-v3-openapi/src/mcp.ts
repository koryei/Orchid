/**
 * Semantic MCP server for the HubSpot Conversations API (v3).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { ConversationsClient, type JsonObject } from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ConversationsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ConversationsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: ConversationsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: ConversationsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ConversationsClient {
  if (sharedClient === null) {
    sharedClient = new ConversationsClient();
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
    handler: (input: unknown, client?: ConversationsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const identificationTokenGenerationRequestSchema = z.object({
  email: z.string().min(3).describe("The email of the visitor that you wish to identify."),
  firstName: z.string().optional().describe("First name of the visitor; set only for new contacts."),
  lastName: z.string().optional().describe("Last name of the visitor; set only for new contacts."),
});

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "generateVisitorIdentificationToken",
    description:
      "Generates a unique visitor identification token for the HubSpot chat widget. The token is temporary and expires after 12 hours.",
    method: "POST",
    path: "/conversations/v3/visitor-identification/tokens/create",
    inputSchema: identificationTokenGenerationRequestSchema,
    handler: (input, client) => client.generateToken(input),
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
  client?: ConversationsClient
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
