import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckResponse,
  type ClientOptions,
  type JsonObject,
  type NewsResponse,
  type OAuthTokenResponse,
  type PlayerStats,
  type UserResponse,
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

/** Tool descriptor returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the FORTNITE REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-skynewz-api-fortnite.herokuapp.com-3.1.5-swagger";
const SERVER_VERSION = "3.1.5";

const PLATFORM_HINT = "Playing platform, one of xb1, ps4 or pc";

const emptySchema = z.object({}).strict();

const usernameSchema = z
  .object({
    username: z.string().min(1).describe("Fortnite username"),
  })
  .strict();

const oauthTokenSchema = z
  .object({
    email: z.string().min(1).describe("Account e-mail used for authentication"),
    password: z.string().min(1).describe("Account password used for authentication"),
  })
  .strict();

const statsByIdSchema = z
  .object({
    plateform: z.string().min(1).describe(PLATFORM_HINT),
    id: z.string().min(1).describe("Player ID"),
  })
  .strict();

const statsByUsernameSchema = z
  .object({
    plateform: z.string().min(1).describe(PLATFORM_HINT),
    username: z.string().min(1).describe("Player username"),
  })
  .strict();

const userByUsernameSchema = z
  .object({
    plateform: z.string().min(1).describe(PLATFORM_HINT),
    username: z.string().min(1).describe("Player username"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "" }] };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_check",
      description: "Get Fortnite game status from GET /check.",
      method: "GET",
      path: "/check",
      operationId: "getCheck",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<CheckResponse> => client.getCheck()),
    },
    {
      name: "get_news",
      description: "Get Fortnite news blocks (battle royale, common, login and survival messages) from GET /news.",
      method: "GET",
      path: "/news",
      operationId: "getNews",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<NewsResponse> => client.getNews()),
    },
    {
      name: "post_oauth_token",
      description: "Exchange e-mail and password for a Bearer token from POST /oauth/token.",
      method: "POST",
      path: "/oauth/token",
      operationId: "postOauthToken",
      inputSchema: oauthTokenSchema,
      handler: (input) =>
        run(oauthTokenSchema, input, async (parsed): Promise<OAuthTokenResponse> =>
          client.getOauthToken({ email: parsed.email, password: parsed.password })
        ),
    },
    {
      name: "get_pve_info",
      description: "Get Fortnite PVE info such as the current storm from GET /pve/info.",
      method: "GET",
      path: "/pve/info",
      operationId: "getPveInfo",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<JsonObject> => client.getPveInfo()),
    },
    {
      name: "get_pve_user",
      description: "Get PVE stats for a given username from GET /pve/user/{username}.",
      method: "GET",
      path: "/pve/user/{username}",
      operationId: "getPveUserByUsername",
      inputSchema: usernameSchema,
      handler: (input) =>
        run(usernameSchema, input, async (parsed): Promise<JsonObject> =>
          client.getPveUserByUsername(parsed.username)
        ),
    },
    {
      name: "get_stats_by_id",
      description: "Get a player's stats by player id and platform from GET /stats/id/{plateform}/{id}.",
      method: "GET",
      path: "/stats/id/{plateform}/{id}",
      operationId: "getStatsById",
      inputSchema: statsByIdSchema,
      handler: (input) =>
        run(statsByIdSchema, input, async (parsed): Promise<PlayerStats> =>
          client.getStatsById({ plateform: parsed.plateform, id: parsed.id })
        ),
    },
    {
      name: "get_stats_by_username",
      description: "Get a player's stats by username and platform from GET /stats/{plateform}/{username}.",
      method: "GET",
      path: "/stats/{plateform}/{username}",
      operationId: "getStatsByUsername",
      inputSchema: statsByUsernameSchema,
      handler: (input) =>
        run(statsByUsernameSchema, input, async (parsed): Promise<PlayerStats> =>
          client.getStatsByUsername({ plateform: parsed.plateform, username: parsed.username })
        ),
    },
    {
      name: "get_store",
      description: "Get the current Fortnite item store from GET /store.",
      method: "GET",
      path: "/store",
      operationId: "getStore",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<JsonObject> => client.getStore()),
    },
    {
      name: "get_user_by_username",
      description: "Get a user by platform and username from GET /user/{plateform}/{username}.",
      method: "GET",
      path: "/user/{plateform}/{username}",
      operationId: "getUserByUsername",
      inputSchema: userByUsernameSchema,
      handler: (input) =>
        run(userByUsernameSchema, input, async (parsed): Promise<UserResponse> =>
          client.getUserByUsername({ plateform: parsed.plateform, username: parsed.username })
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
