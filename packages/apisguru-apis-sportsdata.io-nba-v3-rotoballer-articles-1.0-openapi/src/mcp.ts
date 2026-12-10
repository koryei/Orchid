import { z } from "zod";
import {
  RotoBallerArticlesClient,
  type Article,
  type ClientOptions,
} from "./client.js";

const FormatSchema = z
  .enum(["xml", "json"])
  .describe("Desired response format. Valid entries are xml or json.");

const SubscriptionKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("SportsDataIO subscription key sent as the Ocp-Apim-Subscription-Key header.");

export const ListArticlesInput = z
  .object({
    format: FormatSchema.optional(),
    subscriptionKey: SubscriptionKeySchema,
  })
  .strict();

export const ListArticlesByDateInput = z
  .object({
    format: FormatSchema.optional(),
    date: z
      .string()
      .min(1)
      .describe("The date of the news, for example 2017-JUL-31 or 2017-SEP-01."),
    subscriptionKey: SubscriptionKeySchema,
  })
  .strict();

export const ListArticlesByPlayerInput = z
  .object({
    format: FormatSchema.optional(),
    playerId: z
      .string()
      .min(1)
      .describe("Unique FantasyData player ID, for example 10000507."),
    subscriptionKey: SubscriptionKeySchema,
  })
  .strict();

export type ListArticlesInput = z.infer<typeof ListArticlesInput>;
export type ListArticlesByDateInput = z.infer<typeof ListArticlesByDateInput>;
export type ListArticlesByPlayerInput = z.infer<typeof ListArticlesByPlayerInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<Article[]>;
}

export function createListArticlesTool(options: ClientOptions = {}): McpTool<ListArticlesInput> {
  return {
    name: "rotoballer_articles",
    description:
      "List every RotoBaller NBA article with its author, source, content, players and terms of use.",
    method: "GET",
    path: "/{format}/RotoBallerArticles",
    operationId: "RotoballerArticles",
    inputSchema: ListArticlesInput,
    handler: async (input: ListArticlesInput): Promise<Article[]> => {
      const parsed = ListArticlesInput.parse(input);
      const client = new RotoBallerArticlesClient(options);
      return client.listArticles(parsed);
    },
  };
}

export function createListArticlesByDateTool(
  options: ClientOptions = {}
): McpTool<ListArticlesByDateInput> {
  return {
    name: "rotoballer_articles_by_date",
    description: "List RotoBaller NBA articles published on a specific date.",
    method: "GET",
    path: "/{format}/RotoBallerArticlesByDate/{date}",
    operationId: "RotoballerArticlesByDate",
    inputSchema: ListArticlesByDateInput,
    handler: async (input: ListArticlesByDateInput): Promise<Article[]> => {
      const parsed = ListArticlesByDateInput.parse(input);
      const client = new RotoBallerArticlesClient(options);
      return client.listArticlesByDate(parsed);
    },
  };
}

export function createListArticlesByPlayerTool(
  options: ClientOptions = {}
): McpTool<ListArticlesByPlayerInput> {
  return {
    name: "rotoballer_articles_by_player",
    description: "List RotoBaller NBA articles that mention a specific FantasyData player ID.",
    method: "GET",
    path: "/{format}/RotoBallerArticlesByPlayerID/{playerid}",
    operationId: "RotoballerArticlesByPlayer",
    inputSchema: ListArticlesByPlayerInput,
    handler: async (input: ListArticlesByPlayerInput): Promise<Article[]> => {
      const parsed = ListArticlesByPlayerInput.parse(input);
      const client = new RotoBallerArticlesClient(options);
      return client.listArticlesByPlayer(parsed);
    },
  };
}

export type AnyMcpTool =
  | McpTool<ListArticlesInput>
  | McpTool<ListArticlesByDateInput>
  | McpTool<ListArticlesByPlayerInput>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createListArticlesTool(),
  createListArticlesByDateTool(),
  createListArticlesByPlayerTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
