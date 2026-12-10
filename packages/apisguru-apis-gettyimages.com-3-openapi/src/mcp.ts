/**
 * Semantic MCP (Model Context Protocol) server surface for the Getty Images API v3.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link GettyImagesClient}.
 */
import { z } from "zod";
import { GettyImagesClient, SDK_ENDPOINTS } from "./client";
import type { OperationId, Primitive, QueryParams, SdkEndpoint } from "./client";

/** A single MCP tool exposing one Getty Images operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: GettyImagesClient) => Promise<unknown>;
}

/** Header inputs understood by the tools. */
type HeaderInput = "acceptLanguage" | "countryCode";

const HEADER_NAMES: Record<HeaderInput, string> = {
  acceptLanguage: "Accept-Language",
  countryCode: "GI-Country-Code",
};

const LANGUAGE_HEADER = z
  .string()
  .min(2)
  .describe("Response language, e.g. en-US, de, fr, pt-BR (see the API docs for the supported list)");

const COUNTRY_HEADER = z
  .string()
  .length(3)
  .describe("ISO Alpha-3 country code used to regionalise search results");

const str = z.string();
const int = z.number().int();
const bool = z.boolean();
const strList = z.array(z.string());
const intList = z.array(z.number().int());

function toEnum<const V extends readonly [string, ...string[]]>(values: V): z.ZodEnum<[string, ...string[]]> {
  return z.enum(values as unknown as [string, ...string[]]);
}

// ---- reusable enums -------------------------------------------------------

const sortOrder = toEnum(["best_match", "most_popular", "newest", "random"]);
const collectionsFilterType = toEnum(["include", "exclude"]);
const graphicalStylesFilterType = toEnum(["include", "exclude"]);
const boardRelationship = toEnum(["owned", "invited"]);
const boardSortOrder = toEnum([
  "date_last_updated_descending",
  "date_last_updated_ascending",
  "name_ascending",
  "name_decending",
]);
const downloadFileType = toEnum(["eps", "jpg"]);
const editorialSegment = toEnum(["archival", "entertainment", "news", "sports"]);

// ---- reusable bodies ------------------------------------------------------

const boardInfo = z
  .object({
    name: z.string().min(1).describe("Board name"),
    description: z.string().optional().describe("Board description"),
  })
  .strict();

const boardAssets = z.array(z.object({ asset_id: z.string().min(1).describe("Asset id to add") }).strict());

const commentRequest = z.object({ text: z.string().describe("Comment body") }).strict();

const acquireAssetLicenses = z
  .object({
    extended_licenses: z
      .array(z.record(z.string(), z.unknown()))
      .describe("Extended licenses to acquire, e.g. [{ license_type: 'multiseat' }]"),
    use_team_credits: z.boolean().optional().describe("Defaults to false"),
  })
  .strict();

const premiumAccessDownloadData = z
  .object({
    download_notes: z.string().optional().describe("Notes recorded against the download"),
    project_code: z.string().optional().describe("Project code required by some customers"),
  })
  .strict();

const usageBatch = z
  .array(
    z
      .object({
        asset_id: z.string().min(1).describe("Asset id whose usage is reported"),
        quantity: z.number().int().positive().describe("Number of usages"),
        usage_date: z.string().min(1).describe("Date of use, ISO 8601 (YYYY-MM-DD)"),
      })
      .strict()
  )
  .max(1000)
  .describe("Up to 1000 usage records");

const imageUpload = z
  .object({
    content_type: toEnum(["image/jpeg", "image/png"]).describe("MIME type of the uploaded bytes"),
    data: z.union([z.instanceof(Uint8Array), z.string()]).describe("Raw image bytes, or a string payload"),
  })
  .strict();

// ---- tool specification ---------------------------------------------------

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly operationId: OperationId;
  readonly headers?: readonly HeaderInput[];
  readonly query?: Record<string, z.ZodTypeAny>;
  readonly body?: z.ZodTypeAny;
  readonly pathTypes?: Record<string, z.ZodTypeAny>;
}

const PATH_PARAM = (name: string): z.ZodString =>
  z.string().min(1).max(256).describe(`Path parameter \`${name}\``);

function endpointFor(operationId: OperationId): SdkEndpoint {
  const found = SDK_ENDPOINTS.find((ep) => ep.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

function pathNamesOf(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

/**
 * Builds a fully typed MCP tool: the input schema is a strict object holding
 * the path parameters, an optional strict `query` object, an optional strict
 * `headers` object and an optional `body`.
 */
function defineTool(spec: ToolSpec): McpTool {
  const endpoint = endpointFor(spec.operationId);
  const pathNames = pathNamesOf(endpoint.path);

  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames) {
    shape[name] = spec.pathTypes?.[name] ?? PATH_PARAM(name);
  }

  const queryShape = spec.query ?? {};
  if (Object.keys(queryShape).length > 0) {
    shape.query = z
      .object(queryShape)
      .strict()
      .optional()
      .describe("Query string parameters; array values are sent comma separated");
  }

  const headerInputs = spec.headers ?? [];
  if (headerInputs.length > 0) {
    const headerShape: Record<string, z.ZodTypeAny> = {};
    for (const header of headerInputs) {
      headerShape[header] = header === "acceptLanguage" ? LANGUAGE_HEADER.optional() : COUNTRY_HEADER.optional();
    }
    shape.headers = z.object(headerShape).strict().optional().describe("Optional HTTP headers");
  }

  if (spec.body) {
    shape.body = spec.body;
  }

  const schema = z.object(shape).strict();

  return {
    name: spec.name,
    description: spec.description,
    operationId: endpoint.operationId,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: async (args: unknown, client: GettyImagesClient): Promise<unknown> => {
      const input = schema.parse(args) as Record<string, unknown>;
      const pathParams: Record<string, Primitive> = {};
      for (const name of pathNames) {
        pathParams[name] = input[name] as Primitive;
      }
      const query = (input.query ?? {}) as QueryParams;
      const headers: Record<string, string> = {};
      const headerValues = input.headers as Record<string, string | undefined> | undefined;
      if (headerValues) {
        for (const key of headerInputs) {
          const value = headerValues[key];
          if (value !== undefined) headers[HEADER_NAMES[key]] = value;
        }
      }
      return client.request(endpoint.method, endpoint.path, {
        path: pathParams,
        query,
        headers,
        body: input.body,
      });
    },
  };
}

const AL: HeaderInput = "acceptLanguage";
const GCC: HeaderInput = "countryCode";
const imageFields = strList.describe("Comma separated list of fields, e.g. ['summary_set']");
const page = int.min(1).describe("Page number, starting at 1");
const pageSize = int.min(1).max(100).describe("Results per page");

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "searchAffiliateImages",
    description: "Search affiliate images by phrase, optionally filtered by graphical style.",
    operationId: "searchAffiliateImages",
    headers: [AL],
    query: { phrase: str.optional(), style: toEnum(["photography", "vector"]).optional() },
  }),
  defineTool({
    name: "searchAffiliateVideos",
    description: "Search affiliate videos by phrase.",
    operationId: "searchAffiliateVideos",
    headers: [AL],
    query: { phrase: str.optional() },
  }),
  defineTool({
    name: "searchImagesByArtist",
    description: "Search for images by a photographer or artist name.",
    operationId: "searchImagesByArtist",
    headers: [AL],
    query: { artist_name: str.optional(), fields: imageFields.optional(), page: page.optional(), page_size: pageSize.optional() },
  }),
  defineTool({
    name: "searchVideosByArtist",
    description: "Search for videos by a photographer or artist name.",
    operationId: "searchVideosByArtist",
    headers: [AL],
    query: { artist_name: str.optional(), fields: imageFields.optional(), page: page.optional(), page_size: pageSize.optional() },
  }),
  defineTool({
    name: "getAssetChanges",
    description: "Get unconfirmed new, updated and deleted asset notifications for a partner channel.",
    operationId: "getAssetChanges",
    query: {
      channel_id: int.describe("Channel id from the asset change channels endpoint"),
      batch_size: int.min(1).max(2200).optional().describe("Number of assets to return, default and maximum 2200"),
    },
  }),
  defineTool({
    name: "confirmAssetChanges",
    description: "Acknowledge receipt of the asset change notifications of a change set.",
    operationId: "confirmAssetChanges",
    pathTypes: { "change-set-id": int.describe("Change set id returned by the asset changes endpoint") },
  }),
  defineTool({
    name: "getAssetChangeChannels",
    description: "List the asset change notification channels of the partner.",
    operationId: "getAssetChangeChannels",
  }),
  defineTool({
    name: "acquireAssetLicenses",
    description: "Acquire extended licenses (multiseat, unlimited, resale, indemnification) for an asset.",
    operationId: "acquireAssetLicenses",
    headers: [AL],
    body: acquireAssetLicenses,
  }),
  defineTool({
    name: "getSendEvents",
    description: "Retrieve asset send events, optionally continuing after a previous offset.",
    operationId: "getSendEvents",
    headers: [AL],
    query: {
      last_offset: str.optional().describe("ISO 8601 date/time; only later events are returned"),
      event_count: int.min(1).max(100).optional().describe("Number of events to return, default 50, maximum 100"),
    },
  }),
  defineTool({
    name: "getBoards",
    description: "Get all boards the user owns or has been invited to edit.",
    operationId: "getBoards",
    headers: [AL],
    query: {
      page: page.optional(),
      board_relationship: boardRelationship.optional(),
      sort_order: boardSortOrder.optional(),
      pageSize: pageSize.optional(),
    },
  }),
  defineTool({
    name: "createBoard",
    description: "Create a new board with a name and optional description.",
    operationId: "createBoard",
    headers: [AL],
    body: boardInfo,
  }),
  defineTool({
    name: "deleteBoard",
    description: "Delete a board by id.",
    operationId: "deleteBoard",
    headers: [AL],
  }),
  defineTool({
    name: "getBoard",
    description: "Get assets and metadata for a specific board.",
    operationId: "getBoard",
    headers: [AL],
  }),
  defineTool({
    name: "updateBoard",
    description: "Update the name and description of a board.",
    operationId: "updateBoard",
    headers: [AL],
    body: boardInfo,
  }),
  defineTool({
    name: "removeBoardAssets",
    description: "Remove a list of assets from a board.",
    operationId: "removeBoardAssets",
    headers: [AL],
    query: { asset_ids: strList.optional().describe("Asset ids to remove") },
  }),
  defineTool({
    name: "addBoardAssets",
    description: "Add a list of assets to a board and report which were added.",
    operationId: "addBoardAssets",
    headers: [AL],
    body: boardAssets,
  }),
  defineTool({
    name: "removeBoardAsset",
    description: "Remove a single asset from a board.",
    operationId: "removeBoardAsset",
    headers: [AL],
  }),
  defineTool({
    name: "addBoardAsset",
    description: "Add a single asset to a board; a no-op when it is already present.",
    operationId: "addBoardAsset",
    headers: [AL],
  }),
  defineTool({
    name: "getBoardComments",
    description: "Get the comments posted on a board.",
    operationId: "getBoardComments",
    headers: [AL],
  }),
  defineTool({
    name: "createBoardComment",
    description: "Add a comment to a board.",
    operationId: "createBoardComment",
    headers: [AL],
    body: commentRequest,
  }),
  defineTool({
    name: "deleteBoardComment",
    description: "Delete a comment from a board.",
    operationId: "deleteBoardComment",
    headers: [AL],
  }),
  defineTool({
    name: "getCollections",
    description: "Get the collections applicable for the authenticated customer.",
    operationId: "getCollections",
    headers: [AL],
  }),
  defineTool({
    name: "getCountries",
    description: "Get country names with their two and three letter ISO codes.",
    operationId: "getCountries",
    headers: [AL],
  }),
  defineTool({
    name: "getCurrentCustomer",
    description: "Get the name of the authenticated user.",
    operationId: "getCurrentCustomer",
    headers: [AL],
  }),
  defineTool({
    name: "getDownloads",
    description: "Get previously downloaded assets for a customer within a date range.",
    operationId: "getDownloads",
    headers: [AL],
    query: {
      date_from: str.optional().describe("ISO 8601 date; downloads on or after it"),
      date_to: str.optional().describe("ISO 8601 date; downloads on or before it"),
      use_time: bool.optional().describe("Use the time part of date_from/date_to, default false"),
      page: page.optional(),
      page_size: pageSize.optional(),
      product_type: str.optional().describe("Product type to include in the results"),
      company_downloads: bool.optional().describe("Return downloads for all users in the company"),
    },
  }),
  defineTool({
    name: "downloadImage",
    description: "Generate a download URI (or a 303 redirect) for an authorised image.",
    operationId: "downloadImage",
    headers: [AL],
    query: {
      auto_download: bool.optional().describe("Return a 303 redirect to the image, default true"),
      file_type: downloadFileType.optional(),
      height: str.optional().describe("Pixel height of the desired image"),
      product_id: int.optional().describe("Product instance identifier"),
      product_type: str.optional().describe("Product offering type"),
      use_team_credits: bool.optional().describe("Use iStock team credits"),
    },
    body: premiumAccessDownloadData,
  }),
  defineTool({
    name: "downloadVideo",
    description: "Generate a download URI (or a 303 redirect) for an authorised video.",
    operationId: "downloadVideo",
    headers: [AL],
    query: {
      auto_download: bool.optional().describe("Return a 303 redirect to the video, default false"),
      size: str.optional().describe("Size to download"),
      product_id: int.optional().describe("Product instance identifier"),
      product_type: str.optional().describe("Product offering type"),
      use_team_credits: bool.optional().describe("Use iStock team credits"),
    },
    body: premiumAccessDownloadData,
  }),
  defineTool({
    name: "getEvents",
    description: "Get metadata for multiple events by id.",
    operationId: "getEvents",
    headers: [AL],
    query: { ids: intList.optional().describe("Event ids"), fields: strList.optional().describe("Fields to return") },
  }),
  defineTool({
    name: "getEvent",
    description: "Get metadata for a single event.",
    operationId: "getEvent",
    headers: [AL],
    pathTypes: { id: int.describe("Event id") },
    query: { fields: strList.optional().describe("Fields to return") },
  }),
  defineTool({
    name: "getImages",
    description: "Get detailed metadata for multiple images by id (maximum 100 ids).",
    operationId: "getImages",
    headers: [AL],
    query: { ids: strList.optional().describe("Image ids"), fields: imageFields.optional() },
  }),
  defineTool({
    name: "getImage",
    description: "Get detailed metadata for a single image.",
    operationId: "getImage",
    headers: [AL],
    query: { fields: imageFields.optional() },
  }),
  defineTool({
    name: "getImageDownloadHistory",
    description: "Get the download history of a specific image asset.",
    operationId: "getImageDownloadHistory",
    headers: [AL],
    query: { company_downloads: bool.optional().describe("Include downloads of all company users") },
  }),
  defineTool({
    name: "getImagesFromSameSeries",
    description: "Retrieve creative images from the same series as a given image.",
    operationId: "getImagesFromSameSeries",
    headers: [AL],
    query: { fields: imageFields.optional(), page: page.optional(), page_size: pageSize.optional() },
  }),
  defineTool({
    name: "getSimilarImages",
    description: "Retrieve images similar to a given image.",
    operationId: "getSimilarImages",
    headers: [AL],
    query: { fields: imageFields.optional(), page: page.optional(), page_size: pageSize.optional() },
  }),
  defineTool({
    name: "getOrder",
    description: "Get metadata for an order.",
    operationId: "getOrder",
    headers: [AL],
    pathTypes: { id: int.describe("Order id") },
  }),
  defineTool({
    name: "getProducts",
    description: "Get the products available to the authenticated user.",
    operationId: "getProducts",
    headers: [AL],
    query: { fields: strList.optional().describe("Fields to return") },
  }),
  defineTool({
    name: "getPurchasedAssets",
    description: "Get assets purchased on gettyimages.com by the authenticated user.",
    operationId: "getPurchasedAssets",
    headers: [AL],
    query: {
      date_to: str.optional().describe("ISO 8601 date; purchases on or before it"),
      page: page.optional(),
      page_size: pageSize.optional(),
      date_from: str.optional().describe("ISO 8601 date; purchases on or after it"),
      company_purchases: bool.optional().describe("Return purchases for all company users"),
    },
  }),
  defineTool({
    name: "uploadSearchImage",
    description: "Upload a JPEG or PNG image used later by the search-by-image operations.",
    operationId: "uploadSearchImage",
    body: imageUpload,
  }),
  defineTool({
    name: "searchEvents",
    description: "Search editorial events by phrase, date range, segment and sort order.",
    operationId: "searchEvents",
    headers: [AL, GCC],
    query: {
      editorial_segment: editorialSegment.optional(),
      date_from: str.optional(),
      date_to: str.optional(),
      fields: strList.optional(),
      page: page.optional(),
      page_size: pageSize.optional(),
      phrase: str.optional(),
      sort_order: toEnum(["newest", "oldest", "relevance"]).optional(),
    },
  }),
  defineTool({
    name: "searchBlendedImages",
    description: "Search creative and editorial images together (deprecated blended endpoint).",
    operationId: "searchBlendedImages",
    headers: [AL, GCC],
    query: blendedImageQuery(),
  }),
  defineTool({
    name: "searchCreativeImages",
    description: "Search contemporary stock photos, illustrations and archival images.",
    operationId: "searchCreativeImages",
    headers: [AL, GCC],
    query: {
      ...blendedImageQuery(),
      exclude_keyword_ids: intList.optional(),
      exclude_editorial_use_only: bool.optional(),
      safe_search: bool.optional(),
      facet_fields: strList.optional(),
      include_facets: bool.optional(),
      facet_max_count: int.min(1).optional(),
    },
  }),
  defineTool({
    name: "searchCreativeImagesByImage",
    description: "Search for similar creative images from an uploaded image URL or an asset id.",
    operationId: "searchCreativeImagesByImage",
    headers: [AL, GCC],
    query: searchByImageQuery(),
  }),
  defineTool({
    name: "searchEditorialImages",
    description: "Search editorial stock photos, illustrations and archival images.",
    operationId: "searchEditorialImages",
    headers: [AL, GCC],
    query: {
      ...blendedImageQuery(),
      editorial_segments: z.array(editorialSegment).optional(),
      exclude_keyword_ids: intList.optional(),
      minimum_quality_rank: int.min(1).max(3).optional(),
      facet_fields: strList.optional(),
      include_facets: bool.optional(),
      facet_max_count: int.min(1).optional(),
    },
  }),
  defineTool({
    name: "searchCreativeVideos",
    description: "Search premium stock video, from archival film to contemporary 4K and HD footage.",
    operationId: "searchCreativeVideos",
    headers: [AL, GCC],
    query: {
      age_of_people: strList.optional(),
      artists: str.optional(),
      aspect_ratios: strList.optional(),
      collection_codes: strList.optional(),
      collections_filter_type: collectionsFilterType.optional(),
      compositions: strList.optional(),
      download_product: str.optional(),
      exclude_nudity: bool.optional(),
      exclude_editorial_use_only: bool.optional(),
      exclude_keyword_ids: intList.optional(),
      fields: strList.optional(),
      format_available: str.optional(),
      frame_rates: strList.optional(),
      image_techniques: strList.optional(),
      include_related_searches: bool.optional(),
      keyword_ids: intList.optional(),
      license_models: strList.optional(),
      orientations: strList.optional(),
      min_clip_length: int.min(0).optional(),
      max_clip_length: int.min(0).optional(),
      page: page.optional(),
      page_size: pageSize.optional(),
      phrase: str.optional(),
      safe_search: bool.optional(),
      sort_order: sortOrder.optional(),
      release_status: toEnum(["release", "unreleased", "none"]).optional(),
      facet_fields: strList.optional(),
      facet_max_count: int.min(1).optional(),
      include_facets: bool.optional(),
      viewpoints: strList.optional(),
    },
  }),
  defineTool({
    name: "searchCreativeVideosByImage",
    description: "Search for similar creative videos from an uploaded image URL or an asset id.",
    operationId: "searchCreativeVideosByImage",
    headers: [AL, GCC],
    query: searchByImageQuery(),
  }),
  defineTool({
    name: "searchEditorialVideos",
    description: "Search current and archival editorial video clips.",
    operationId: "searchEditorialVideos",
    headers: [AL, GCC],
    query: {
      age_of_people: strList.optional(),
      artists: str.optional(),
      aspect_ratios: strList.optional(),
      collection_codes: strList.optional(),
      collections_filter_type: collectionsFilterType.optional(),
      compositions: strList.optional(),
      date_from: str.optional(),
      date_to: str.optional(),
      download_product: str.optional(),
      editorial_video_types: strList.optional(),
      fields: strList.optional(),
      format_available: str.optional(),
      frame_rates: strList.optional(),
      image_techniques: strList.optional(),
      include_related_searches: bool.optional(),
      keyword_ids: intList.optional(),
      min_clip_length: int.min(0).optional(),
      max_clip_length: int.min(0).optional(),
      orientations: strList.optional(),
      page: page.optional(),
      page_size: pageSize.optional(),
      phrase: str.optional(),
      sort_order: sortOrder.optional(),
      specific_people: strList.optional(),
      release_status: toEnum(["release", "unreleased", "none"]).optional(),
      facet_fields: strList.optional(),
      include_facets: bool.optional(),
      facet_max_count: int.min(1).optional(),
      viewpoints: strList.optional(),
    },
  }),
  defineTool({
    name: "reportUsageBatch",
    description: "Report the usage of up to 1000 assets in a single idempotent batch.",
    operationId: "reportUsageBatch",
    body: usageBatch,
  }),
  defineTool({
    name: "getVideos",
    description: "Get detailed metadata for multiple videos by id (maximum 100 ids).",
    operationId: "getVideos",
    headers: [AL],
    query: { ids: strList.optional().describe("Video ids"), fields: strList.optional() },
  }),
  defineTool({
    name: "getVideo",
    description: "Get detailed metadata for a single video.",
    operationId: "getVideo",
    headers: [AL],
    query: { fields: strList.optional() },
  }),
  defineTool({
    name: "getVideoDownloadHistory",
    description: "Get the download history of a specific video asset.",
    operationId: "getVideoDownloadHistory",
    headers: [AL],
    query: { company_downloads: bool.optional().describe("Include downloads of all company users") },
  }),
  defineTool({
    name: "getVideosFromSameSeries",
    description: "Retrieve creative videos from the same series as a given video.",
    operationId: "getVideosFromSameSeries",
    headers: [AL],
    query: { fields: strList.optional(), page: page.optional(), page_size: pageSize.optional() },
  }),
  defineTool({
    name: "getSimilarVideos",
    description: "Retrieve videos similar to a given video.",
    operationId: "getSimilarVideos",
    headers: [AL],
    query: { fields: strList.optional(), page: page.optional(), page_size: pageSize.optional() },
  }),
];

/** Query parameters shared by the image search endpoints. */
function blendedImageQuery(): Record<string, z.ZodTypeAny> {
  return {
    age_of_people: strList.optional(),
    artists: str.optional(),
    collection_codes: strList.optional(),
    collections_filter_type: collectionsFilterType.optional(),
    color: str.optional(),
    compositions: strList.optional(),
    download_product: str.optional(),
    embed_content_only: bool.optional(),
    event_ids: intList.optional(),
    ethnicity: strList.optional(),
    exclude_nudity: bool.optional(),
    fields: strList.optional(),
    file_types: strList.optional(),
    graphical_styles: strList.optional(),
    graphical_styles_filter_type: graphicalStylesFilterType.optional(),
    include_related_searches: bool.optional(),
    keyword_ids: intList.optional(),
    minimum_size: str.optional(),
    number_of_people: strList.optional(),
    orientations: strList.optional(),
    page: page.optional(),
    page_size: pageSize.optional(),
    phrase: str.optional(),
    sort_order: sortOrder.optional(),
    specific_people: strList.optional(),
  };
}

/** Query parameters shared by the search-by-image endpoints. */
function searchByImageQuery(): Record<string, z.ZodTypeAny> {
  return {
    asset_id: str.optional().describe("Getty image or video id to search with"),
    exclude_editorial_use_only: bool.optional(),
    facet_fields: strList.optional(),
    facet_max_count: int.min(1).optional(),
    fields: strList.optional(),
    image_url: str.optional().describe("URL of a previously uploaded image"),
    include_facets: bool.optional(),
    page: page.optional(),
    page_size: pageSize.optional(),
    product_types: strList.optional(),
  };
}

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: GettyImagesClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
