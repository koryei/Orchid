import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckZappitiServiceResult,
  type ClientOptions,
  type ConnectionDetailsResult,
  type InstallZappitiServiceResult,
  type IsAliveResult,
  type LastMediaResult,
  type StartVideoResult,
  type StartZappitiServiceResult,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Zappiti Player API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-zappiti.com-4.15.174-swagger";
const SERVER_VERSION = "4.15.174";

const apiKeyField = z.string().min(1).optional().describe("Client API key (uuid)");

const apiKeySchema = z.object({ ApiKey: apiKeyField }).strict();

const startVideoSchema = z
  .object({
    ApiKey: apiKeyField,
    AuthKey: z.string().min(1).optional().describe("User auth key (uuid)"),
    Collection: z.string().min(1).optional().describe("Collection id"),
    Ip: z.string().min(1).optional().describe("Server IP"),
    MediaId: z.string().min(1).optional().describe("Id of the video to start (uuid)"),
    Port: z.number().int().min(0).max(65535).optional().describe("Server port"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "check_zappiti_service",
      description:
        "Check the Zappiti Service app status on the player (POST /CheckZappitiService). Returns an ErrorCode such as NotInstalled, NotRunning or Running.",
      method: "POST",
      path: "/CheckZappitiService",
      operationId: "post_CheckZappitiService",
      inputSchema: apiKeySchema,
      handler: (input) =>
        run(apiKeySchema, input, async (parsed): Promise<CheckZappitiServiceResult> =>
          client.checkZappitiService(parsed)
        ),
    },
    {
      name: "connection_details",
      description:
        "Get the user's login details (POST /ConnectionDetails): auth key, collection id, email, server IP and port.",
      method: "POST",
      path: "/ConnectionDetails",
      operationId: "post_ConnectionDetails",
      inputSchema: apiKeySchema,
      handler: (input) =>
        run(apiKeySchema, input, async (parsed): Promise<ConnectionDetailsResult> =>
          client.connectionDetails(parsed)
        ),
    },
    {
      name: "install_zappiti_service",
      description:
        "Open a popup that allows the user to install Zappiti Service when it is not already installed (POST /InstallZappitiService).",
      method: "POST",
      path: "/InstallZappitiService",
      operationId: "post_InstallZappitiService",
      inputSchema: apiKeySchema,
      handler: (input) =>
        run(apiKeySchema, input, async (parsed): Promise<InstallZappitiServiceResult> =>
          client.installZappitiService(parsed)
        ),
    },
    {
      name: "is_alive",
      description: "Get the player server status (POST /IsAlive).",
      method: "POST",
      path: "/IsAlive",
      operationId: "post_IsAlive",
      inputSchema: apiKeySchema,
      handler: (input) =>
        run(apiKeySchema, input, async (parsed): Promise<IsAliveResult> => client.isAlive(parsed)),
    },
    {
      name: "last_media",
      description:
        "Get information about the last media playback (POST /LastMedia): title, synopsis, actors, directors, poster and runtime.",
      method: "POST",
      path: "/LastMedia",
      operationId: "post_LastMedia",
      inputSchema: apiKeySchema,
      handler: (input) =>
        run(apiKeySchema, input, async (parsed): Promise<LastMediaResult> => client.lastMedia(parsed)),
    },
    {
      name: "start_video",
      description:
        "Start the playback of the specified video (POST /StartVideo) using the media id, server IP/port, collection and auth key.",
      method: "POST",
      path: "/StartVideo",
      operationId: "post_StartVideo",
      inputSchema: startVideoSchema,
      handler: (input) =>
        run(startVideoSchema, input, async (parsed): Promise<StartVideoResult> => client.startVideo(parsed)),
    },
    {
      name: "start_zappiti_service",
      description: "Start the Zappiti Service when it is not started yet (POST /StartZappitiService).",
      method: "POST",
      path: "/StartZappitiService",
      operationId: "post_StartZappitiService",
      inputSchema: apiKeySchema,
      handler: (input) =>
        run(apiKeySchema, input, async (parsed): Promise<StartZappitiServiceResult> =>
          client.startZappitiService(parsed)
        ),
    },
  ];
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
