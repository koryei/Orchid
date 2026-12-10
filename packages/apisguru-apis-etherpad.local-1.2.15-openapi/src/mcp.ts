import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Etherpad API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-etherpad.local-1.2.15-openapi";
const SERVER_VERSION = "1.2.15";

/** Query parameters of every path of the OpenAPI document. */
const OPERATIONS: Readonly<Record<string, readonly string[]>> = {
  "/appendChatMessage": ["padID", "text", "authorID", "time"],
  "/appendText": ["padID", "text"],
  "/checkToken": [],
  "/copyPad": ["sourceID", "destinationID", "force"],
  "/copyPadWithoutHistory": ["sourceID", "destinationID", "force"],
  "/createAuthor": ["name"],
  "/createAuthorIfNotExistsFor": ["authorMapper", "name"],
  "/createDiffHTML": ["padID", "startRev", "endRev"],
  "/createGroup": [],
  "/createGroupIfNotExistsFor": ["groupMapper"],
  "/createGroupPad": ["groupID", "padName", "text"],
  "/createPad": ["padID", "text"],
  "/createSession": ["groupID", "authorID", "validUntil"],
  "/deleteGroup": ["groupID"],
  "/deletePad": ["padID"],
  "/deleteSession": ["sessionID"],
  "/getAttributePool": ["padID"],
  "/getAuthorName": ["authorID"],
  "/getChatHead": ["padID"],
  "/getChatHistory": ["padID", "start", "end"],
  "/getHTML": ["padID", "rev"],
  "/getLastEdited": ["padID"],
  "/getPadID": ["roID"],
  "/getPublicStatus": ["padID"],
  "/getReadOnlyID": ["padID"],
  "/getRevisionChangeset": ["padID", "rev"],
  "/getRevisionsCount": ["padID"],
  "/getSavedRevisionsCount": ["padID"],
  "/getSessionInfo": ["sessionID"],
  "/getStats": [],
  "/getText": ["padID", "rev"],
  "/listAllGroups": [],
  "/listAllPads": [],
  "/listAuthorsOfPad": ["padID"],
  "/listPads": ["groupID"],
  "/listPadsOfAuthor": ["authorID"],
  "/listSavedRevisions": ["padID"],
  "/listSessionsOfAuthor": ["authorID"],
  "/listSessionsOfGroup": ["groupID"],
  "/movePad": ["sourceID", "destinationID", "force"],
  "/padUsers": ["padID"],
  "/padUsersCount": ["padID"],
  "/restoreRevision": ["padID", "rev"],
  "/saveRevision": ["padID", "rev"],
  "/sendClientsMessage": ["padID", "msg"],
  "/setHTML": ["padID", "html"],
  "/setPublicStatus": ["padID", "publicStatus"],
  "/setText": ["padID", "text"],
};

/** Short documentation for the shared query parameters. */
const PARAM_DOCS: Readonly<Record<string, string>> = {
  padID: "Identifier of the pad, e.g. `myPad` or `groupID$padName`",
  text: "Text content to write or append",
  authorID: "Author identifier (see /createAuthor)",
  time: "Unix timestamp in seconds used for chat messages",
  sourceID: "Existing pad identifier used as the copy source",
  destinationID: "Target pad identifier of the copy or move",
  force: "Set to true to overwrite an existing destination pad",
  name: "Human readable author name",
  authorMapper: "Application side author identifier to map",
  startRev: "First revision of the diff range",
  endRev: "Last revision of the diff range",
  groupMapper: "Application side group identifier to map",
  groupID: "Group identifier (see /createGroup)",
  padName: "Name of the pad inside the group",
  validUntil: "Unix timestamp in seconds until the session is valid",
  sessionID: "Session identifier (see /createSession)",
  rev: "Revision number, defaults to the latest revision",
  roID: "Read-only pad identifier (see /getReadOnlyID)",
  start: "Start index of the chat history slice",
  end: "End index of the chat history slice",
  msg: "Custom message type forwarded to connected clients",
  html: "HTML markup written to the pad",
  publicStatus: "Boolean like string enabling the public status",
};

const METHODS: readonly string[] = ["GET", "POST"];

function humanize(path: string): string {
  return path
    .slice(1)
    .replace(/([A-Z]+)/g, " $1")
    .trim()
    .toLowerCase();
}

function snake(path: string): string {
  return path
    .slice(1)
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function buildSchema(params: readonly string[]): z.ZodObject<Record<string, z.ZodOptional<z.ZodString>>> {
  const shape: Record<string, z.ZodOptional<z.ZodString>> = {};
  for (const param of params) {
    shape[param] = z.string().optional().describe(PARAM_DOCS[param] ?? `\`${param}\` query parameter`);
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const [path, params] of Object.entries(OPERATIONS)) {
    const schema = buildSchema(params);
    const baseName = snake(path);
    for (const method of METHODS) {
      const name = method === "GET" ? baseName : `${baseName}_post`;
      tools.push({
        name,
        description: `${humanize(path)} via ${method} ${path} (Etherpad API ${SERVER_VERSION}).`,
        method,
        path,
        operationId: `${path.slice(1)}Using${method}`,
        inputSchema: schema,
        handler: async (input) => {
          const parsed = schema.safeParse(input);
          if (!parsed.success) {
            return errorResult(new Error(parsed.error.message));
          }
          try {
            return textResult(await client.request(method, path, parsed.data));
          } catch (error) {
            return errorResult(error);
          }
        },
      });
    }
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
