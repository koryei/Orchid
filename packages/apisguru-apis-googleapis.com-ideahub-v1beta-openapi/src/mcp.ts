import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IdeaActivity,
  type ListAvailableLocalesResponse,
  type ListIdeasResponse,
  type TopicState,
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

/** Semantic MCP server exposing every operation of the Idea Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-ideahub-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

const standardShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key; overrides the client key."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier, at most 40 characters."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media."),
};

const topicStateSchema = z
  .object({
    dismissed: z.boolean().optional().describe("Whether the topic is dismissed."),
    name: z.string().optional().describe("Topic state resource name."),
    saved: z.boolean().optional().describe("Whether the topic is saved."),
  })
  .strict();

const ideaActivitySchema = z
  .object({
    ideas: z.array(z.string()).optional().describe("Idea IDs for this entry."),
    name: z.string().optional().describe("Idea activity name; ignored on create."),
    topics: z.array(z.string()).optional().describe("Topic IDs for this entry."),
    type: z
      .enum(["TYPE_UNSPECIFIED", "POST_DRAFTED", "POST_PUBLISHED", "POST_DELETED", "POST_UNPUBLISHED"])
      .optional()
      .describe("The type of activity performed."),
    uri: z.string().optional().describe("The URI the activity relates to."),
  })
  .strict();

const patchTopicStateSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Unique identifier for the topic state. Format: platforms/{platform}/properties/{property}/topicStates/{topic_state}"
      ),
    updateMask: z.string().optional().describe("The list of fields to be updated."),
    body: topicStateSchema.optional().describe("Topic state resource to write."),
    ...standardShape,
  })
  .strict();

const createIdeaActivitySchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. Parent resource. Format: platforms/{platform}/property/{property}"),
    body: ideaActivitySchema.optional().describe("Idea activity entry to create."),
    ...standardShape,
  })
  .strict();

const listIdeasSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. Creator to filter by. Format: publishers/{publisher}/properties/{property}"),
    filter: z
      .string()
      .max(500)
      .optional()
      .describe("Filter expression, e.g. saved(true) or dismissed(true). Combined with AND; max 500 chars."),
    orderBy: z.string().optional().describe("Order semantics for the returned ideas."),
    pageSize: z.number().int().positive().max(2000).optional().describe("Ideas per page; max 2000."),
    pageToken: z.string().optional().describe("Token to fetch the next page."),
    ...standardShape,
  })
  .strict();

const listAvailableLocalesSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. Web property to check. Format: platforms/{platform}/property/{property}"),
    pageSize: z.number().int().positive().max(100).optional().describe("Locales per page; max 100."),
    pageToken: z.string().optional().describe("Token from a previous ListAvailableLocales call."),
    ...standardShape,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "ideahub_topic_states_patch",
      description:
        "Update a topic state resource (saved or dismissed flags) for a web property from PATCH /v1beta/{name}.",
      method: "PATCH",
      path: "/v1beta/{name}",
      operationId: "ideahub.platforms.properties.topicStates.patch",
      inputSchema: patchTopicStateSchema,
      handler: (input) =>
        run(
          patchTopicStateSchema,
          input,
          async (parsed): Promise<TopicState> =>
            client.patchTopicState({
              name: parsed.name,
              updateMask: parsed.updateMask,
              body: parsed.body,
              key: parsed.key,
            })
        ),
    },
    {
      name: "ideahub_idea_activities_create",
      description: "Create an idea activity entry for a web property from POST /v1beta/{parent}/ideaActivities.",
      method: "POST",
      path: "/v1beta/{parent}/ideaActivities",
      operationId: "ideahub.platforms.properties.ideaActivities.create",
      inputSchema: createIdeaActivitySchema,
      handler: (input) =>
        run(
          createIdeaActivitySchema,
          input,
          async (parsed): Promise<IdeaActivity> =>
            client.createIdeaActivity({
              parent: parsed.parent,
              body: parsed.body,
              key: parsed.key,
            })
        ),
    },
    {
      name: "ideahub_ideas_list",
      description:
        "List ideas for a creator with filtering and sorting options from GET /v1beta/{parent}/ideas.",
      method: "GET",
      path: "/v1beta/{parent}/ideas",
      operationId: "ideahub.platforms.properties.ideas.list",
      inputSchema: listIdeasSchema,
      handler: (input) =>
        run(
          listIdeasSchema,
          input,
          async (parsed): Promise<ListIdeasResponse> =>
            client.listIdeas({
              parent: parsed.parent,
              filter: parsed.filter,
              orderBy: parsed.orderBy,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              key: parsed.key,
            })
        ),
    },
    {
      name: "ideahub_locales_list",
      description: "Return which locales ideas are available in for a given creator from GET /v1beta/{parent}/locales.",
      method: "GET",
      path: "/v1beta/{parent}/locales",
      operationId: "ideahub.platforms.properties.locales.list",
      inputSchema: listAvailableLocalesSchema,
      handler: (input) =>
        run(
          listAvailableLocalesSchema,
          input,
          async (parsed): Promise<ListAvailableLocalesResponse> =>
            client.listAvailableLocales({
              parent: parsed.parent,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              key: parsed.key,
            })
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

export type { ClientOptions };
