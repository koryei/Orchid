/**
 * Semantic MCP server for the Mercure hub protocol.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { MercureClient, type ClientOptions, type Subscriptions } from "./client.js";
import { collectEvents } from "./tail-tmp.js";
import type { ServerSentEvent } from "./sse.js";

const topicSchema = z
  .string()
  .min(1)
  .describe("Topic IRI to receive updates from, or to filter subscriptions by; may be a URI template (RFC 6570).");

const lastEventIdSchema = z
  .string()
  .min(1)
  .describe("Identifier of the last received event, so the hub can replay missed updates.");

const pathSegmentSchema = z
  .string()
  .min(1)
  .refine((value) => value !== "." && value !== "..", { message: "Invalid path segment" })
  .describe("URI-encoded path segment of the Subscription API resource.");

/** Input of the subscription tool (GET /.well-known/mercure). */
export const subscribeInput = z
  .object({
    topic: z.array(topicSchema).min(1).describe("One or more topics; the first is the canonical topic URL."),
    lastEventId: lastEventIdSchema.optional(),
  })
  .strict();

/** Input of the publication tool (POST /.well-known/mercure). */
export const publishInput = z
  .object({
    topic: z.array(topicSchema).min(1).describe("Topic IRIs of the update; the first is the canonical URL."),
    data: z.string().describe("Content of the new version of the topic."),
    id: z.string().optional().describe("Revision identifier, used as the SSE `id` property."),
    private: z.boolean().optional().describe("Mark the update as private instead of public."),
    retry: z.number().int().nonnegative().optional().describe("SSE `retry` property (reconnection time in ms)."),
    type: z.string().optional().describe("SSE `event` property (a specific event type)."),
  })
  .strict();

/** Input of the subscriptions listing tool (GET /.well-known/mercure/subscriptions). */
export const listSubscriptionsInput = z.object({}).strict();

/** Input of the per-topic subscriptions tool (GET /.well-known/mercure/subscriptions/{topic}). */
export const topicSubscriptionsInput = z.object({ topic: pathSegmentSchema }).strict();

/** Input of the single subscription tool (GET /.well-known/mercure/subscriptions/{topic}/{subscriber}). */
export const subscriptionInput = z
  .object({ topic: pathSegmentSchema, subscriber: pathSegmentSchema })
  .strict();

export type SubscribeInput = z.infer<typeof subscribeInput>;
export type PublishInput = z.infer<typeof publishInput>;
export type TopicSubscriptionsInput = z.infer<typeof topicSubscriptionsInput>;
export type SubscriptionInput = z.infer<typeof subscriptionInput>;

/** Result of a subscription: the raw stream and every parsed event. */
export interface SubscribeResult {
  stream: string;
  events: ServerSentEvent[];
}

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: MercureClient): readonly McpTool[] {
  return [
    {
      name: "mercure_subscribe",
      description:
        "Subscribe to one or more Mercure topics and collect the server-sent events of the stream, optionally resuming after a known event id.",
      method: "GET",
      path: "/.well-known/mercure",
      operationId: "subscribe",
      inputSchema: subscribeInput,
      handler: async (input: unknown): Promise<SubscribeResult> => {
        const parsed = subscribeInput.parse(input);
        const stream = await client.subscribe({
          topic: parsed.topic,
          lastEventId: parsed.lastEventId,
        });
        return { stream, events: collectEvents(stream) };
      },
    },
    {
      name: "mercure_publish",
      description:
        "Publish an update to one or more Mercure topics, optionally private, typed or with an explicit revision id; returns the id of the update.",
      method: "POST",
      path: "/.well-known/mercure",
      operationId: "publish",
      inputSchema: publishInput,
      handler: async (input: unknown): Promise<string> => {
        const parsed = publishInput.parse(input);
        return client.publish({
          topic: parsed.topic,
          data: parsed.data,
          id: parsed.id,
          private: parsed.private,
          retry: parsed.retry,
          type: parsed.type,
        });
      },
    },
    {
      name: "mercure_list_subscriptions",
      description: "List every active subscription known to the hub, with topic, subscriber and last event id.",
      method: "GET",
      path: "/.well-known/mercure/subscriptions",
      operationId: "getSubscriptions",
      inputSchema: listSubscriptionsInput,
      handler: async (input: unknown): Promise<Subscriptions> => {
        listSubscriptionsInput.parse(input);
        return client.getSubscriptions();
      },
    },
    {
      name: "mercure_topic_subscriptions",
      description: "List the active subscriptions of one topic, identified by its IRI or URI template.",
      method: "GET",
      path: "/.well-known/mercure/subscriptions/{topic}",
      operationId: "getSubscriptionsByTopic",
      inputSchema: topicSubscriptionsInput,
      handler: async (input: unknown): Promise<Subscriptions> => {
        const parsed = topicSubscriptionsInput.parse(input);
        return client.getSubscriptionsByTopic(parsed.topic);
      },
    },
    {
      name: "mercure_subscription",
      description: "Fetch the active subscription of one subscriber on one topic.",
      method: "GET",
      path: "/.well-known/mercure/subscriptions/{topic}/{subscriber}",
      operationId: "getSubscription",
      inputSchema: subscriptionInput,
      handler: async (input: unknown): Promise<Subscriptions> => {
        const parsed = subscriptionInput.parse(input);
        return client.getSubscription(parsed.topic, parsed.subscriber);
      },
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new MercureClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new MercureClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
