import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Configuration,
  type IndividualUpdate,
  type Interactions,
  type NewUpdate,
  type Profile,
  type ProfileSummary,
  type Schedules,
  type Shares,
  type Success,
  type Update,
  type UpdateList,
  type User,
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

/** Semantic MCP server exposing every operation of the Buffer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bufferapp.com-1-swagger";
const SERVER_VERSION = "0.0.1";

const mediaTypeExtension = z
  .enum([".json"])
  .optional()
  .describe("Response format suffix. Buffer only supports .json, which is also the default.");

const mediaSchema = z
  .object({
    link: z.string().optional().describe("URL of the attached link"),
    title: z.string().optional().describe("Title shown for the attachment"),
    description: z.string().optional().describe("Description shown for the attachment"),
    picture: z.string().optional().describe("Picture URL of the attachment"),
    thumbnail: z.string().optional().describe("Thumbnail URL of the attachment"),
  })
  .strict();

const updateBodySchema = z
  .object({
    text: z.string().optional().describe("Status text of the update"),
    profile_ids: z.array(z.string().min(1)).optional().describe("Profiles the update is queued for"),
    shorten: z.boolean().optional().describe("Shorten links with the profile shortener"),
    now: z.boolean().optional().describe("Share immediately instead of buffering"),
    top: z.boolean().optional().describe("Insert at the top of the queue"),
    scheduled_at: z.number().int().optional().describe("Unix timestamp for a custom schedule"),
    media: mediaSchema.optional().describe("Media attached to the update"),
  })
  .strict();

const scheduleBodySchema = z
  .object({
    days: z.array(z.string().min(1)).optional().describe("Days of the week, e.g. [mon, tue]"),
    times: z.array(z.string().min(1)).optional().describe("Posting times, e.g. [08:00, 17:30]"),
  })
  .strict();

const reorderBodySchema = z
  .object({
    ids: z.array(z.string().min(1)).optional().describe("Update ids in the wanted order"),
    offset: z.number().int().optional().describe("Position offset applied to the reorder"),
    utc: z.boolean().optional().describe("Interpret times as UTC"),
  })
  .strict();

const idField = z.string().min(1).describe("Profile or update id");

const extensionOnlySchema = z.object({ mediaTypeExtension }).strict();
const idSchema = z.object({ id: idField, mediaTypeExtension }).strict();
const pagingFields = {
  page: z.number().int().positive().optional().describe("Page of results, first page by default"),
  count: z.number().int().min(1).max(100).optional().describe("Number of results, between 1 and 100"),
  since: z.string().optional().describe("Only updates created after this date are returned"),
  utc: z.boolean().optional().describe("Return times relative to UTC instead of the user timezone"),
};
const idPagingSchema = idSchema.extend(pagingFields).strict();
const sharesSchema = z
  .object({
    mediaTypeExtension,
    url: z.string().min(1).describe("URL-encoded URL of the page whose share count is requested"),
  })
  .strict();
const schedulesUpdateSchema = idSchema.extend({ body: scheduleBodySchema.optional() }).strict();
const reorderSchema = idSchema.extend({ body: reorderBodySchema.optional() }).strict();
const createUpdateSchema = z.object({ mediaTypeExtension, body: updateBodySchema.optional() }).strict();
const editUpdateSchema = idSchema.extend({ body: updateBodySchema.optional() }).strict();
const interactionsSchema = idSchema
  .extend({
    event: z
      .string()
      .min(1)
      .describe("Interaction event to retrieve, e.g. retweet, like, comment, mention or reshare"),
    page: pagingFields.page,
    count: pagingFields.count,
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
      name: "get_configuration",
      description:
        "Read the Buffer configuration: supported services, their icons, character limits and schedule limits (GET /info/configuration).",
      method: "GET",
      path: "/info/configuration{mediaTypeExtension}",
      operationId: "getConfiguration",
      inputSchema: extensionOnlySchema,
      handler: (input) =>
        run(extensionOnlySchema, input, async (parsed): Promise<Configuration> =>
          client.getConfiguration({ mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "get_link_shares",
      description: "Count how many times a link has been shared through Buffer (GET /links/shares).",
      method: "GET",
      path: "/links/shares{mediaTypeExtension}",
      operationId: "getLinkShares",
      inputSchema: sharesSchema,
      handler: (input) =>
        run(sharesSchema, input, async (parsed): Promise<Shares> =>
          client.getLinkShares({ mediaTypeExtension: parsed.mediaTypeExtension, url: parsed.url })
        ),
    },
    {
      name: "update_profile_schedules",
      description: "Replace the posting schedule (days and times) of one social media profile (POST /profiles/{id}/schedules/update).",
      method: "POST",
      path: "/profiles/{id}/schedules/update{mediaTypeExtension}",
      operationId: "updateProfileSchedules",
      inputSchema: schedulesUpdateSchema,
      handler: (input) =>
        run(schedulesUpdateSchema, input, async (parsed): Promise<Success> =>
          client.updateProfileSchedules({
            id: parsed.id,
            mediaTypeExtension: parsed.mediaTypeExtension,
            body: parsed.body,
          })
        ),
    },
    {
      name: "get_profile_schedules",
      description: "Read the posting schedule of one social media profile (GET /profiles/{id}/schedules).",
      method: "GET",
      path: "/profiles/{id}/schedules{mediaTypeExtension}",
      operationId: "getProfileSchedules",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<Schedules> =>
          client.getProfileSchedules({ id: parsed.id, mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "get_pending_updates",
      description: "List the updates currently buffered for a profile, with paging (GET /profiles/{id}/updates/pending).",
      method: "GET",
      path: "/profiles/{id}/updates/pending{mediaTypeExtension}",
      operationId: "getPendingUpdates",
      inputSchema: idPagingSchema,
      handler: (input) =>
        run(idPagingSchema, input, async (parsed): Promise<UpdateList> =>
          client.getPendingUpdates({
            id: parsed.id,
            mediaTypeExtension: parsed.mediaTypeExtension,
            page: parsed.page,
            count: parsed.count,
            since: parsed.since,
            utc: parsed.utc,
          })
        ),
    },
    {
      name: "reorder_updates",
      description: "Edit the order in which buffered updates will be sent for a profile (POST /profiles/{id}/updates/reorder).",
      method: "POST",
      path: "/profiles/{id}/updates/reorder{mediaTypeExtension}",
      operationId: "reorderUpdates",
      inputSchema: reorderSchema,
      handler: (input) =>
        run(reorderSchema, input, async (parsed): Promise<UpdateList> =>
          client.reorderUpdates({
            id: parsed.id,
            mediaTypeExtension: parsed.mediaTypeExtension,
            body: parsed.body,
          })
        ),
    },
    {
      name: "get_sent_updates",
      description: "List the updates already sent from a profile, with paging (GET /profiles/{id}/updates/sent).",
      method: "GET",
      path: "/profiles/{id}/updates/sent{mediaTypeExtension}",
      operationId: "getSentUpdates",
      inputSchema: idPagingSchema,
      handler: (input) =>
        run(idPagingSchema, input, async (parsed): Promise<UpdateList> =>
          client.getSentUpdates({
            id: parsed.id,
            mediaTypeExtension: parsed.mediaTypeExtension,
            page: parsed.page,
            count: parsed.count,
            since: parsed.since,
            utc: parsed.utc,
          })
        ),
    },
    {
      name: "shuffle_updates",
      description: "Randomize the order of the buffered updates of a profile (POST /profiles/{id}/updates/shuffle).",
      method: "POST",
      path: "/profiles/{id}/updates/shuffle{mediaTypeExtension}",
      operationId: "shuffleUpdates",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<UpdateList> =>
          client.shuffleUpdates({ id: parsed.id, mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "get_profile",
      description: "Read the details of a single social media profile (GET /profiles/{id}).",
      method: "GET",
      path: "/profiles/{id}{mediaTypeExtension}",
      operationId: "getProfile",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<Profile> =>
          client.getProfile({ id: parsed.id, mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "get_profiles",
      description: "List the social media profiles connected to the account (GET /profiles).",
      method: "GET",
      path: "/profiles{mediaTypeExtension}",
      operationId: "getProfiles",
      inputSchema: extensionOnlySchema,
      handler: (input) =>
        run(extensionOnlySchema, input, async (parsed): Promise<ProfileSummary[]> =>
          client.getProfiles({ mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "create_update",
      description: "Create one or more status updates for the given profiles (POST /updates/create).",
      method: "POST",
      path: "/updates/create{mediaTypeExtension}",
      operationId: "createUpdate",
      inputSchema: createUpdateSchema,
      handler: (input) =>
        run(createUpdateSchema, input, async (parsed): Promise<NewUpdate> =>
          client.createUpdate({ mediaTypeExtension: parsed.mediaTypeExtension, body: parsed.body })
        ),
    },
    {
      name: "destroy_update",
      description: "Permanently delete an existing status update (POST /updates/{id}/destroy).",
      method: "POST",
      path: "/updates/{id}/destroy{mediaTypeExtension}",
      operationId: "destroyUpdate",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<Success> =>
          client.destroyUpdate({ id: parsed.id, mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "get_update_interactions",
      description: "List the interactions (favorites, retweets, likes, comments) with a sent update (GET /updates/{id}/interactions).",
      method: "GET",
      path: "/updates/{id}/interactions{mediaTypeExtension}",
      operationId: "getUpdateInteractions",
      inputSchema: interactionsSchema,
      handler: (input) =>
        run(interactionsSchema, input, async (parsed): Promise<Interactions> =>
          client.getUpdateInteractions({
            id: parsed.id,
            mediaTypeExtension: parsed.mediaTypeExtension,
            event: parsed.event,
            page: parsed.page,
            count: parsed.count,
          })
        ),
    },
    {
      name: "move_update_to_top",
      description: "Move a buffered update to the top of its queue and recalculate posting times (POST /updates/{id}/move_to_top).",
      method: "POST",
      path: "/updates/{id}/move_to_top{mediaTypeExtension}",
      operationId: "moveUpdateToTop",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<Update> =>
          client.moveUpdateToTop({ id: parsed.id, mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "share_update",
      description: "Immediately share a single pending update and recalculate the rest of the queue (POST /updates/{id}/share).",
      method: "POST",
      path: "/updates/{id}/share{mediaTypeExtension}",
      operationId: "shareUpdate",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<Success> =>
          client.shareUpdate({ id: parsed.id, mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "edit_update",
      description: "Edit an existing individual status update (POST /updates/{id}/update).",
      method: "POST",
      path: "/updates/{id}/update{mediaTypeExtension}",
      operationId: "editUpdate",
      inputSchema: editUpdateSchema,
      handler: (input) =>
        run(editUpdateSchema, input, async (parsed): Promise<IndividualUpdate> =>
          client.editUpdate({
            id: parsed.id,
            mediaTypeExtension: parsed.mediaTypeExtension,
            body: parsed.body,
          })
        ),
    },
    {
      name: "get_update",
      description: "Read a single social media update (GET /updates/{id}).",
      method: "GET",
      path: "/updates/{id}{mediaTypeExtension}",
      operationId: "getUpdate",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<Update> =>
          client.getUpdate({ id: parsed.id, mediaTypeExtension: parsed.mediaTypeExtension })
        ),
    },
    {
      name: "get_user",
      description: "Read the authenticated Buffer user (GET /user).",
      method: "GET",
      path: "/user{mediaTypeExtension}",
      operationId: "getUser",
      inputSchema: extensionOnlySchema,
      handler: (input) =>
        run(extensionOnlySchema, input, async (parsed): Promise<User> =>
          client.getUser({ mediaTypeExtension: parsed.mediaTypeExtension })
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
