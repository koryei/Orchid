import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GoogleQueryParams,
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

/** Semantic MCP server exposing every operation of the Pub/Sub Lite API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-pubsublite-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key identifying your project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string assigned to a user for quota."),
};

interface CommonQuery {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
}

function googleParams(input: CommonQuery): GoogleQueryParams {
  const out: GoogleQueryParams = {};
  if (input.xgafv !== undefined) out["$.xgafv"] = input.xgafv;
  if (input.accessToken !== undefined) out.access_token = input.accessToken;
  if (input.alt !== undefined) out.alt = input.alt;
  if (input.callback !== undefined) out.callback = input.callback;
  if (input.fields !== undefined) out.fields = input.fields;
  if (input.key !== undefined) out.key = input.key;
  if (input.oauthToken !== undefined) out.oauth_token = input.oauthToken;
  if (input.prettyPrint !== undefined) out.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) out.quotaUser = input.quotaUser;
  return out;
}

const cursorSchema = z
  .object({ offset: z.string().optional().describe("Message offset within the partition, as an int64 string.") })
  .describe("A cursor describing a message position within a topic partition.");

const timeTargetSchema = z
  .object({
    eventTime: z.string().optional().describe("RFC 3339 event time target."),
    publishTime: z.string().optional().describe("RFC 3339 publish time target."),
  })
  .describe("A target publish or event time.");

const capacitySchema = z.object({
  publishMibPerSec: z.number().int().optional().describe("Publish throughput in MiB/s, 4..16."),
  subscribeMibPerSec: z.number().int().optional().describe("Subscribe throughput in MiB/s, 4..32."),
});

const topicSchema = z
  .object({
    name: z.string().optional().describe("Resource name projects/{project}/locations/{location}/topics/{id}."),
    partitionConfig: z
      .object({
        capacity: capacitySchema.optional(),
        count: z.string().optional().describe("Number of partitions, as an int64 string."),
        scale: z.number().int().optional().describe("Deprecated throughput scale, 1..4."),
      })
      .optional(),
    reservationConfig: z.object({ throughputReservation: z.string().optional() }).optional(),
    retentionConfig: z
      .object({ perPartitionBytes: z.string().optional(), period: z.string().optional() })
      .optional(),
  })
  .describe("Metadata about a topic resource.");

const subscriptionSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the subscription."),
    topic: z.string().optional().describe("Resource name of the attached topic."),
    deliveryConfig: z
      .object({
        deliveryRequirement: z
          .enum(["DELIVERY_REQUIREMENT_UNSPECIFIED", "DELIVER_IMMEDIATELY", "DELIVER_AFTER_STORED"])
          .optional(),
      })
      .optional(),
    exportConfig: z
      .object({
        deadLetterTopic: z.string().optional(),
        desiredState: z.enum(["STATE_UNSPECIFIED", "ACTIVE", "PAUSED", "PERMISSION_DENIED", "NOT_FOUND"]).optional(),
        pubsubConfig: z.object({ topic: z.string().optional() }).optional(),
      })
      .optional(),
  })
  .describe("Metadata about a subscription resource.");

const reservationSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the reservation."),
    throughputCapacity: z.string().optional().describe("Reserved throughput capacity, as an int64 string."),
  })
  .describe("Metadata about a reservation resource.");

const seekSchema = z
  .object({
    namedTarget: z.enum(["NAMED_TARGET_UNSPECIFIED", "TAIL", "HEAD"]).optional(),
    timeTarget: timeTargetSchema.optional(),
  })
  .describe("Request for SeekSubscription.");

const commitCursorSchema = z
  .object({
    cursor: cursorSchema.optional(),
    partition: z.string().optional().describe("Partition index, as an int64 string."),
  })
  .describe("Request for CommitCursor.");

const cancelSchema = z.object({}).describe("The request message for Operations.CancelOperation.");

const computeHeadCursorSchema = z
  .object({ partition: z.string().optional().describe("Partition index, as an int64 string.") })
  .describe("Compute the current head cursor for a partition.");

const computeMessageStatsSchema = z
  .object({
    endCursor: cursorSchema.optional(),
    partition: z.string().optional(),
    startCursor: cursorSchema.optional(),
  })
  .describe("Compute statistics about a range of messages.");

const computeTimeCursorSchema = z
  .object({ partition: z.string().optional(), target: timeTargetSchema.optional() })
  .describe("Compute the cursor for a publish or event time.");

const paginationShape = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return."),
  pageToken: z.string().min(1).optional().describe("Page token from a previous call."),
};

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(
  definition: ToolDefinition<Schema>
): (client: OrchidClient) => McpTool<Schema> {
  return (client) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) => run(definition.inputSchema, input, (parsed) => definition.execute(client, parsed)),
  });
}

const TOOL_DEFINITIONS: readonly ((client: OrchidClient) => McpTool)[] = [
  defineTool({
    name: "delete_topic",
    description:
      "Deletes the specified Pub/Sub Lite topic (DELETE /v1/admin/{name}).",
    method: "DELETE",
    path: "/v1/admin/{name}",
    operationId: "pubsublite.admin.projects.locations.topics.delete",
    inputSchema: z.object({ name: z.string().min(1).describe("Topic resource name."), ...commonShape }).strict(),
    execute: (client, input) => client.deleteTopic(input.name, googleParams(input)),
  }),
  defineTool({
    name: "get_topic",
    description: "Returns the configuration of a Pub/Sub Lite topic (GET /v1/admin/{name}).",
    method: "GET",
    path: "/v1/admin/{name}",
    operationId: "pubsublite.admin.projects.locations.topics.get",
    inputSchema: z.object({ name: z.string().min(1).describe("Topic resource name."), ...commonShape }).strict(),
    execute: (client, input) => client.getTopic(input.name, googleParams(input)),
  }),
  defineTool({
    name: "update_topic",
    description:
      "Updates properties of a topic using an update mask (PATCH /v1/admin/{name}).",
    method: "PATCH",
    path: "/v1/admin/{name}",
    operationId: "pubsublite.admin.projects.locations.topics.patch",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Topic resource name."),
        updateMask: z.string().optional().describe("Mask of topic fields to change."),
        body: topicSchema,
        ...commonShape,
      })
      .strict(),
    execute: (client, input) => client.updateTopic(input.name, input.body, { updateMask: input.updateMask }, googleParams(input)),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations matching a filter (GET /v1/admin/{name}/operations).",
    method: "GET",
    path: "/v1/admin/{name}/operations",
    operationId: "pubsublite.admin.projects.locations.operations.list",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Parent resource name of the operation."),
        filter: z.string().optional().describe("Standard list filter."),
        ...paginationShape,
        ...commonShape,
      })
      .strict(),
    execute: (client, input) =>
      client.listOperations(
        input.name,
        { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken },
        googleParams(input)
      ),
  }),
  defineTool({
    name: "get_topic_partitions",
    description: "Returns partition information for a topic (GET /v1/admin/{name}/partitions).",
    method: "GET",
    path: "/v1/admin/{name}/partitions",
    operationId: "pubsublite.admin.projects.locations.topics.getPartitions",
    inputSchema: z.object({ name: z.string().min(1).describe("Topic resource name."), ...commonShape }).strict(),
    execute: (client, input) => client.getTopicPartitions(input.name, googleParams(input)),
  }),
  defineTool({
    name: "list_topic_subscriptions",
    description: "Lists subscriptions attached to a topic (GET /v1/admin/{name}/subscriptions).",
    method: "GET",
    path: "/v1/admin/{name}/subscriptions",
    operationId: "pubsublite.admin.projects.locations.topics.subscriptions.list",
    inputSchema: z
      .object({ name: z.string().min(1).describe("Topic resource name."), ...paginationShape, ...commonShape })
      .strict(),
    execute: (client, input) =>
      client.listTopicSubscriptions(
        input.name,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        googleParams(input)
      ),
  }),
  defineTool({
    name: "list_reservation_topics",
    description: "Lists topics attached to a reservation (GET /v1/admin/{name}/topics).",
    method: "GET",
    path: "/v1/admin/{name}/topics",
    operationId: "pubsublite.admin.projects.locations.reservations.topics.list",
    inputSchema: z
      .object({ name: z.string().min(1).describe("Reservation resource name."), ...paginationShape, ...commonShape })
      .strict(),
    execute: (client, input) =>
      client.listReservationTopics(
        input.name,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        googleParams(input)
      ),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation (POST /v1/admin/{name}:cancel).",
    method: "POST",
    path: "/v1/admin/{name}:cancel",
    operationId: "pubsublite.admin.projects.locations.operations.cancel",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Operation resource name."),
        body: cancelSchema.optional(),
        ...commonShape,
      })
      .strict(),
    execute: (client, input) => client.cancelOperation(input.name, input.body ?? {}, googleParams(input)),
  }),
  defineTool({
    name: "seek_subscription",
    description:
      "Seeks a subscription to a timestamp or named position in the backlog (POST /v1/admin/{name}:seek).",
    method: "POST",
    path: "/v1/admin/{name}:seek",
    operationId: "pubsublite.admin.projects.locations.subscriptions.seek",
    inputSchema: z
      .object({ name: z.string().min(1).describe("Subscription resource name."), body: seekSchema, ...commonShape })
      .strict(),
    execute: (client, input) => client.seekSubscription(input.name, input.body, googleParams(input)),
  }),
  defineTool({
    name: "list_reservations",
    description: "Returns the reservations for a project location (GET /v1/admin/{parent}/reservations).",
    method: "GET",
    path: "/v1/admin/{parent}/reservations",
    operationId: "pubsublite.admin.projects.locations.reservations.list",
    inputSchema: z
      .object({ parent: z.string().min(1).describe("Parent location resource name."), ...paginationShape, ...commonShape })
      .strict(),
    execute: (client, input) =>
      client.listReservations(
        input.parent,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        googleParams(input)
      ),
  }),
  defineTool({
    name: "create_reservation",
    description: "Creates a new reservation (POST /v1/admin/{parent}/reservations).",
    method: "POST",
    path: "/v1/admin/{parent}/reservations",
    operationId: "pubsublite.admin.projects.locations.reservations.create",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Parent location resource name."),
        reservationId: z.string().min(1).optional().describe("ID for the new reservation."),
        body: reservationSchema,
        ...commonShape,
      })
      .strict(),
    execute: (client, input) =>
      client.createReservation(input.parent, input.body, { reservationId: input.reservationId }, googleParams(input)),
  }),
  defineTool({
    name: "list_subscriptions",
    description: "Returns the subscriptions for a project location (GET /v1/admin/{parent}/subscriptions).",
    method: "GET",
    path: "/v1/admin/{parent}/subscriptions",
    operationId: "pubsublite.admin.projects.locations.subscriptions.list",
    inputSchema: z
      .object({ parent: z.string().min(1).describe("Parent location resource name."), ...paginationShape, ...commonShape })
      .strict(),
    execute: (client, input) =>
      client.listSubscriptions(
        input.parent,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        googleParams(input)
      ),
  }),
  defineTool({
    name: "create_subscription",
    description: "Creates a new subscription (POST /v1/admin/{parent}/subscriptions).",
    method: "POST",
    path: "/v1/admin/{parent}/subscriptions",
    operationId: "pubsublite.admin.projects.locations.subscriptions.create",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Parent location resource name."),
        skipBacklog: z.boolean().optional().describe("Only receive messages published after creation."),
        subscriptionId: z.string().min(1).optional().describe("ID for the new subscription."),
        body: subscriptionSchema,
        ...commonShape,
      })
      .strict(),
    execute: (client, input) =>
      client.createSubscription(
        input.parent,
        input.body,
        { skipBacklog: input.skipBacklog, subscriptionId: input.subscriptionId },
        googleParams(input)
      ),
  }),
  defineTool({
    name: "list_topics",
    description: "Returns the topics for a project location (GET /v1/admin/{parent}/topics).",
    method: "GET",
    path: "/v1/admin/{parent}/topics",
    operationId: "pubsublite.admin.projects.locations.topics.list",
    inputSchema: z
      .object({ parent: z.string().min(1).describe("Parent location resource name."), ...paginationShape, ...commonShape })
      .strict(),
    execute: (client, input) =>
      client.listTopics(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }, googleParams(input)),
  }),
  defineTool({
    name: "create_topic",
    description: "Creates a new topic (POST /v1/admin/{parent}/topics).",
    method: "POST",
    path: "/v1/admin/{parent}/topics",
    operationId: "pubsublite.admin.projects.locations.topics.create",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Parent location resource name."),
        topicId: z.string().min(1).optional().describe("ID for the new topic."),
        body: topicSchema,
        ...commonShape,
      })
      .strict(),
    execute: (client, input) =>
      client.createTopic(input.parent, input.body, { topicId: input.topicId }, googleParams(input)),
  }),
  defineTool({
    name: "list_partition_cursors",
    description: "Returns committed cursor information for a subscription (GET /v1/cursor/{parent}/cursors).",
    method: "GET",
    path: "/v1/cursor/{parent}/cursors",
    operationId: "pubsublite.cursor.projects.locations.subscriptions.cursors.list",
    inputSchema: z
      .object({ parent: z.string().min(1).describe("Subscription resource name."), ...paginationShape, ...commonShape })
      .strict(),
    execute: (client, input) =>
      client.listPartitionCursors(
        input.parent,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        googleParams(input)
      ),
  }),
  defineTool({
    name: "commit_cursor",
    description: "Updates the committed cursor of a subscription (POST /v1/cursor/{subscription}:commitCursor).",
    method: "POST",
    path: "/v1/cursor/{subscription}:commitCursor",
    operationId: "pubsublite.cursor.projects.locations.subscriptions.commitCursor",
    inputSchema: z
      .object({
        subscription: z.string().min(1).describe("Subscription resource name."),
        body: commitCursorSchema,
        ...commonShape,
      })
      .strict(),
    execute: (client, input) => client.commitCursor(input.subscription, input.body, googleParams(input)),
  }),
  defineTool({
    name: "compute_head_cursor",
    description: "Computes the head cursor for a topic partition (POST /v1/topicStats/{topic}:computeHeadCursor).",
    method: "POST",
    path: "/v1/topicStats/{topic}:computeHeadCursor",
    operationId: "pubsublite.topicStats.projects.locations.topics.computeHeadCursor",
    inputSchema: z
      .object({ topic: z.string().min(1).describe("Topic resource name."), body: computeHeadCursorSchema, ...commonShape })
      .strict(),
    execute: (client, input) => client.computeHeadCursor(input.topic, input.body, googleParams(input)),
  }),
  defineTool({
    name: "compute_message_stats",
    description:
      "Computes statistics about a range of messages (POST /v1/topicStats/{topic}:computeMessageStats).",
    method: "POST",
    path: "/v1/topicStats/{topic}:computeMessageStats",
    operationId: "pubsublite.topicStats.projects.locations.topics.computeMessageStats",
    inputSchema: z
      .object({
        topic: z.string().min(1).describe("Topic resource name."),
        body: computeMessageStatsSchema,
        ...commonShape,
      })
      .strict(),
    execute: (client, input) => client.computeMessageStats(input.topic, input.body, googleParams(input)),
  }),
  defineTool({
    name: "compute_time_cursor",
    description:
      "Computes the cursor for a publish or event time (POST /v1/topicStats/{topic}:computeTimeCursor).",
    method: "POST",
    path: "/v1/topicStats/{topic}:computeTimeCursor",
    operationId: "pubsublite.topicStats.projects.locations.topics.computeTimeCursor",
    inputSchema: z
      .object({ topic: z.string().min(1).describe("Topic resource name."), body: computeTimeCursorSchema, ...commonShape })
      .strict(),
    execute: (client, input) => client.computeTimeCursor(input.topic, input.body, googleParams(input)),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((factory) => factory(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
