import { z } from "zod";
import {
  MediaClient,
  type ClientOptions,
  type MediaItem,
  type MediaListResponse,
} from "./client.js";

export const ListMediaItemsInput = z
  .object({
    order: z
      .enum(["ascending", "descending"])
      .optional()
      .describe("The order of search results. Defaults to descending."),
    page_index: z.number().int().min(0).optional().describe("Which page to retrieve in pagination."),
    page_size: z.number().int().min(0).optional().describe("How many items at most per page."),
    start_time: z
      .string()
      .min(1)
      .optional()
      .describe("Retrieve results created on or after this timestamp (ISO 8601)."),
    end_time: z
      .string()
      .min(1)
      .optional()
      .describe("Retrieve results created on or before this timestamp (ISO 8601)."),
  })
  .strict();

export const MediaIdInput = z
  .object({
    id: z.string().min(1).describe("The UUID of the media item."),
  })
  .strict();

export const UpdateMediaItemInput = z
  .object({
    id: z.string().min(1).describe("The UUID of the media item."),
    description: z.string().optional().describe("A description of the media file."),
    max_downloads_allowed: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe(
        "The maximum number of times the file may be downloaded. Unlimited when not provided."
      ),
    metadata_primary: z
      .string()
      .optional()
      .describe("A string containing metadata about the media file."),
    metadata_secondary: z
      .string()
      .optional()
      .describe("A string containing further metadata about the media file."),
    mime_type: z.string().optional().describe("The MIME type of the media file."),
    public: z
      .boolean()
      .optional()
      .describe("Whether the item is publicly available without authentication."),
    title: z.string().optional().describe("A title for the media file."),
  })
  .strict();

export type ListMediaItemsInput = z.infer<typeof ListMediaItemsInput>;
export type MediaIdInput = z.infer<typeof MediaIdInput>;
export type UpdateMediaItemInput = z.infer<typeof UpdateMediaItemInput>;

export interface DeletedResult {
  readonly deleted: string;
}

export interface UpdatedResult {
  readonly updated: string;
}

export type McpToolResult = MediaListResponse | MediaItem | DeletedResult | UpdatedResult;

export interface McpTool<TInput, TResult = McpToolResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export type MediaTool =
  | McpTool<ListMediaItemsInput, MediaListResponse>
  | McpTool<MediaIdInput, MediaItem>
  | McpTool<MediaIdInput, DeletedResult>
  | McpTool<UpdateMediaItemInput, UpdatedResult>;

export function createListMediaItemsTool(
  options: ClientOptions = {}
): McpTool<ListMediaItemsInput, MediaListResponse> {
  return {
    name: "list_media_items",
    description:
      "List and search media items with optional ordering, pagination and creation-time filters.",
    method: "GET",
    path: "/",
    operationId: "list-and-search-media-items",
    inputSchema: ListMediaItemsInput,
    handler: async (input: ListMediaItemsInput): Promise<MediaListResponse> => {
      const parsed = ListMediaItemsInput.parse(input);
      return new MediaClient(options).listMediaItems(parsed);
    },
  };
}

export function createRetrieveMediaItemTool(
  options: ClientOptions = {}
): McpTool<MediaIdInput, MediaItem> {
  return {
    name: "retrieve_media_item",
    description: "Retrieve information about a single media item by its UUID.",
    method: "GET",
    path: "/:id/info",
    operationId: "retrieve-a-media-item",
    inputSchema: MediaIdInput,
    handler: async (input: MediaIdInput): Promise<MediaItem> => {
      const parsed = MediaIdInput.parse(input);
      return new MediaClient(options).retrieveMediaItem(parsed.id);
    },
  };
}

export function createDeleteMediaItemTool(
  options: ClientOptions = {}
): McpTool<MediaIdInput, DeletedResult> {
  return {
    name: "delete_media_item",
    description: "Delete a previously created media item by its UUID.",
    method: "DELETE",
    path: "/:id",
    operationId: "delete-a-media-item",
    inputSchema: MediaIdInput,
    handler: async (input: MediaIdInput): Promise<DeletedResult> => {
      const parsed = MediaIdInput.parse(input);
      await new MediaClient(options).deleteMediaItem(parsed.id);
      return { deleted: parsed.id };
    },
  };
}

export function createUpdateMediaItemTool(
  options: ClientOptions = {}
): McpTool<UpdateMediaItemInput, UpdatedResult> {
  return {
    name: "update_media_item",
    description:
      "Update the metadata of a previously created media item: title, description, MIME type, download limit, visibility and custom metadata.",
    method: "PUT",
    path: "/:id/info",
    operationId: "update-a-media-item",
    inputSchema: UpdateMediaItemInput,
    handler: async (input: UpdateMediaItemInput): Promise<UpdatedResult> => {
      const parsed = UpdateMediaItemInput.parse(input);
      const { id, ...rest } = parsed;
      await new MediaClient(options).updateMediaItem(id, rest);
      return { updated: id };
    },
  };
}

export const MCP_TOOLS: readonly MediaTool[] = [
  createListMediaItemsTool(),
  createRetrieveMediaItemTool(),
  createDeleteMediaItemTool(),
  createUpdateMediaItemTool(),
];

export function findTool(name: string): MediaTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
