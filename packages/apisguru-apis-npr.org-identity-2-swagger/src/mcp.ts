import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Affiliation,
  type ClientOptions,
  type UserDocument,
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

/** Semantic MCP server exposing every operation of the NPR Identity Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-npr.org-identity-2-swagger";
const SERVER_VERSION = "0.0.2";

const emptySchema = z.object({}).strict();

const affiliationSchema = z
  .object({
    id: z.string().min(1).describe("Unique identifier for the aggregation (program)"),
    href: z.string().min(1).describe("Link to more details about the program from the NPR Story API"),
    following: z.boolean().describe("Whether the user follows this aggregation"),
    title: z.string().optional().describe("Title of the aggregation (program)"),
    rating: z.number().min(0).max(1).optional().describe("User's average rating for this affiliation"),
    daysSinceLastListen: z
      .number()
      .int()
      .optional()
      .describe("Days since the user last listened to a story from this aggregation"),
    notif_following: z.array(z.string()).optional().describe("FCM topics for followed podcasts"),
    notif_rated: z.array(z.string()).optional().describe("FCM topics for highly rated podcasts"),
  })
  .strict();

const followingSchema = z
  .object({
    affiliation: affiliationSchema,
  })
  .strict();

const stationsSchema = z
  .object({
    stationIds: z.array(z.number().int()).min(1).describe("Ordered station IDs; the first becomes primary"),
    contentType: z
      .enum(["application/json", "application/vnd.collection.doc+json"])
      .optional()
      .describe("Request media type for the station payload"),
  })
  .strict();

const inheritSchema = z
  .object({
    temp_user: z.number().int().describe("Temporary user's ID before registering or logging in"),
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
      name: "post_following",
      description:
        "Update the following status of the logged-in user for a particular aggregation (POST /v2/following).",
      method: "POST",
      path: "/v2/following",
      operationId: "postFollowing",
      inputSchema: followingSchema,
      handler: (input) =>
        run(followingSchema, input, async (parsed): Promise<UserDocument> =>
          client.postFollowing(parsed.affiliation as Affiliation)
        ),
    },
    {
      name: "update_stations",
      description:
        "Update the logged-in user's favorite station(s); the first ID becomes the primary station (PUT /v2/stations).",
      method: "PUT",
      path: "/v2/stations",
      operationId: "updateStations",
      inputSchema: stationsSchema,
      handler: (input) =>
        run(stationsSchema, input, async (parsed): Promise<UserDocument> =>
          client.updateStations(parsed.stationIds, { contentType: parsed.contentType })
        ),
    },
    {
      name: "delete_user",
      description: "Delete the logged-in user's account, including all PII (DELETE /v2/user).",
      method: "DELETE",
      path: "/v2/user",
      operationId: "deleteUser",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<UserDocument> => client.deleteUser()),
    },
    {
      name: "get_user",
      description:
        "Get the latest state information about the logged-in user; call roughly once an hour (GET /v2/user).",
      method: "GET",
      path: "/v2/user",
      operationId: "getUser",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<UserDocument> => client.getUser()),
    },
    {
      name: "inherit_from_temp_user",
      description:
        "Copy listening data from a temporary user account to the logged-in user's account (POST /v2/user/inherit).",
      method: "POST",
      path: "/v2/user/inherit",
      operationId: "inheritFromTempUser",
      inputSchema: inheritSchema,
      handler: (input) =>
        run(inheritSchema, input, async (parsed): Promise<UserDocument> =>
          client.inheritFromTempUser(parsed.temp_user)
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
