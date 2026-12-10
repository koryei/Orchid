import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Article,
  type Edition,
  type EditionImage,
  type FacebookPost,
  type Home,
  type KeyValuePair,
  type Minister,
  type Ministry,
  type Newsletter,
  type Post,
  type ResourceLink,
  type Sector,
  type Service,
  type Slide,
  type Tag,
  type Theme,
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

/** Semantic MCP server exposing every operation of the BC Gov News API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gov.bc.ca-news-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The requested API version (default 1.0)");

const keySchema = (label: string): z.ZodString => z.string().min(1).max(200).describe(label);

const postKindSchema = z
  .string()
  .min(1)
  .optional()
  .describe("One of: releases, stories, factsheets, updates or default");

const countSchema = z.number().int().min(0).optional().describe("Number of posts to return");

const skipSchema = z.number().int().min(0).optional().describe("Number of posts to skip");

const indexKindSchema = z
  .string()
  .min(1)
  .describe("Index to read: home or one of the categories");

const indexKeySchema = z
  .string()
  .min(1)
  .describe("default or one key of the categories (ministries, sectors, services, tags, themes)");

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

const emptySchema = z.object({ apiVersion: apiVersionSchema }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const byUriSchema = z
    .object({ uri: z.string().optional().describe("Facebook post uri"), apiVersion: apiVersionSchema })
    .strict();
  const keyedSchema = z.object({ key: keySchema("Entity key"), apiVersion: apiVersionSchema }).strict();
  const guidSchema = z.object({ guid: keySchema("Image guid"), apiVersion: apiVersionSchema }).strict();
  const newsletterSchema = z
    .object({ newsletterKey: keySchema("Newsletter key"), apiVersion: apiVersionSchema })
    .strict();
  const editionSchema = z
    .object({
      newsletterKey: keySchema("Newsletter key"),
      editionKey: keySchema("Edition key"),
      apiVersion: apiVersionSchema,
    })
    .strict();
  const articleSchema = z
    .object({
      newsletterKey: keySchema("Newsletter key"),
      editionKey: keySchema("Edition key"),
      articleKey: keySchema("Article key"),
      apiVersion: apiVersionSchema,
    })
    .strict();
  const postsSchema = z
    .object({
      postKeys: z.array(z.string().min(1)).optional().describe("Keys of the posts to resolve"),
      apiVersion: apiVersionSchema,
    })
    .strict();
  const indexSchema = z
    .object({
      indexKind: indexKindSchema,
      indexKey: indexKeySchema,
      postKind: postKindSchema,
      count: countSchema,
      skip: skipSchema,
      apiVersion: apiVersionSchema,
    })
    .strict();
  const referenceSchema = z
    .object({ reference: keySchema("Post reference"), apiVersion: apiVersionSchema })
    .strict();
  const mediaTypeSchema = z
    .object({ mediaType: keySchema("Social media type"), apiVersion: apiVersionSchema })
    .strict();
  const slideSchema = z.object({ id: keySchema("Slide id"), apiVersion: apiVersionSchema }).strict();

  return [
    {
      name: "facebook_posts_get_by_uri",
      description: "Get a Facebook post based on a Uri (GET /api/FacebookPosts/ByUri).",
      method: "GET",
      path: "/api/FacebookPosts/ByUri",
      operationId: "FacebookPosts_GetByUri",
      inputSchema: byUriSchema,
      handler: (input) =>
        run(
          byUriSchema,
          input,
          async (parsed): Promise<FacebookPost> => client.facebookPostsGetByUri(parsed.uri, parsed.apiVersion)
        ),
    },
    {
      name: "home_get",
      description: "Returns the top level content for the home page (GET /api/Home).",
      method: "GET",
      path: "/api/Home",
      operationId: "Home_Get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Home> => client.homeGet(parsed.apiVersion)),
    },
    {
      name: "ministries_get_all",
      description: "Get all ministries (GET /api/Ministries).",
      method: "GET",
      path: "/api/Ministries",
      operationId: "Ministries_GetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Ministry[]> => client.ministriesGetAll(parsed.apiVersion)),
    },
    {
      name: "ministries_get_one",
      description: "Get the Ministry associated with the ministry key (GET /api/Ministries/{key}).",
      method: "GET",
      path: "/api/Ministries/{key}",
      operationId: "Ministries_GetOne",
      inputSchema: keyedSchema,
      handler: (input) =>
        run(
          keyedSchema,
          input,
          async (parsed): Promise<Ministry> => client.ministriesGetOne(parsed.key, parsed.apiVersion)
        ),
    },
    {
      name: "ministries_get_minister",
      description: "Get the Minister associated with the ministry key (GET /api/Ministries/{key}/Minister).",
      method: "GET",
      path: "/api/Ministries/{key}/Minister",
      operationId: "Ministries_GetMinister",
      inputSchema: keyedSchema,
      handler: (input) =>
        run(
          keyedSchema,
          input,
          async (parsed): Promise<Minister> => client.ministriesGetMinister(parsed.key, parsed.apiVersion)
        ),
    },
    {
      name: "newsletters_get_all",
      description: "Get all newsletters (GET /api/Newsletters).",
      method: "GET",
      path: "/api/Newsletters",
      operationId: "Newsletters_GetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (parsed): Promise<Newsletter[]> => client.newslettersGetAll(parsed.apiVersion)
        ),
    },
    {
      name: "newsletters_get_image",
      description:
        "Get the image object reference of a Newsletter Edition associated with the image guid (GET /api/Newsletters/Images/{guid}).",
      method: "GET",
      path: "/api/Newsletters/Images/{guid}",
      operationId: "Newsletters_GetImage",
      inputSchema: guidSchema,
      handler: (input) =>
        run(
          guidSchema,
          input,
          async (parsed): Promise<EditionImage> => client.newslettersGetImage(parsed.guid, parsed.apiVersion)
        ),
    },
    {
      name: "newsletters_get_one",
      description: "Get a specific newsletter (GET /api/Newsletters/{newsletterKey}).",
      method: "GET",
      path: "/api/Newsletters/{newsletterKey}",
      operationId: "Newsletters_GetOne",
      inputSchema: newsletterSchema,
      handler: (input) =>
        run(
          newsletterSchema,
          input,
          async (parsed): Promise<Newsletter> => client.newslettersGetOne(parsed.newsletterKey, parsed.apiVersion)
        ),
    },
    {
      name: "newsletters_get_edition",
      description:
        "Returns a specific edition of a newsletter (GET /api/Newsletters/{newsletterKey}/Editions/{editionKey}).",
      method: "GET",
      path: "/api/Newsletters/{newsletterKey}/Editions/{editionKey}",
      operationId: "Newsletters_GetEdition",
      inputSchema: editionSchema,
      handler: (input) =>
        run(
          editionSchema,
          input,
          async (parsed): Promise<Edition> =>
            client.newslettersGetEdition(parsed.newsletterKey, parsed.editionKey, parsed.apiVersion)
        ),
    },
    {
      name: "newsletters_get_article",
      description:
        "Get an article belonging to a Newsletter edition (GET /api/Newsletters/{newsletterKey}/Editions/{editionKey}/Articles/{articleKey}).",
      method: "GET",
      path: "/api/Newsletters/{newsletterKey}/Editions/{editionKey}/Articles/{articleKey}",
      operationId: "Newsletters_GetArticle",
      inputSchema: articleSchema,
      handler: (input) =>
        run(
          articleSchema,
          input,
          async (parsed): Promise<Article> =>
            client.newslettersGetArticle(
              parsed.newsletterKey,
              parsed.editionKey,
              parsed.articleKey,
              parsed.apiVersion
            )
        ),
    },
    {
      name: "posts_get",
      description: "Get the posts associated with the keys in the list passed in (GET /api/Posts).",
      method: "GET",
      path: "/api/Posts",
      operationId: "Posts_Get",
      inputSchema: postsSchema,
      handler: (input) =>
        run(
          postsSchema,
          input,
          async (parsed): Promise<Post[]> =>
            client.postsGet({ postKeys: parsed.postKeys, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "posts_get_all_keys",
      description:
        "Get all keys for the specified index (newsroom or category) (GET /api/Posts/Keys/{indexKind}/{indexKey}).",
      method: "GET",
      path: "/api/Posts/Keys/{indexKind}/{indexKey}",
      operationId: "Posts_GetAllKeys",
      inputSchema: indexSchema,
      handler: (input) =>
        run(
          indexSchema,
          input,
          async (parsed): Promise<KeyValuePair[]> =>
            client.postsGetAllKeys(parsed.indexKind, parsed.indexKey, {
              postKind: parsed.postKind,
              count: parsed.count,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "posts_get_key_from_reference",
      description: "Get the post key associated with the reference (GET /api/Posts/Keys/{reference}).",
      method: "GET",
      path: "/api/Posts/Keys/{reference}",
      operationId: "Posts_GetKeyFromReference",
      inputSchema: referenceSchema,
      handler: (input) =>
        run(
          referenceSchema,
          input,
          async (parsed): Promise<KeyValuePair> =>
            client.postsGetKeyFromReference(parsed.reference, parsed.apiVersion)
        ),
    },
    {
      name: "posts_get_latest",
      description:
        "Get the latest posts of postKind for the specified index (GET /api/Posts/Latest/{indexKind}/{indexKey}).",
      method: "GET",
      path: "/api/Posts/Latest/{indexKind}/{indexKey}",
      operationId: "Posts_GetLatest",
      inputSchema: indexSchema,
      handler: (input) =>
        run(
          indexSchema,
          input,
          async (parsed): Promise<Post[]> =>
            client.postsGetLatest(parsed.indexKind, parsed.indexKey, {
              postKind: parsed.postKind,
              count: parsed.count,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "posts_get_latest_media_uri",
      description:
        "Gets the latest Social Media post for the social media type passed in (GET /api/Posts/LatestMediaUri/{mediaType}).",
      method: "GET",
      path: "/api/Posts/LatestMediaUri/{mediaType}",
      operationId: "Posts_GetLatestMediaUri",
      inputSchema: mediaTypeSchema,
      handler: (input) =>
        run(
          mediaTypeSchema,
          input,
          async (parsed): Promise<string> => client.postsGetLatestMediaUri(parsed.mediaType, parsed.apiVersion)
        ),
    },
    {
      name: "posts_get_one",
      description: "Get the post associated with the key (GET /api/Posts/{key}).",
      method: "GET",
      path: "/api/Posts/{key}",
      operationId: "Posts_GetOne",
      inputSchema: keyedSchema,
      handler: (input) =>
        run(keyedSchema, input, async (parsed): Promise<Post> => client.postsGetOne(parsed.key, parsed.apiVersion)),
    },
    {
      name: "resource_links_get_all",
      description: "Get all resource links (GET /api/ResourceLinks).",
      method: "GET",
      path: "/api/ResourceLinks",
      operationId: "ResourceLinks_GetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (parsed): Promise<ResourceLink[]> => client.resourceLinksGetAll(parsed.apiVersion)
        ),
    },
    {
      name: "sectors_get_all",
      description: "Get all Sectors (GET /api/Sectors).",
      method: "GET",
      path: "/api/Sectors",
      operationId: "Sectors_GetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Sector[]> => client.sectorsGetAll(parsed.apiVersion)),
    },
    {
      name: "sectors_get_one",
      description: "Get the sector associated with the key (GET /api/Sectors/{key}).",
      method: "GET",
      path: "/api/Sectors/{key}",
      operationId: "Sectors_GetOne",
      inputSchema: keyedSchema,
      handler: (input) =>
        run(keyedSchema, input, async (parsed): Promise<Sector> => client.sectorsGetOne(parsed.key, parsed.apiVersion)),
    },
    {
      name: "services_get_all",
      description: "Get all Services (GET /api/Services).",
      method: "GET",
      path: "/api/Services",
      operationId: "Services_GetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Service[]> => client.servicesGetAll(parsed.apiVersion)),
    },
    {
      name: "services_get_one",
      description: "Get the service associated with the passed key (GET /api/Services/{key}).",
      method: "GET",
      path: "/api/Services/{key}",
      operationId: "Services_GetOne",
      inputSchema: keyedSchema,
      handler: (input) =>
        run(
          keyedSchema,
          input,
          async (parsed): Promise<Service> => client.servicesGetOne(parsed.key, parsed.apiVersion)
        ),
    },
    {
      name: "slides_get_all",
      description: "Get all Slides (GET /api/Slides).",
      method: "GET",
      path: "/api/Slides",
      operationId: "Slides_GetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Slide[]> => client.slidesGetAll(parsed.apiVersion)),
    },
    {
      name: "slides_get_one",
      description: "Get the slide associated to the id (GET /api/Slides/{id}).",
      method: "GET",
      path: "/api/Slides/{id}",
      operationId: "Slides_GetOne",
      inputSchema: slideSchema,
      handler: (input) =>
        run(slideSchema, input, async (parsed): Promise<Slide> => client.slidesGetOne(parsed.id, parsed.apiVersion)),
    },
    {
      name: "tags_get_all",
      description: "Get all Tags (GET /api/Tags).",
      method: "GET",
      path: "/api/Tags",
      operationId: "Tags_GetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Tag[]> => client.tagsGetAll(parsed.apiVersion)),
    },
    {
      name: "tags_get_one",
      description: "Get the Tag associated with the key (GET /api/Tags/{key}).",
      method: "GET",
      path: "/api/Tags/{key}",
      operationId: "Tags_GetOne",
      inputSchema: keyedSchema,
      handler: (input) =>
        run(keyedSchema, input, async (parsed): Promise<Tag> => client.tagsGetOne(parsed.key, parsed.apiVersion)),
    },
    {
      name: "themes_get_all",
      description: "Get all Themes (GET /api/Themes).",
      method: "GET",
      path: "/api/Themes",
      operationId: "Themes_GetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Theme[]> => client.themesGetAll(parsed.apiVersion)),
    },
    {
      name: "themes_get_one",
      description: "Get the Theme associated with the key (GET /api/Themes/{key}).",
      method: "GET",
      path: "/api/Themes/{key}",
      operationId: "Themes_GetOne",
      inputSchema: keyedSchema,
      handler: (input) =>
        run(keyedSchema, input, async (parsed): Promise<Theme> => client.themesGetOne(parsed.key, parsed.apiVersion)),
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
