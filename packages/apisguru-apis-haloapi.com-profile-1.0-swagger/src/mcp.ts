import { z } from "zod";
import { ApiError, ProfileClient, type PlayerAppearance } from "./client";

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

/** Semantic MCP server exposing every operation of the Profile API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-haloapi.com-profile-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const subscriptionKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription key sent as the Ocp-Apim-Subscription-Key header");

const subscriptionKeyQuerySchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription key sent as the subscription-key query parameter");

const playerSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The player's Gamertag, for example 'Master Chief'");

const sizeSchema = z
  .union([z.literal(95), z.literal(128), z.literal(190), z.literal(256), z.literal(512)], {
    errorMap: () => ({ message: "size must be one of 95, 128, 190, 256, 512" }),
  })
  .optional()
  .describe("Optional image size in pixels: 95, 128, 190, 256 or 512 (default 256)");

const cropSchema = z
  .enum(["full", "portrait"])
  .optional()
  .describe("Optional crop determining what portion of the Spartan is returned (default full)");

const appearanceInputSchema = z
  .object({
    player: playerSchema,
    subscriptionKey: subscriptionKeySchema,
    subscriptionKeyQuery: subscriptionKeyQuerySchema,
  })
  .strict();

const emblemInputSchema = z
  .object({
    player: playerSchema,
    size: sizeSchema,
    subscriptionKey: subscriptionKeySchema,
    subscriptionKeyQuery: subscriptionKeyQuerySchema,
  })
  .strict();

const spartanInputSchema = z
  .object({
    player: playerSchema,
    size: sizeSchema,
    crop: cropSchema,
    subscriptionKey: subscriptionKeySchema,
    subscriptionKeyQuery: subscriptionKeyQuerySchema,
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
export function createMcpTools(client: ProfileClient): readonly McpTool[] {
  return [
    {
      name: "get_player_appearance",
      description:
        "Retrieve appearance information for a Halo 5 player, including gamertag, service tag, modification dates and Company membership (GET /h5/profiles/{player}/appearance).",
      method: "GET",
      path: "/h5/profiles/{player}/appearance",
      operationId: "Halo-5-Player-Appearance",
      inputSchema: appearanceInputSchema,
      handler: (input) =>
        run(appearanceInputSchema, input, async (parsed): Promise<PlayerAppearance> =>
          client.getPlayerAppearance(parsed)
        ),
    },
    {
      name: "get_player_emblem_image",
      description:
        "Resolve the emblem image URL for a Halo 5 player; the API answers with an HTTP 302 redirect whose Location header points at the image (GET /h5/profiles/{player}/emblem).",
      method: "GET",
      path: "/h5/profiles/{player}/emblem",
      operationId: "Halo-5-Player-Emblem-Image",
      inputSchema: emblemInputSchema,
      handler: (input) =>
        run(emblemInputSchema, input, async (parsed): Promise<string> => {
          const response = await client.getPlayerEmblem(parsed);
          return response.headers.get("Location") ?? "";
        }),
    },
    {
      name: "get_player_spartan_image",
      description:
        "Resolve the Spartan appearance image URL for a Halo 5 player with an optional size and crop; the API answers with an HTTP 302 redirect whose Location header points at the image (GET /h5/profiles/{player}/spartan).",
      method: "GET",
      path: "/h5/profiles/{player}/spartan",
      operationId: "Halo-5-Player-Spartan-Image",
      inputSchema: spartanInputSchema,
      handler: (input) =>
        run(spartanInputSchema, input, async (parsed): Promise<string> => {
          const response = await client.getPlayerSpartan(parsed);
          return response.headers.get("Location") ?? "";
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProfileClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProfileClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProfileClient());
