/**
 * Semantic MCP server for the VTEX Session Manager API.
 *
 * Each OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link SessionManagerClient}.
 */
import { z } from "zod";

import {
  createClient,
  type CreateNewSessionRequest,
  type EditSessionRequest,
  type SessionManagerClient,
} from "./client.js";

const sessionValueSchema = z.object({ value: z.string() });

const sessionPublicSchema = z.record(sessionValueSchema);

const createNewSessionSchema = z.object({
  public: sessionPublicSchema,
});

const editSessionSchema = z.object({
  public: sessionPublicSchema,
});

const getSegmentSchema = z.object({});

const getSessionSchema = z.object({
  items: z
    .string()
    .min(1)
    .describe(
      "Comma-separated keys to read, formatted namespace1.key1,namespace2.key2. Use * to read every key.",
    ),
});

export type ToolArgs = z.infer<typeof getSessionSchema> | z.infer<typeof createNewSessionSchema>;

/** A semantic MCP tool bound to exactly one OpenAPI operation. */
export interface McpTool {
  name: string;
  title: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType;
  handler: (args: unknown) => Promise<unknown>;
}

export interface McpServerOptions {
  client?: SessionManagerClient;
}

/** 100% of the Session Manager operations as MCP tools. */
export function createMcpTools(options: McpServerOptions = {}): McpTool[] {
  const client = options.client ?? createClient();

  const tools: McpTool[] = [
    {
      name: "get_segment",
      title: "Get Segment",
      description:
        "Reads the shopper segment. Public fields may be passed as query parameters and are overwritten in the response without changing the stored session.",
      method: "GET",
      path: "/segments",
      operationId: "GetSegment",
      inputSchema: getSegmentSchema,
      handler: async () => client.getSegment(),
    },
    {
      name: "get_session",
      title: "Get Session",
      description:
        "Reads the stored session values for the given keys. The vtex_session cookie identifies the shopper session.",
      method: "GET",
      path: "/sessions",
      operationId: "GetSession",
      inputSchema: getSessionSchema,
      handler: async (args) => {
        const parsed = getSessionSchema.parse(args);
        return client.getSession(parsed.items);
      },
    },
    {
      name: "edit_session",
      title: "Edit session",
      description:
        "Merges public namespace values into the existing session identified by the vtex_session cookie instead of creating a new one.",
      method: "PATCH",
      path: "/sessions",
      operationId: "Editsession",
      inputSchema: editSessionSchema,
      handler: async (args) => {
        const parsed = editSessionSchema.parse(args);
        const body: EditSessionRequest = { public: parsed.public };
        return client.editSession(body);
      },
    },
    {
      name: "create_new_session",
      title: "Create new session",
      description:
        "Creates a session and returns the vtex_session cookie. Only keys inside the public namespace are stored; later POST or PATCH requests edit the existing session.",
      method: "POST",
      path: "/sessions",
      operationId: "Createnewsession",
      inputSchema: createNewSessionSchema,
      handler: async (args) => {
        const parsed = createNewSessionSchema.parse(args);
        const body: CreateNewSessionRequest = { public: parsed.public };
        return client.createNewSession(body);
      },
    },
  ];

  return tools;
}

/** Default tool registry backed by a client configured from the environment. */
export const MCP_TOOLS: McpTool[] = createMcpTools();

/** Minimal in-process MCP server surface. */
export interface McpServer {
  name: string;
  version: string;
  tools: McpTool[];
  listTools: () => Array<Pick<McpTool, "name" | "title" | "description" | "inputSchema">>;
  callTool: (name: string, args: unknown) => Promise<unknown>;
}

/** Builds an MCP server around an optional preconfigured SDK client. */
export function createMcpServer(options: McpServerOptions = {}): McpServer {
  const tools = createMcpTools(options);
  return {
    name: "vtex-session-manager",
    version: "1.0.0",
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, args) => {
      const tool = tools.find((candidate) => candidate.name === name);
      if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
      return tool.handler(args);
    },
  };
}
