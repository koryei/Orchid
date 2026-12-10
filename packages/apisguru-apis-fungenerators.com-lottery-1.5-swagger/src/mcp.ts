import { z } from "zod";
import {
  LotteryClient,
  type ClientOptions,
  type CountriesResponse,
  type DrawResponse,
  type SupportedGamesResponse,
} from "./client.js";

export const CountriesInput = z.object({}).strict();

export type CountriesInput = z.infer<typeof CountriesInput>;

export const DrawInput = z
  .object({
    game: z.string().min(1).describe("Lottery game name, for example india-playwin-super-lotto."),
    count: z
      .number()
      .int()
      .min(1)
      .max(5)
      .optional()
      .describe("Number of draws to generate. Maximum of 5 per request."),
  })
  .strict();

export type DrawInput = z.infer<typeof DrawInput>;

export const SupportedGamesInput = z
  .object({
    country: z.string().min(1).describe("Country name, for example India."),
  })
  .strict();

export type SupportedGamesInput = z.infer<typeof SupportedGamesInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type AnyMcpTool =
  | McpTool<CountriesInput, CountriesResponse>
  | McpTool<DrawInput, DrawResponse>
  | McpTool<SupportedGamesInput, SupportedGamesResponse>;

export function createCountriesTool(options: ClientOptions = {}): McpTool<CountriesInput, CountriesResponse> {
  return {
    name: "list_lottery_countries",
    description: "List every country supported by the random lottery number generation API.",
    method: "GET",
    path: "/lottery/countries",
    operationId: "getLotteryCountries",
    inputSchema: CountriesInput,
    handler: async (input: CountriesInput): Promise<CountriesResponse> => {
      const parsed = CountriesInput.parse(input);
      void parsed;
      const client = new LotteryClient(options);
      return client.getCountries();
    },
  };
}

export function createDrawTool(options: ClientOptions = {}): McpTool<DrawInput, DrawResponse> {
  return {
    name: "generate_lottery_draw",
    description: "Generate random lottery draw numbers for a given game, up to five draws per request.",
    method: "GET",
    path: "/lottery/draw",
    operationId: "getLotteryDraw",
    inputSchema: DrawInput,
    handler: async (input: DrawInput): Promise<DrawResponse> => {
      const parsed = DrawInput.parse(input);
      const client = new LotteryClient(options);
      return client.getDraw(parsed);
    },
  };
}

export function createSupportedGamesTool(
  options: ClientOptions = {}
): McpTool<SupportedGamesInput, SupportedGamesResponse> {
  return {
    name: "list_supported_lottery_games",
    description: "List the lottery games available for a country together with the resolved country name.",
    method: "GET",
    path: "/lottery/supported",
    operationId: "getSupportedLotteryGames",
    inputSchema: SupportedGamesInput,
    handler: async (input: SupportedGamesInput): Promise<SupportedGamesResponse> => {
      const parsed = SupportedGamesInput.parse(input);
      const client = new LotteryClient(options);
      return client.getSupportedGames(parsed);
    },
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createCountriesTool(),
  createDrawTool(),
  createSupportedGamesTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
