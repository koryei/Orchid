import { z } from "zod";
import {
  GiphyClient,
  type ClientOptions,
  type GifCollection,
  type GifEnvelope,
} from "./client.js";

const apiKey = z
  .string()
  .min(1)
  .optional()
  .describe("Giphy API key. Falls back to the client's configured apiKey when omitted.");

const ids = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated GIF IDs to fetch in a single request.");
const tag = z.string().min(1).optional().describe("Filters results by specified tag.");
const rating = z.string().min(1).optional().describe("Filters results by specified rating (y, g, pg, pg-13, r).");
const limit = z.number().int().min(1).max(100).optional().describe("The maximum number of records to return.");
const offset = z.number().int().min(0).optional().describe("An optional results offset.");
const q = z.string().min(1).describe("Search query term or phrase.");
const lang = z.string().min(1).optional().describe("Two letter ISO 639-1 language code for regional content.");
const s = z.string().min(1).describe("Search term to translate into a GIF or sticker.");
const gifId = z.number().int().positive().describe("Filters results by specified GIF ID.");

export const GetGifsByIdInput = z.object({ apiKey, ids }).strict();
export const RandomGifInput = z.object({ apiKey, tag, rating }).strict();
export const SearchGifsInput = z.object({ apiKey, q, limit, offset, rating, lang }).strict();
export const TranslateGifInput = z.object({ apiKey, s }).strict();
export const TrendingGifsInput = z.object({ apiKey, limit, offset, rating }).strict();
export const GetGifByIdInput = z.object({ apiKey, gifId }).strict();

export type GetGifsByIdInput = z.infer<typeof GetGifsByIdInput>;
export type RandomGifInput = z.infer<typeof RandomGifInput>;
export type SearchGifsInput = z.infer<typeof SearchGifsInput>;
export type TranslateGifInput = z.infer<typeof TranslateGifInput>;
export type TrendingGifsInput = z.infer<typeof TrendingGifsInput>;
export type GetGifByIdInput = z.infer<typeof GetGifByIdInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

type AnyTool =
  | McpTool<GetGifsByIdInput, GifCollection>
  | McpTool<RandomGifInput, GifEnvelope>
  | McpTool<SearchGifsInput, GifCollection>
  | McpTool<TranslateGifInput, GifEnvelope>
  | McpTool<TrendingGifsInput, GifCollection>
  | McpTool<GetGifByIdInput, GifEnvelope>;

function clientFrom(options: ClientOptions): GiphyClient {
  return new GiphyClient(options);
}

export function createGetGifsByIdTool(options: ClientOptions = {}): McpTool<GetGifsByIdInput, GifCollection> {
  return {
    name: "get_gifs_by_id",
    description: "Multiget endpoint returning full metadata for one or more GIFs identified by their IDs.",
    method: "GET",
    path: "/gifs",
    operationId: "getGifsById",
    inputSchema: GetGifsByIdInput,
    handler: async (input: GetGifsByIdInput): Promise<GifCollection> => {
      const parsed = GetGifsByIdInput.parse(input);
      return clientFrom(options).getGifsById(parsed);
    },
  };
}

export function createRandomGifTool(options: ClientOptions = {}): McpTool<RandomGifInput, GifEnvelope> {
  return {
    name: "random_gif",
    description: "Returns a random GIF, optionally limited by tag and rating.",
    method: "GET",
    path: "/gifs/random",
    operationId: "randomGif",
    inputSchema: RandomGifInput,
    handler: async (input: RandomGifInput): Promise<GifEnvelope> => {
      const parsed = RandomGifInput.parse(input);
      return clientFrom(options).randomGif(parsed);
    },
  };
}

export function createSearchGifsTool(options: ClientOptions = {}): McpTool<SearchGifsInput, GifCollection> {
  return {
    name: "search_gifs",
    description: "Searches all Giphy GIFs for a word or phrase with pagination, rating and language filters.",
    method: "GET",
    path: "/gifs/search",
    operationId: "searchGifs",
    inputSchema: SearchGifsInput,
    handler: async (input: SearchGifsInput): Promise<GifCollection> => {
      const parsed = SearchGifsInput.parse(input);
      return clientFrom(options).searchGifs(parsed);
    },
  };
}

export function createTranslateGifTool(options: ClientOptions = {}): McpTool<TranslateGifInput, GifEnvelope> {
  return {
    name: "translate_gif",
    description: "Translates a word or phrase into the single most relevant GIF.",
    method: "GET",
    path: "/gifs/translate",
    operationId: "translateGif",
    inputSchema: TranslateGifInput,
    handler: async (input: TranslateGifInput): Promise<GifEnvelope> => {
      const parsed = TranslateGifInput.parse(input);
      return clientFrom(options).translateGif(parsed);
    },
  };
}

export function createTrendingGifsTool(options: ClientOptions = {}): McpTool<TrendingGifsInput, GifCollection> {
  return {
    name: "trending_gifs",
    description: "Fetches the GIFs currently trending online, as curated by the Giphy editorial team.",
    method: "GET",
    path: "/gifs/trending",
    operationId: "trendingGifs",
    inputSchema: TrendingGifsInput,
    handler: async (input: TrendingGifsInput): Promise<GifCollection> => {
      const parsed = TrendingGifsInput.parse(input);
      return clientFrom(options).trendingGifs(parsed);
    },
  };
}

export function createGetGifByIdTool(options: ClientOptions = {}): McpTool<GetGifByIdInput, GifEnvelope> {
  return {
    name: "get_gif_by_id",
    description: "Returns a single GIF given that GIF's unique numeric ID.",
    method: "GET",
    path: "/gifs/{gifId}",
    operationId: "getGifById",
    inputSchema: GetGifByIdInput,
    handler: async (input: GetGifByIdInput): Promise<GifEnvelope> => {
      const parsed = GetGifByIdInput.parse(input);
      return clientFrom(options).getGifById(parsed);
    },
  };
}

export function createRandomStickerTool(options: ClientOptions = {}): McpTool<RandomGifInput, GifEnvelope> {
  return {
    name: "random_sticker",
    description: "Returns a random sticker, optionally limited by tag and rating.",
    method: "GET",
    path: "/stickers/random",
    operationId: "randomSticker",
    inputSchema: RandomGifInput,
    handler: async (input: RandomGifInput): Promise<GifEnvelope> => {
      const parsed = RandomGifInput.parse(input);
      return clientFrom(options).randomSticker(parsed);
    },
  };
}

export function createSearchStickersTool(options: ClientOptions = {}): McpTool<SearchGifsInput, GifCollection> {
  return {
    name: "search_stickers",
    description: "Replicates the classic Giphy search but returns animated stickers rather than GIFs.",
    method: "GET",
    path: "/stickers/search",
    operationId: "searchStickers",
    inputSchema: SearchGifsInput,
    handler: async (input: SearchGifsInput): Promise<GifCollection> => {
      const parsed = SearchGifsInput.parse(input);
      return clientFrom(options).searchStickers(parsed);
    },
  };
}

export function createTranslateStickerTool(options: ClientOptions = {}): McpTool<TranslateGifInput, GifEnvelope> {
  return {
    name: "translate_sticker",
    description: "Translates a word or phrase into the single most relevant animated sticker.",
    method: "GET",
    path: "/stickers/translate",
    operationId: "translateSticker",
    inputSchema: TranslateGifInput,
    handler: async (input: TranslateGifInput): Promise<GifEnvelope> => {
      const parsed = TranslateGifInput.parse(input);
      return clientFrom(options).translateSticker(parsed);
    },
  };
}

export function createTrendingStickersTool(options: ClientOptions = {}): McpTool<TrendingGifsInput, GifCollection> {
  return {
    name: "trending_stickers",
    description: "Fetches the stickers currently trending online, as curated by the Giphy editorial team.",
    method: "GET",
    path: "/stickers/trending",
    operationId: "trendingStickers",
    inputSchema: TrendingGifsInput,
    handler: async (input: TrendingGifsInput): Promise<GifCollection> => {
      const parsed = TrendingGifsInput.parse(input);
      return clientFrom(options).trendingStickers(parsed);
    },
  };
}

export const MCP_TOOLS: readonly AnyTool[] = [
  createGetGifsByIdTool(),
  createRandomGifTool(),
  createSearchGifsTool(),
  createTranslateGifTool(),
  createTrendingGifsTool(),
  createGetGifByIdTool(),
  createRandomStickerTool(),
  createSearchStickersTool(),
  createTranslateStickerTool(),
  createTrendingStickersTool(),
];

export function createMcpTools(options: ClientOptions = {}): AnyTool[] {
  return [
    createGetGifsByIdTool(options),
    createRandomGifTool(options),
    createSearchGifsTool(options),
    createTranslateGifTool(options),
    createTrendingGifsTool(options),
    createGetGifByIdTool(options),
    createRandomStickerTool(options),
    createSearchStickersTool(options),
    createTranslateStickerTool(options),
    createTrendingStickersTool(options),
  ];
}

export function findTool(name: string): AnyTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
