import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Campaign,
  type JsonObject,
  type Language,
  type MediaItem,
  type MediaTypeHolder,
  type Source,
  type SyndicateMarshaller,
  type Tag,
  type TagLanguage,
  type TagType,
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

/** Semantic MCP server exposing every operation of the HHS Media Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hhs.gov-2-openapi";
const SERVER_VERSION = "2.0.0";

const idSchema = z.number().int().min(1).describe("Numeric record identifier");
const formatSchema = z
  .enum(["json", "xml", "html"])
  .describe("Response rendering format appended to the path");
const maxSchema = z.number().int().min(1).max(10_000).optional().describe("Maximum number of records to return");
const offsetSchema = z.number().int().min(0).optional().describe("Offset of the record set for pagination");
const sortSchema = z.string().min(1).optional().describe("Comma separated sort fields, prefix with - for descending");
const displayMethodSchema = z
  .enum(["mv", "list", "feed"])
  .optional()
  .describe("HTML rendering method: mv, list or feed");
const boolSchema = (description: string): z.ZodOptional<z.ZodBoolean> =>
  z.boolean().optional().describe(description);

const listShape = {
  max: maxSchema,
  offset: offsetSchema,
  sort: sortSchema,
};

const searchInputSchema = z
  .object({
    q: z.string().min(1).describe("Lucene search query supplied by the user"),
    ...listShape,
  })
  .strict();

const campaignListInputSchema = z.object({ ...listShape }).strict();

const campaignMediaInputSchema = z.object({ id: idSchema, ...listShape }).strict();

const campaignSyndicateInputSchema = z
  .object({ id: idSchema, format: formatSchema, displayMethod: displayMethodSchema })
  .strict();

const languageListInputSchema = z.object({ ...listShape }).strict();

const idOnlyInputSchema = z.object({ id: idSchema }).strict();

const mediaListInputSchema = z
  .object({
    ...listShape,
    order: z.string().min(1).optional().describe("Ascending or descending order"),
    mediaTypes: z.string().min(1).optional().describe("Restrict to the supplied media types"),
    name: z.string().min(1).optional().describe("Exact media name, case insensitive"),
    collectionId: z.number().int().optional().describe("Restrict to a collection"),
    nameContains: z.string().min(1).optional().describe("Partial media name, case insensitive"),
    descriptionContains: z.string().min(1).optional().describe("Partial description, case insensitive"),
    sourceUrl: z.string().min(1).optional().describe("Exact source URL"),
    sourceUrlContains: z.string().min(1).optional().describe("Partial source URL"),
    customThumbnailUrl: z.string().min(1).optional().describe("Exact custom thumbnail URL"),
    customThumbnailUrlContains: z.string().min(1).optional().describe("Partial custom thumbnail URL"),
    dateContentAuthored: z.string().min(1).optional().describe("Authored on the given day (RFC 3339)"),
    dateContentUpdated: z.string().min(1).optional().describe("Updated on the given day (RFC 3339)"),
    dateContentPublished: z.string().min(1).optional().describe("Published on the given day (RFC 3339)"),
    dateContentReviewed: z.string().min(1).optional().describe("Reviewed on the given day (RFC 3339)"),
    dateSyndicationCaptured: z.string().min(1).optional().describe("Syndication captured on the given day"),
    dateSyndicationUpdated: z.string().min(1).optional().describe("Syndication updated on the given day"),
    contentAuthoredSinceDate: z.string().min(1).optional().describe("Authored since the given day"),
    contentAuthoredBeforeDate: z.string().min(1).optional().describe("Authored before the given day"),
    contentAuthoredInRange: z.string().min(1).optional().describe("Authored within a comma separated range"),
    contentUpdatedSinceDate: z.string().min(1).optional().describe("Updated since the given day"),
    contentUpdatedBeforeDate: z.string().min(1).optional().describe("Updated before the given day"),
    contentUpdatedInRange: z.string().min(1).optional().describe("Updated within a comma separated range"),
    contentPublishedSinceDate: z.string().min(1).optional().describe("Published since the given day"),
    contentPublishedBeforeDate: z.string().min(1).optional().describe("Published before the given day"),
    contentPublishedInRange: z.string().min(1).optional().describe("Published within a comma separated range"),
    contentReviewedSinceDate: z.string().min(1).optional().describe("Reviewed since the given day"),
    contentReviewedBeforeDate: z.string().min(1).optional().describe("Reviewed before the given day"),
    contentReviewedInRange: z.string().min(1).optional().describe("Reviewed within a comma separated range"),
    syndicationCapturedSinceDate: z.string().min(1).optional().describe("Syndication captured since day"),
    syndicationCapturedBeforeDate: z.string().min(1).optional().describe("Syndication captured before day"),
    syndicationCapturedInRange: z.string().min(1).optional().describe("Syndication captured in range"),
    syndicationUpdatedSinceDate: z.string().min(1).optional().describe("Syndication updated since day"),
    syndicationUpdatedBeforeDate: z.string().min(1).optional().describe("Syndication updated before day"),
    syndicationUpdatedInRange: z.string().min(1).optional().describe("Syndication updated in range"),
    syndicationVisibleSinceDate: z.string().min(1).optional().describe("Syndication visible since day"),
    syndicationVisibleBeforeDate: z.string().min(1).optional().describe("Syndication visible before day"),
    syndicationVisibleInRange: z.string().min(1).optional().describe("Syndication visible in range"),
    languageId: z.number().int().optional().describe("Written in the language with this id"),
    languageName: z.string().min(1).optional().describe("Written in the language with this name"),
    languageIsoCode: z.string().min(1).optional().describe("Written in the language with this 639-2 code"),
    hash: z.string().min(1).optional().describe("Exact content hash"),
    hashContains: z.string().min(1).optional().describe("Partial content hash"),
    sourceId: z.number().int().optional().describe("Belongs to the source with this id"),
    sourceName: z.string().min(1).optional().describe("Belongs to the source with this name"),
    sourceNameContains: z.string().min(1).optional().describe("Belongs to the source with this partial name"),
    sourceAcronym: z.string().min(1).optional().describe("Belongs to the source with this acronym"),
    sourceAcronymContains: z.string().min(1).optional().describe("Belongs to the source with this partial acronym"),
    tagIds: z.string().min(1).optional().describe("Comma separated tag ids"),
    restrictToSet: z.string().min(1).optional().describe("Comma separated media ids"),
    createdBy: z.string().min(1).optional().describe("Creator value"),
  })
  .strict();

const popularMediaInputSchema = z.object({ format: formatSchema, ...listShape }).strict();

const mediaSearchInputSchema = z
  .object({
    q: z.string().min(1).describe("Keyword or URL search query"),
    ...listShape,
  })
  .strict();

const mediaContentInputSchema = z
  .object({ id: idSchema, calledByBuild: boolSchema("Whether the call originates from a build") })
  .strict();

const mediaEmbedInputSchema = z
  .object({
    id: idSchema,
    flavor: z.enum(["javascript", "iframe"]).optional().describe("Embed flavor"),
    width: z.number().int().min(1).optional().describe("Iframe width in pixels"),
    height: z.number().int().min(1).optional().describe("Iframe height in pixels"),
    iframeName: z.string().min(1).optional().describe("Iframe element name"),
    excludeJquery: boolSchema("Omit the JQuery library reference"),
    excludeDiv: boolSchema("Omit the div to insert content into"),
    divId: z.string().min(1).optional().describe("Name of the div to insert content into"),
    displayMethod: displayMethodSchema,
  })
  .strict();

const relatedMediaInputSchema = z.object({ id: idSchema, format: formatSchema, ...listShape }).strict();

const mediaSyndicateInputSchema = z
  .object({
    id: idSchema,
    format: formatSchema,
    cssClass: z.string().min(1).optional().describe("CSS class to target for extraction"),
    stripStyles: boolSchema("Remove inline styles"),
    stripScripts: boolSchema("Remove script tags"),
    stripImages: boolSchema("Remove image tags"),
    stripBreaks: boolSchema("Remove break tags"),
    stripClasses: boolSchema("Remove class attributes"),
    fontSize: z.number().int().min(1).optional().describe("Font size in points for p, div and span tags"),
    imageFloat: z.enum(["left", "right"]).optional().describe("CSS float applied to images"),
    imageMargin: z
      .string()
      .regex(/^\d+(,\d+){3}$/)
      .optional()
      .describe("Four CSV pixel margins: north,east,south,west"),
    autoplay: boolSchema("Autoplay embedded video"),
    rel: boolSchema("Show related items at the end of playback"),
  })
  .strict();

const formatOnlyInputSchema = z.object({ format: formatSchema }).strict();

const sourceListInputSchema = z.object({ ...listShape }).strict();

const sourceSyndicateInputSchema = z
  .object({ id: idSchema, format: formatSchema, displayMethod: displayMethodSchema })
  .strict();

const tagListInputSchema = z
  .object({
    format: formatSchema,
    ...listShape,
    name: z.string().min(1).optional().describe("Tag name"),
    nameContains: z.string().min(1).optional().describe("Partial tag name"),
    mediaId: z.number().int().optional().describe("Tags associated with this media id"),
    typeId: z.number().int().optional().describe("Tags of this tag type id"),
    typeName: z.string().min(1).optional().describe("Tags of this tag type name"),
  })
  .strict();

const tagMediaInputSchema = z.object({ id: idSchema, format: formatSchema, ...listShape }).strict();

const tagByIdInputSchema = z.object({ id: idSchema, format: formatSchema }).strict();

const userMediaListInputSchema = z.object({ id: idSchema, displayMethod: displayMethodSchema }).strict();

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
      name: "search_resources",
      description: "Global Lucene search across every resource (GET /resources.json).",
      method: "GET",
      path: "/resources.json",
      operationId: "searchResources",
      inputSchema: searchInputSchema,
      handler: (input) =>
        run(searchInputSchema, input, (p) =>
          client.searchResources({ q: p.q, max: p.max, offset: p.offset, sort: p.sort })
        ),
    },
    {
      name: "list_campaigns",
      description: "List syndication campaigns, paginated and sortable (GET /resources/campaigns.json).",
      method: "GET",
      path: "/resources/campaigns.json",
      operationId: "listCampaigns",
      inputSchema: campaignListInputSchema,
      handler: (input) => run(campaignListInputSchema, input, (p) => client.listCampaigns(p)),
    },
    {
      name: "get_campaign",
      description: "Fetch a single campaign by numeric id (GET /resources/campaigns/{id}.json).",
      method: "GET",
      path: "/resources/campaigns/{id}.json",
      operationId: "getCampaign",
      inputSchema: idOnlyInputSchema,
      handler: (input) => run(idOnlyInputSchema, input, (p) => client.getCampaign({ id: p.id })),
    },
    {
      name: "list_campaign_media",
      description: "List media items belonging to a campaign (GET /resources/campaigns/{id}/media.json).",
      method: "GET",
      path: "/resources/campaigns/{id}/media.json",
      operationId: "listCampaignMedia",
      inputSchema: campaignMediaInputSchema,
      handler: (input) =>
        run(campaignMediaInputSchema, input, (p) =>
          client.listCampaignMedia({ id: p.id, max: p.max, offset: p.offset, sort: p.sort })
        ),
    },
    {
      name: "syndicate_campaign",
      description:
        "Render the media items of a campaign in a syndication format (GET /resources/campaigns/{id}/syndicate.{format}).",
      method: "GET",
      path: "/resources/campaigns/{id}/syndicate.{format}",
      operationId: "syndicateCampaign",
      inputSchema: campaignSyndicateInputSchema,
      handler: (input) =>
        run(campaignSyndicateInputSchema, input, (p) =>
          client.syndicateCampaign({ id: p.id, format: p.format, displayMethod: p.displayMethod })
        ),
    },
    {
      name: "list_languages",
      description: "List languages known to the syndication system (GET /resources/languages.json).",
      method: "GET",
      path: "/resources/languages.json",
      operationId: "listLanguages",
      inputSchema: languageListInputSchema,
      handler: (input) => run(languageListInputSchema, input, (p) => client.listLanguages(p)),
    },
    {
      name: "get_language",
      description: "Fetch a language by numeric id (GET /resources/languages/{id}.json).",
      method: "GET",
      path: "/resources/languages/{id}.json",
      operationId: "getLanguage",
      inputSchema: idOnlyInputSchema,
      handler: (input) => run(idOnlyInputSchema, input, (p) => client.getLanguage({ id: p.id })),
    },
    {
      name: "list_media",
      description:
        "List media items filtered by dozens of facets such as dates, language, source, tags and hash (GET /resources/media.json).",
      method: "GET",
      path: "/resources/media.json",
      operationId: "listMedia",
      inputSchema: mediaListInputSchema,
      handler: (input) =>
        run(mediaListInputSchema, input, (p) => {
          const rest: Record<string, unknown> = { ...p };
          return client.listMedia(rest);
        }),
    },
    {
      name: "list_featured_media",
      description: "List the featured media items of the system (GET /resources/media/featured.json).",
      method: "GET",
      path: "/resources/media/featured.json",
      operationId: "listFeaturedMedia",
      inputSchema: campaignListInputSchema,
      handler: (input) => run(campaignListInputSchema, input, (p) => client.listFeaturedMedia(p)),
    },
    {
      name: "list_most_popular_media",
      description: "List the highest rated media items (GET /resources/media/mostPopularMedia.{format}).",
      method: "GET",
      path: "/resources/media/mostPopularMedia.{format}",
      operationId: "listMostPopularMedia",
      inputSchema: popularMediaInputSchema,
      handler: (input) =>
        run(popularMediaInputSchema, input, (p) =>
          client.listMostPopularMedia({ format: p.format, max: p.max, offset: p.offset, sort: p.sort })
        ),
    },
    {
      name: "search_media",
      description: "Full media search by keyword or URL (GET /resources/media/searchResults.json).",
      method: "GET",
      path: "/resources/media/searchResults.json",
      operationId: "searchMedia",
      inputSchema: mediaSearchInputSchema,
      handler: (input) =>
        run(mediaSearchInputSchema, input, (p) =>
          client.searchMedia({ q: p.q, max: p.max, offset: p.offset, sort: p.sort })
        ),
    },
    {
      name: "get_media",
      description: "Fetch a media item by numeric id (GET /resources/media/{id}.json).",
      method: "GET",
      path: "/resources/media/{id}.json",
      operationId: "getMedia",
      inputSchema: idOnlyInputSchema,
      handler: (input) => run(idOnlyInputSchema, input, (p) => client.getMedia({ id: p.id })),
    },
    {
      name: "get_media_content",
      description: "Fetch the raw media content such as html or an image (GET /resources/media/{id}/content).",
      method: "GET",
      path: "/resources/media/{id}/content",
      operationId: "getMediaContent",
      inputSchema: mediaContentInputSchema,
      handler: (input) =>
        run(mediaContentInputSchema, input, (p) =>
          client.getMediaContent({ id: p.id, calledByBuild: p.calledByBuild })
        ),
    },
    {
      name: "get_media_embed",
      description: "Generate javascript or iframe embed code for a media item (GET /resources/media/{id}/embed.json).",
      method: "GET",
      path: "/resources/media/{id}/embed.json",
      operationId: "getMediaEmbed",
      inputSchema: mediaEmbedInputSchema,
      handler: (input) =>
        run(mediaEmbedInputSchema, input, (p) =>
          client.getMediaEmbed({
            id: p.id,
            flavor: p.flavor,
            width: p.width,
            height: p.height,
            iframeName: p.iframeName,
            excludeJquery: p.excludeJquery,
            excludeDiv: p.excludeDiv,
            divId: p.divId,
            displayMethod: p.displayMethod,
          })
        ),
    },
    {
      name: "get_media_preview",
      description: "Fetch the JPG preview of a media item (GET /resources/media/{id}/preview.jpg).",
      method: "GET",
      path: "/resources/media/{id}/preview.jpg",
      operationId: "getMediaPreview",
      inputSchema: idOnlyInputSchema,
      handler: (input) => run(idOnlyInputSchema, input, (p) => client.getMediaPreview({ id: p.id })),
    },
    {
      name: "list_related_media",
      description: "List media items related to a media item (GET /resources/media/{id}/relatedMedia.{format}).",
      method: "GET",
      path: "/resources/media/{id}/relatedMedia.{format}",
      operationId: "listRelatedMedia",
      inputSchema: relatedMediaInputSchema,
      handler: (input) =>
        run(relatedMediaInputSchema, input, (p) =>
          client.listRelatedMedia({ id: p.id, format: p.format, max: p.max, offset: p.offset, sort: p.sort })
        ),
    },
    {
      name: "syndicate_media",
      description:
        "Render syndicated content for a media item with optional HTML stripping and styling (GET /resources/media/{id}/syndicate.{format}).",
      method: "GET",
      path: "/resources/media/{id}/syndicate.{format}",
      operationId: "syndicateMedia",
      inputSchema: mediaSyndicateInputSchema,
      handler: (input) =>
        run(mediaSyndicateInputSchema, input, (p) =>
          client.syndicateMedia({
            id: p.id,
            format: p.format,
            cssClass: p.cssClass,
            stripStyles: p.stripStyles,
            stripScripts: p.stripScripts,
            stripImages: p.stripImages,
            stripBreaks: p.stripBreaks,
            stripClasses: p.stripClasses,
            fontSize: p.fontSize,
            imageFloat: p.imageFloat,
            imageMargin: p.imageMargin,
            autoplay: p.autoplay,
            rel: p.rel,
          })
        ),
    },
    {
      name: "get_media_thumbnail",
      description: "Fetch the JPG thumbnail of a media item (GET /resources/media/{id}/thumbnail.jpg).",
      method: "GET",
      path: "/resources/media/{id}/thumbnail.jpg",
      operationId: "getMediaThumbnail",
      inputSchema: idOnlyInputSchema,
      handler: (input) => run(idOnlyInputSchema, input, (p) => client.getMediaThumbnail({ id: p.id })),
    },
    {
      name: "get_media_youtube_metadata",
      description: "Fetch Youtube metadata for a video media item (GET /resources/media/{id}/youtubeMetaData.json).",
      method: "GET",
      path: "/resources/media/{id}/youtubeMetaData.json",
      operationId: "getMediaYoutubeMetadata",
      inputSchema: idOnlyInputSchema,
      handler: (input) => run(idOnlyInputSchema, input, (p) => client.getMediaYoutubeMetadata({ id: p.id })),
    },
    {
      name: "list_media_types",
      description: "List the available media types (GET /resources/mediaTypes.{format}).",
      method: "GET",
      path: "/resources/mediaTypes.{format}",
      operationId: "listMediaTypes",
      inputSchema: formatOnlyInputSchema,
      handler: (input) => run(formatOnlyInputSchema, input, (p) => client.listMediaTypes({ format: p.format })),
    },
    {
      name: "list_sources",
      description: "List syndication sources with pagination and sorting (GET /resources/sources.json).",
      method: "GET",
      path: "/resources/sources.json",
      operationId: "listSources",
      inputSchema: sourceListInputSchema,
      handler: (input) => run(sourceListInputSchema, input, (p) => client.listSources(p)),
    },
    {
      name: "get_source",
      description: "Fetch a syndication source by numeric id (GET /resources/sources/{id}.json).",
      method: "GET",
      path: "/resources/sources/{id}.json",
      operationId: "getSource",
      inputSchema: idOnlyInputSchema,
      handler: (input) => run(idOnlyInputSchema, input, (p) => client.getSource({ id: p.id })),
    },
    {
      name: "syndicate_source",
      description:
        "Render the media items of a source in a syndication format (GET /resources/sources/{id}/syndicate.{format}).",
      method: "GET",
      path: "/resources/sources/{id}/syndicate.{format}",
      operationId: "syndicateSource",
      inputSchema: sourceSyndicateInputSchema,
      handler: (input) =>
        run(sourceSyndicateInputSchema, input, (p) =>
          client.syndicateSource({ id: p.id, format: p.format, displayMethod: p.displayMethod })
        ),
    },
    {
      name: "list_tags",
      description: "List tags filtered by name, media id or tag type (GET /resources/tags.{format}).",
      method: "GET",
      path: "/resources/tags.{format}",
      operationId: "listTags",
      inputSchema: tagListInputSchema,
      handler: (input) =>
        run(tagListInputSchema, input, (p) =>
          client.listTags({
            format: p.format,
            sort: p.sort,
            max: p.max,
            offset: p.offset,
            name: p.name,
            nameContains: p.nameContains,
            mediaId: p.mediaId,
            typeId: p.typeId,
            typeName: p.typeName,
          })
        ),
    },
    {
      name: "list_tag_languages",
      description: "List the languages tags can be expressed in (GET /resources/tags/tagLanguages.{format}).",
      method: "GET",
      path: "/resources/tags/tagLanguages.{format}",
      operationId: "listTagLanguages",
      inputSchema: formatOnlyInputSchema,
      handler: (input) => run(formatOnlyInputSchema, input, (p) => client.listTagLanguages({ format: p.format })),
    },
    {
      name: "list_tag_types",
      description: "List the available tag types (GET /resources/tags/tagTypes.{format}).",
      method: "GET",
      path: "/resources/tags/tagTypes.{format}",
      operationId: "listTagTypes",
      inputSchema: formatOnlyInputSchema,
      handler: (input) => run(formatOnlyInputSchema, input, (p) => client.listTagTypes({ format: p.format })),
    },
    {
      name: "get_tag",
      description: "Fetch a tag by numeric id (GET /resources/tags/{id}.{format}).",
      method: "GET",
      path: "/resources/tags/{id}.{format}",
      operationId: "getTag",
      inputSchema: tagByIdInputSchema,
      handler: (input) =>
        run(tagByIdInputSchema, input, (p) => client.getTag({ id: p.id, format: p.format })),
    },
    {
      name: "list_tag_media",
      description: "List media items carrying a tag (GET /resources/tags/{id}/media.{format}).",
      method: "GET",
      path: "/resources/tags/{id}/media.{format}",
      operationId: "listTagMedia",
      inputSchema: tagMediaInputSchema,
      handler: (input) =>
        run(tagMediaInputSchema, input, (p) =>
          client.listTagMedia({ id: p.id, format: p.format, sort: p.sort, max: p.max, offset: p.offset })
        ),
    },
    {
      name: "list_related_tags",
      description: "List tags related to a tag (GET /resources/tags/{id}/related.{format}).",
      method: "GET",
      path: "/resources/tags/{id}/related.{format}",
      operationId: "listRelatedTags",
      inputSchema: tagMediaInputSchema,
      handler: (input) =>
        run(tagMediaInputSchema, input, (p) =>
          client.listRelatedTags({ id: p.id, format: p.format, sort: p.sort, max: p.max, offset: p.offset })
        ),
    },
    {
      name: "syndicate_tag",
      description:
        "Render the media items of a tag in a syndication format (GET /resources/tags/{id}/syndicate.{format}).",
      method: "GET",
      path: "/resources/tags/{id}/syndicate.{format}",
      operationId: "syndicateTag",
      inputSchema: campaignSyndicateInputSchema,
      handler: (input) =>
        run(campaignSyndicateInputSchema, input, (p) =>
          client.syndicateTag({ id: p.id, format: p.format, displayMethod: p.displayMethod })
        ),
    },
    {
      name: "get_user_media_list",
      description: "Fetch a user generated media list by id (GET /resources/userMediaLists/{id}.json).",
      method: "GET",
      path: "/resources/userMediaLists/{id}.json",
      operationId: "getUserMediaList",
      inputSchema: userMediaListInputSchema,
      handler: (input) =>
        run(userMediaListInputSchema, input, (p) =>
          client.getUserMediaList({ id: p.id, displayMethod: p.displayMethod })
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

export type {
  Campaign,
  JsonObject,
  Language,
  MediaItem,
  MediaTypeHolder,
  Source,
  SyndicateMarshaller,
  Tag,
  TagLanguage,
  TagType,
};
