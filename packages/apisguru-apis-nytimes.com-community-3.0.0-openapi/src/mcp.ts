import { z } from "zod";
import {
  CommunityClient,
  type ApiKeyParams,
  type ByDateParams,
  type ByDateResponse,
  type ByUrlParams,
  type ByUrlResponse,
  type ByUserParams,
  type ByUserResponse,
  type ClientOptions,
  type RecentResponse,
} from "./client.js";

const apiKeyField = z
  .string()
  .min(1)
  .describe("New York Times developer API key, sent as the api-key query parameter.");

export const CommentsByDateInput = z
  .object({
    apiKey: apiKeyField,
    date: z
      .string()
      .min(1)
      .optional()
      .describe("Restrict the comment feed to a single calendar date, formatted YYYY-MM-DD."),
  })
  .strict();

export const CommentsRecentInput = z
  .object({
    apiKey: apiKeyField,
  })
  .strict();

export const CommentsByUrlInput = z
  .object({
    apiKey: apiKeyField,
    url: z
      .string()
      .min(1)
      .optional()
      .describe("Canonical article URL whose user comments should be returned."),
  })
  .strict();

export const CommentsByUserInput = z
  .object({
    apiKey: apiKeyField,
    userID: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Numeric New York Times community user identifier to filter comments by."),
  })
  .strict();

export type CommentsByDateInput = z.infer<typeof CommentsByDateInput>;
export type CommentsRecentInput = z.infer<typeof CommentsRecentInput>;
export type CommentsByUrlInput = z.infer<typeof CommentsByUrlInput>;
export type CommentsByUserInput = z.infer<typeof CommentsByUserInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function toClientParams(input: CommentsByDateInput): ByDateParams {
  const base: ApiKeyParams = { apiKey: input.apiKey };
  return input.date === undefined ? base : { ...base, date: input.date };
}

function toUrlParams(input: CommentsByUrlInput): ByUrlParams {
  const base: ApiKeyParams = { apiKey: input.apiKey };
  return input.url === undefined ? base : { ...base, url: input.url };
}

function toUserParams(input: CommentsByUserInput): ByUserParams {
  const base: ApiKeyParams = { apiKey: input.apiKey };
  return input.userID === undefined ? base : { ...base, userID: input.userID };
}

export function createCommentsByDateTool(options: ClientOptions = {}): McpTool<CommentsByDateInput, ByDateResponse> {
  return {
    name: "comments_by_date",
    description:
      "List New York Times user comments published on a given date, with totals for comments found and returned.",
    method: "GET",
    path: "/user-content/by-date.json",
    operationId: "GET_user-content-by-date-json",
    inputSchema: CommentsByDateInput,
    handler: async (input: CommentsByDateInput): Promise<ByDateResponse> => {
      const parsed = CommentsByDateInput.parse(input);
      return new CommunityClient(options).commentsByDate(toClientParams(parsed));
    },
  };
}

export function createCommentsRecentTool(options: ClientOptions = {}): McpTool<CommentsRecentInput, RecentResponse> {
  return {
    name: "comments_recent",
    description: "Fetch the most recent New York Times user comments across all articles.",
    method: "GET",
    path: "/user-content/recent.json",
    operationId: "GET_user-content-recent-json",
    inputSchema: CommentsRecentInput,
    handler: async (input: CommentsRecentInput): Promise<RecentResponse> => {
      const parsed = CommentsRecentInput.parse(input);
      return new CommunityClient(options).commentsRecent({ apiKey: parsed.apiKey });
    },
  };
}

export function createCommentsByUrlTool(options: ClientOptions = {}): McpTool<CommentsByUrlInput, ByUrlResponse> {
  return {
    name: "comments_by_url",
    description:
      "List user comments for a specific New York Times article URL including reply, recommendation and editor selection totals.",
    method: "GET",
    path: "/user-content/url.json",
    operationId: "GET_user-content-url-json",
    inputSchema: CommentsByUrlInput,
    handler: async (input: CommentsByUrlInput): Promise<ByUrlResponse> => {
      const parsed = CommentsByUrlInput.parse(input);
      return new CommunityClient(options).commentsByUrl(toUrlParams(parsed));
    },
  };
}

export function createCommentsByUserTool(options: ClientOptions = {}): McpTool<CommentsByUserInput, ByUserResponse> {
  return {
    name: "comments_by_user",
    description: "List user comments authored by a single New York Times community user identifier.",
    method: "GET",
    path: "/user-content/user.json",
    operationId: "GET_user-content-user-json",
    inputSchema: CommentsByUserInput,
    handler: async (input: CommentsByUserInput): Promise<ByUserResponse> => {
      const parsed = CommentsByUserInput.parse(input);
      return new CommunityClient(options).commentsByUser(toUserParams(parsed));
    },
  };
}

export type McpToolEntry =
  | McpTool<CommentsByDateInput, ByDateResponse>
  | McpTool<CommentsRecentInput, RecentResponse>
  | McpTool<CommentsByUrlInput, ByUrlResponse>
  | McpTool<CommentsByUserInput, ByUserResponse>;

export const MCP_TOOLS: readonly McpToolEntry[] = [
  createCommentsByDateTool(),
  createCommentsRecentTool(),
  createCommentsByUrlTool(),
  createCommentsByUserTool(),
];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
