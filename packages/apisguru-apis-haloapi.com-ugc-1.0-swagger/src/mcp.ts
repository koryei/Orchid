import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GameVariant,
  type MapVariant,
  type PagedResult,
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

/** Semantic MCP server exposing every operation of the Halo UGC API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-haloapi.com-ugc-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const playerSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9 _.\-]+$/, "Gamertag may only contain letters, digits, spaces, underscore, dot and dash")
  .describe("The Gamertag of the player that owns the listed variants");

const variantIdSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The ID of the variant");

const pagingFields = {
  start: z.number().int().min(0).optional().describe("0-based index the result list starts at"),
  count: z.number().int().min(1).optional().describe("Maximum quantity of items to return"),
  sort: z
    .union([z.string().min(1), z.number()])
    .optional()
    .describe("Primary sort field: name, description, accessibility, created, modified or bookmarkCount"),
  order: z.union([z.string().min(1), z.number()]).optional().describe("Sort ordering: asc or desc"),
  apiKey: z.string().min(1).optional().describe("Per-call subscription key overriding the client key"),
};

const listVariantsSchema = z.object({ player: playerSchema, ...pagingFields }).strict();

const getVariantSchema = z
  .object({
    player: playerSchema,
    variant: variantIdSchema,
    apiKey: z.string().min(1).optional().describe("Per-call subscription key overriding the client key"),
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
      name: "list_player_game_variants",
      description:
        "List the game variants created by a player, with optional paging and sorting, from GET /h5/players/{player}/gamevariants.",
      method: "GET",
      path: "/h5/players/{player}/gamevariants",
      operationId: "58acde292109180bdcacc40d",
      inputSchema: listVariantsSchema,
      handler: (input) =>
        run(
          listVariantsSchema,
          input,
          async (parsed): Promise<PagedResult<GameVariant>> =>
            client.listPlayerGameVariants(parsed.player, {
              start: parsed.start,
              count: parsed.count,
              sort: parsed.sort,
              order: parsed.order,
              apiKey: parsed.apiKey,
            })
        ),
    },
    {
      name: "get_player_game_variant",
      description:
        "Retrieve metadata about one player-created game variant from GET /h5/players/{player}/gamevariants/{variant}.",
      method: "GET",
      path: "/h5/players/{player}/gamevariants/{variant}",
      operationId: "58acde292109180bdcacc40c",
      inputSchema: getVariantSchema,
      handler: (input) =>
        run(
          getVariantSchema,
          input,
          async (parsed): Promise<GameVariant> =>
            client.getPlayerGameVariant(parsed.player, parsed.variant, { apiKey: parsed.apiKey })
        ),
    },
    {
      name: "list_player_map_variants",
      description:
        "List the map variants created by a player, with optional paging and sorting, from GET /h5/players/{player}/mapvariants.",
      method: "GET",
      path: "/h5/players/{player}/mapvariants",
      operationId: "58acde292109180bdcacc40f",
      inputSchema: listVariantsSchema,
      handler: (input) =>
        run(
          listVariantsSchema,
          input,
          async (parsed): Promise<PagedResult<MapVariant>> =>
            client.listPlayerMapVariants(parsed.player, {
              start: parsed.start,
              count: parsed.count,
              sort: parsed.sort,
              order: parsed.order,
              apiKey: parsed.apiKey,
            })
        ),
    },
    {
      name: "get_player_map_variant",
      description:
        "Retrieve metadata about one player-created map variant from GET /h5/players/{player}/mapvariants/{variant}.",
      method: "GET",
      path: "/h5/players/{player}/mapvariants/{variant}",
      operationId: "58acde292109180bdcacc40e",
      inputSchema: getVariantSchema,
      handler: (input) =>
        run(
          getVariantSchema,
          input,
          async (parsed): Promise<MapVariant> =>
            client.getPlayerMapVariant(parsed.player, parsed.variant, { apiKey: parsed.apiKey })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
