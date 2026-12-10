/**
 * Semantic MCP (Model Context Protocol) server surface for the Idea Hub API v1alpha.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link IdeaHubClient}.
 */
import { z } from "zod";
import { IdeaHubClient } from "./client";

/** A single MCP tool exposing one Idea Hub operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: IdeaHubClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: IdeaHubClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: IdeaHubClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const globalQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector for the fields to include in a partial response"),
  key: z.string().optional().describe("API key identifying the calling project"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota identifier, at most 40 characters"),
  upload_protocol: z.string().optional().describe("Upload protocol for media requests"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests"),
};

const parent = z
  .string()
  .min(1)
  .max(512)
  .describe("Parent resource name, e.g. platforms/{platform}/properties/{property}");
const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Resource name, e.g. platforms/{platform}/properties/{property}/topicStates/{topic_state}");

const ideaFilter = z
  .string()
  .max(500)
  .optional()
  .describe("Filter expression, e.g. saved(true) or dismissed(true). At most 500 characters");

const pageSize = z.number().int().min(0).optional().describe("Maximum number of entries per page");
const pageToken = z.string().optional().describe("Token from a previous response used to fetch the next page");

const topicSchema = z
  .object({
    displayName: z.string().optional().describe("String displayed to the creator indicating the topic name"),
    mid: z.string().optional().describe("The mID of the topic"),
    name: z.string().optional().describe("Unique identifier for the topic. Format: topics/{topic}"),
  })
  .strict();

const ideaSchema = z
  .object({
    name: z.string().optional().describe("Unique identifier for the idea. Format: ideas/{ideaId}"),
    text: z.string().optional().describe("The idea's text"),
    topics: z.array(topicSchema).optional().describe("The topics that match the idea"),
  })
  .strict();

const ideaActivitySchema = z
  .object({
    ideas: z.array(z.string()).optional().describe("The Idea IDs for this entry. If empty, topics should be set"),
    name: z.string().optional().describe("Unique identifier for the idea activity; ignored on creation"),
    topics: z.array(z.string()).optional().describe("The Topic IDs for this entry. If empty, ideas should be set"),
    type: z
      .enum(["TYPE_UNSPECIFIED", "POST_DRAFTED", "POST_PUBLISHED", "POST_DELETED", "POST_UNPUBLISHED"])
      .optional()
      .describe("The type of activity performed"),
    uri: z.string().optional().describe("The uri the activity relates to"),
  })
  .strict();

const topicStateSchema = z
  .object({
    dismissed: z.boolean().optional().describe("Whether the topic is dismissed"),
    name: z.string().optional().describe("Unique identifier for the topic state"),
    saved: z.boolean().optional().describe("Whether the topic is saved"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "ideas_list",
    description: "Lists ideas for the authenticated creator with optional filtering and ordering.",
    method: "GET",
    path: "/v1alpha/ideas",
    inputSchema: z
      .object({
        filter: ideaFilter,
        orderBy: z.string().optional().describe("Ordering semantics for the returned ideas"),
        pageSize: pageSize.describe("Maximum ideas per page; values above 2000 are coerced to 2000"),
        pageToken: pageToken.describe("Used to fetch the next page"),
        parent: z
          .string()
          .optional()
          .describe("Creator to filter by. Format: publishers/{publisher}/properties/{property}"),
        ...globalQuery,
      })
      .strict(),
    handler: (input, client) => client.listIdeas(input),
  }),
  defineTool({
    name: "platforms_properties_topicStates_patch",
    description: "Updates a topic state resource (saved/dismissed flags) for a web property.",
    method: "PATCH",
    path: "/v1alpha/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        updateMask: z.string().optional().describe("The list of fields to be updated"),
        body: topicStateSchema.describe("The topic state to apply"),
        ...globalQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { name, updateMask, body, ...query } = input;
      return client.patchTopicState(name, body, updateMask, query);
    },
  }),
  defineTool({
    name: "platforms_properties_ideaActivities_create",
    description: "Creates an idea activity entry recording a published, drafted or deleted post.",
    method: "POST",
    path: "/v1alpha/{parent}/ideaActivities",
    inputSchema: z
      .object({
        parent: parent.describe(
          "Parent where the activity is created. Format: platforms/{platform}/property/{property}"
        ),
        body: ideaActivitySchema.describe("The idea activity to create"),
        ...globalQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent: parentName, body, ...query } = input;
      return client.createIdeaActivity(parentName, body, query);
    },
  }),
  defineTool({
    name: "platforms_properties_ideas_list",
    description: "Lists ideas scoped to a specific creator web property.",
    method: "GET",
    path: "/v1alpha/{parent}/ideas",
    inputSchema: z
      .object({
        parent: parent.describe("Creator to filter by. Format: publishers/{publisher}/properties/{property}"),
        filter: ideaFilter,
        orderBy: z.string().optional().describe("Ordering semantics for the returned ideas"),
        pageSize: pageSize.describe("Maximum ideas per page; values above 2000 are coerced to 2000"),
        pageToken: pageToken.describe("Used to fetch the next page"),
        ...globalQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent: parentName, ...query } = input;
      return client.listIdeasForParent(parentName, query);
    },
  }),
  defineTool({
    name: "platforms_properties_locales_list",
    description: "Returns which locales ideas are available in for a given creator web property.",
    method: "GET",
    path: "/v1alpha/{parent}/locales",
    inputSchema: z
      .object({
        parent: parent.describe(
          "Web property to check availability for. Format: platforms/{platform}/property/{property}"
        ),
        pageSize: pageSize.describe("Maximum locales to return; values above 100 are coerced to 100"),
        pageToken: pageToken.describe("Token from a previous ListAvailableLocales call"),
        ...globalQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent: parentName, ...query } = input;
      return client.listAvailableLocales(parentName, query);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: IdeaHubClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
