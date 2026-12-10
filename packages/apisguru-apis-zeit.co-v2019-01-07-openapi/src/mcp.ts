/**
 * Semantic MCP (Model Context Protocol) server surface for the ZEIT API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link ZeitClient}.
 */
import { z } from "zod";
import { ZeitClient } from "./client";

/** A single MCP tool exposing one ZEIT operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ZeitClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ZeitClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ZeitClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const teamId = z.string().min(1).max(128).optional().describe("A team id to act on behalf of a team");

const webhookId = z.string().min(1).max(128).describe("The unique id of the webhook");

const domainName = z
  .string()
  .min(1)
  .max(253)
  .regex(/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*$/, "must be a bare domain name without scheme or path")
  .describe("The domain name including the TLD, e.g. zeit.rocks");

const teamQuery = { teamId };

const webhookCreateSchema = z
  .object({
    name: z.string().min(1).max(256).describe("A name to assign to the webhook"),
    url: z.string().url().describe("The URL ZEIT will post to when events happen"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_webhooks",
    description: "Lists every webhook configured for the account or team.",
    method: "GET",
    path: "/v1/integrations/webhooks",
    inputSchema: z.object({ ...teamQuery }).strict(),
    handler: (input, client) => client.getWebhooks({ teamId: input.teamId }),
  }),
  defineTool({
    name: "create_webhook",
    description: "Creates a webhook that receives ZEIT events at the given URL.",
    method: "POST",
    path: "/v1/integrations/webhooks",
    inputSchema: z.object({ ...teamQuery, body: webhookCreateSchema }).strict(),
    handler: (input, client) => client.createWebhook(input.body, { teamId: input.teamId }),
  }),
  defineTool({
    name: "delete_webhooks",
    description: "Removes a webhook by its id.",
    method: "DELETE",
    path: "/v1/integrations/webhooks/:id",
    inputSchema: z.object({ id: webhookId, ...teamQuery }).strict(),
    handler: (input, client) => client.deleteWebhooks(input.id, { teamId: input.teamId }),
  }),
  defineTool({
    name: "get_domains",
    description: "Gets a list of domains registered for the authenticating user.",
    method: "GET",
    path: "/v4/domains",
    inputSchema: z.object({ ...teamQuery }).strict(),
    handler: (input, client) => client.getDomains({ teamId: input.teamId }),
  }),
  defineTool({
    name: "get_domain",
    description: "Gets a single domain for the authenticated user by name.",
    method: "GET",
    path: "/v4/domains/{name}",
    inputSchema: z.object({ name: domainName, ...teamQuery }).strict(),
    handler: (input, client) => client.getDomain(input.name, { teamId: input.teamId }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ZeitClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
