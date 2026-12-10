import { z } from "zod";
import {
  ApiError,
  PubsubClient,
  type AcknowledgeRequest,
  type ClientOptions,
  type ModifyAckDeadlineRequest,
  type ModifyPushConfigRequest,
  type PublishBatchRequest,
  type PublishRequest,
  type PullBatchRequest,
  type PullRequest,
  type Subscription,
  type Topic,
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

/** Semantic MCP server exposing every operation of the Pub/Sub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-pubsub-v1beta1a-openapi";
const SERVER_VERSION = "0.0.1";

const pushConfigSchema = z
  .object({
    pushEndpoint: z.string().min(1).optional().describe("URL locating the endpoint to which messages are pushed"),
  })
  .strict();

const labelSchema = z
  .object({
    key: z.string().optional().describe("Globally unique label key, e.g. spanner.google.com/universe"),
    numValue: z.string().optional().describe("An integer value encoded as a string"),
    strValue: z.string().optional().describe("A string value"),
  })
  .strict();

const pubsubMessageSchema = z
  .object({
    data: z.string().optional().describe("Base64-encoded message payload"),
    label: z.array(labelSchema).optional().describe("Optional list of unique labels for this message"),
    messageId: z.string().optional().describe("Server-assigned message ID (read-only on delivery)"),
    publishTime: z.string().optional().describe("Publish time in milliseconds since the UNIX epoch"),
  })
  .strict();

const subscriptionSchema = z
  .object({
    ackDeadlineSeconds: z.number().int().min(0).optional().describe("Maximum ack deadline in seconds"),
    name: z.string().optional().describe("Name of the subscription"),
    pushConfig: pushConfigSchema.optional().describe("Push delivery configuration"),
    topic: z.string().optional().describe("Topic from which this subscription receives messages"),
  })
  .strict();

const topicSchema = z
  .object({
    name: z.string().min(1).describe("Name of the topic"),
  })
  .strict();

const acknowledgeRequestSchema = z
  .object({
    ackId: z.array(z.string().min(1)).optional().describe("Acknowledgment IDs returned by a Pull response"),
    subscription: z.string().min(1).optional().describe("Subscription whose message is being acknowledged"),
  })
  .strict();

const modifyAckDeadlineRequestSchema = z
  .object({
    ackDeadlineSeconds: z.number().int().min(0).optional().describe("New ack deadline in seconds"),
    ackId: z.string().optional().describe("Deprecated single acknowledgment ID"),
    ackIds: z.array(z.string().min(1)).optional().describe("List of acknowledgment IDs"),
    subscription: z.string().min(1).optional().describe("Subscription from which messages are pulled"),
  })
  .strict();

const modifyPushConfigRequestSchema = z
  .object({
    pushConfig: pushConfigSchema.optional().describe("Empty config pauses pushing messages"),
    subscription: z.string().min(1).optional().describe("Name of the subscription"),
  })
  .strict();

const pullRequestSchema = z
  .object({
    returnImmediately: z.boolean().optional().describe("Return immediately instead of waiting for a message"),
    subscription: z.string().min(1).optional().describe("Subscription from which a message is pulled"),
  })
  .strict();

const pullBatchRequestSchema = z
  .object({
    maxEvents: z.number().int().min(0).optional().describe("Maximum number of events returned"),
    returnImmediately: z.boolean().optional().describe("Return immediately instead of waiting"),
    subscription: z.string().min(1).optional().describe("Subscription from which messages are pulled"),
  })
  .strict();

const publishRequestSchema = z
  .object({
    message: pubsubMessageSchema.optional().describe("The message to publish"),
    topic: z.string().min(1).optional().describe("Topic the message is published on"),
  })
  .strict();

const publishBatchRequestSchema = z
  .object({
    messages: z.array(pubsubMessageSchema).optional().describe("The messages to publish"),
    topic: z.string().min(1).optional().describe("Topic the messages are published on"),
  })
  .strict();

const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
  accessToken: z.string().optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key identifying the project"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier for server-side applications"),
  uploadProtocol: z.string().optional().describe("Upload protocol, e.g. raw or multipart"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media uploads"),
};

const listShape = {
  ...commonShape,
  maxResults: z.number().int().min(0).optional().describe("Maximum number of entries to return"),
  pageToken: z.string().optional().describe("Continuation token from the previous list response"),
  query: z.string().optional().describe("A valid label query expression"),
};

const subscriptionPathShape = {
  ...commonShape,
  subscription: z.string().min(1).describe("Subscription resource name"),
};

const topicPathShape = {
  ...commonShape,
  topic: z.string().min(1).describe("Topic resource name"),
};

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

function defineTool<Schema extends z.ZodTypeAny>(definition: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  const { name, description, method, path, operationId, inputSchema, execute } = definition;
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

const subscriptionsListSchema = z.object(listShape).strict();
const subscriptionsCreateSchema = z.object({ ...commonShape, body: subscriptionSchema }).strict();
const subscriptionsAcknowledgeSchema = z.object({ ...commonShape, body: acknowledgeRequestSchema }).strict();
const subscriptionsModifyAckDeadlineSchema = z
  .object({ ...commonShape, body: modifyAckDeadlineRequestSchema })
  .strict();
const subscriptionsModifyPushConfigSchema = z
  .object({ ...commonShape, body: modifyPushConfigRequestSchema })
  .strict();
const subscriptionsPullSchema = z.object({ ...commonShape, body: pullRequestSchema }).strict();
const subscriptionsPullBatchSchema = z.object({ ...commonShape, body: pullBatchRequestSchema }).strict();
const subscriptionsDeleteSchema = z.object(subscriptionPathShape).strict();
const subscriptionsGetSchema = z.object(subscriptionPathShape).strict();
const topicsListSchema = z.object(listShape).strict();
const topicsCreateSchema = z.object({ ...commonShape, body: topicSchema }).strict();
const topicsPublishSchema = z.object({ ...commonShape, body: publishRequestSchema }).strict();
const topicsPublishBatchSchema = z.object({ ...commonShape, body: publishBatchRequestSchema }).strict();
const topicsDeleteSchema = z.object(topicPathShape).strict();
const topicsGetSchema = z.object(topicPathShape).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PubsubClient): readonly McpTool[] {
  return [
    defineTool({
      name: "pubsub_subscriptions_list",
      description: "Lists matching Pub/Sub subscriptions (GET /v1beta1a/subscriptions).",
      method: "GET",
      path: "/v1beta1a/subscriptions",
      operationId: "pubsub.subscriptions.list",
      inputSchema: subscriptionsListSchema,
      execute: (parsed) => client.subscriptionsList(parsed),
    }),
    defineTool({
      name: "pubsub_subscriptions_create",
      description:
        "Creates a subscription on a given topic for a given subscriber, returning ALREADY_EXISTS if it exists (POST /v1beta1a/subscriptions).",
      method: "POST",
      path: "/v1beta1a/subscriptions",
      operationId: "pubsub.subscriptions.create",
      inputSchema: subscriptionsCreateSchema,
      execute: (parsed) => client.subscriptionsCreate(parsed.body as Subscription, parsed),
    }),
    defineTool({
      name: "pubsub_subscriptions_acknowledge",
      description:
        "Acknowledges a received message so the Pub/Sub system can remove it from the subscription (POST /v1beta1a/subscriptions/acknowledge).",
      method: "POST",
      path: "/v1beta1a/subscriptions/acknowledge",
      operationId: "pubsub.subscriptions.acknowledge",
      inputSchema: subscriptionsAcknowledgeSchema,
      execute: (parsed) => client.subscriptionsAcknowledge(parsed.body as AcknowledgeRequest, parsed),
    }),
    defineTool({
      name: "pubsub_subscriptions_modifyAckDeadline",
      description:
        "Modifies the ack deadline for a message received from a pull request (POST /v1beta1a/subscriptions/modifyAckDeadline).",
      method: "POST",
      path: "/v1beta1a/subscriptions/modifyAckDeadline",
      operationId: "pubsub.subscriptions.modifyAckDeadline",
      inputSchema: subscriptionsModifyAckDeadlineSchema,
      execute: (parsed) => client.subscriptionsModifyAckDeadline(parsed.body as ModifyAckDeadlineRequest, parsed),
    }),
    defineTool({
      name: "pubsub_subscriptions_modifyPushConfig",
      description:
        "Modifies the push configuration of a subscription, clearing it suspends push delivery (POST /v1beta1a/subscriptions/modifyPushConfig).",
      method: "POST",
      path: "/v1beta1a/subscriptions/modifyPushConfig",
      operationId: "pubsub.subscriptions.modifyPushConfig",
      inputSchema: subscriptionsModifyPushConfigSchema,
      execute: (parsed) => client.subscriptionsModifyPushConfig(parsed.body as ModifyPushConfigRequest, parsed),
    }),
    defineTool({
      name: "pubsub_subscriptions_pull",
      description: "Pulls a single message from the server (POST /v1beta1a/subscriptions/pull).",
      method: "POST",
      path: "/v1beta1a/subscriptions/pull",
      operationId: "pubsub.subscriptions.pull",
      inputSchema: subscriptionsPullSchema,
      execute: (parsed) => client.subscriptionsPull(parsed.body as PullRequest, parsed),
    }),
    defineTool({
      name: "pubsub_subscriptions_pullBatch",
      description: "Pulls messages from the server, returning an empty list when none are available (POST /v1beta1a/subscriptions/pullBatch).",
      method: "POST",
      path: "/v1beta1a/subscriptions/pullBatch",
      operationId: "pubsub.subscriptions.pullBatch",
      inputSchema: subscriptionsPullBatchSchema,
      execute: (parsed) => client.subscriptionsPullBatch(parsed.body as PullBatchRequest, parsed),
    }),
    defineTool({
      name: "pubsub_subscriptions_delete",
      description: "Deletes an existing subscription and drops all pending messages (DELETE /v1beta1a/subscriptions/{subscription}).",
      method: "DELETE",
      path: "/v1beta1a/subscriptions/{subscription}",
      operationId: "pubsub.subscriptions.delete",
      inputSchema: subscriptionsDeleteSchema,
      execute: (parsed) => client.subscriptionsDelete(parsed.subscription, parsed),
    }),
    defineTool({
      name: "pubsub_subscriptions_get",
      description: "Gets the configuration details of a subscription (GET /v1beta1a/subscriptions/{subscription}).",
      method: "GET",
      path: "/v1beta1a/subscriptions/{subscription}",
      operationId: "pubsub.subscriptions.get",
      inputSchema: subscriptionsGetSchema,
      execute: (parsed) => client.subscriptionsGet(parsed.subscription, parsed),
    }),
    defineTool({
      name: "pubsub_topics_list",
      description: "Lists matching Pub/Sub topics (GET /v1beta1a/topics).",
      method: "GET",
      path: "/v1beta1a/topics",
      operationId: "pubsub.topics.list",
      inputSchema: topicsListSchema,
      execute: (parsed) => client.topicsList(parsed),
    }),
    defineTool({
      name: "pubsub_topics_create",
      description: "Creates the given topic with the given name (POST /v1beta1a/topics).",
      method: "POST",
      path: "/v1beta1a/topics",
      operationId: "pubsub.topics.create",
      inputSchema: topicsCreateSchema,
      execute: (parsed) => client.topicsCreate(parsed.body as Topic, parsed),
    }),
    defineTool({
      name: "pubsub_topics_publish",
      description: "Adds a message to the topic, returning NOT_FOUND if the topic does not exist (POST /v1beta1a/topics/publish).",
      method: "POST",
      path: "/v1beta1a/topics/publish",
      operationId: "pubsub.topics.publish",
      inputSchema: topicsPublishSchema,
      execute: (parsed) => client.topicsPublish(parsed.body as PublishRequest, parsed),
    }),
    defineTool({
      name: "pubsub_topics_publishBatch",
      description: "Adds one or more messages to the topic (POST /v1beta1a/topics/publishBatch).",
      method: "POST",
      path: "/v1beta1a/topics/publishBatch",
      operationId: "pubsub.topics.publishBatch",
      inputSchema: topicsPublishBatchSchema,
      execute: (parsed) => client.topicsPublishBatch(parsed.body as PublishBatchRequest, parsed),
    }),
    defineTool({
      name: "pubsub_topics_delete",
      description: "Deletes the topic with the given name (DELETE /v1beta1a/topics/{topic}).",
      method: "DELETE",
      path: "/v1beta1a/topics/{topic}",
      operationId: "pubsub.topics.delete",
      inputSchema: topicsDeleteSchema,
      execute: (parsed) => client.topicsDelete(parsed.topic, parsed),
    }),
    defineTool({
      name: "pubsub_topics_get",
      description: "Gets the configuration of a topic, useful to check existence (GET /v1beta1a/topics/{topic}).",
      method: "GET",
      path: "/v1beta1a/topics/{topic}",
      operationId: "pubsub.topics.get",
      inputSchema: topicsGetSchema,
      execute: (parsed) => client.topicsGet(parsed.topic, parsed),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PubsubClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PubsubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PubsubClient());

export type { ClientOptions };
