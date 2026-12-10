/**
 * Semantic MCP server for the Google Cloud Pub/Sub API (v1beta2).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PubSubClient,
  type AcknowledgeRequest,
  type JsonObject,
  type ModifyAckDeadlineRequest,
  type ModifyPushConfigRequest,
  type Policy,
  type PubsubMessage,
  type PullRequest,
  type PublishRequest,
  type PushConfig,
  type SetIamPolicyRequest,
  type TestIamPermissionsRequest,
  type Topic,
} from "./client";

const exprSchema = z.object({
  expression: z.string().optional().describe("Textual representation in CEL syntax."),
  title: z.string().optional().describe("Title for the expression."),
  description: z.string().optional().describe("Longer description of the expression."),
  location: z.string().optional().describe("Location for error reporting."),
});

const bindingSchema = z.object({
  role: z.string().optional().describe("Role assigned to the members, e.g. roles/viewer."),
  members: z.array(z.string()).optional().describe("Principals requesting access."),
  condition: exprSchema.optional(),
});

const policySchema = z.object({
  version: z.number().int().optional().describe("Format of the policy: 0, 1 or 3."),
  bindings: z.array(bindingSchema).optional(),
  etag: z.string().optional().describe("Optimistic concurrency token (base64 bytes)."),
});

const pushConfigSchema = z.object({
  pushEndpoint: z.string().optional().describe("URL to which messages should be pushed."),
  attributes: z.record(z.string()).optional(),
  oidcToken: z
    .object({
      serviceAccountEmail: z.string().optional(),
      audience: z.string().optional(),
    })
    .optional(),
});

const pubsubMessageSchema = z.object({
  data: z.string().optional().describe("Base64-encoded message payload."),
  attributes: z.record(z.string()).optional(),
  messageId: z.string().optional(),
  publishTime: z.string().optional(),
});

const pageSchema = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of items to return."),
  pageToken: z.string().optional().describe("Continuation token from a previous response."),
};

const transportOptionsSchema = {
  headers: z.record(z.string()).optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PubSubClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PubSubClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: PubSubClient) => Promise<unknown>;
}

let sharedClient: PubSubClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PubSubClient {
  if (sharedClient === null) {
    sharedClient = new PubSubClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: PubSubClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function topicBody(input: { labels?: Record<string, string> }): Topic {
  const topic: Topic = {};
  if (input.labels !== undefined) {
    topic.labels = input.labels;
  }
  return topic;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "createTopic",
    description:
      "Creates the topic with the given name. The name must have the form projects/{project}/topics/{topic}.",
    method: "PUT",
    path: "/v1beta2/{name}",
    inputSchema: z.object({
      name: z.string().min(1).describe("Topic resource name: projects/{project}/topics/{topic}."),
      labels: z.record(z.string()).optional(),
      ...transportOptionsSchema,
    }),
    handler: (input, client) =>
      client.createTopic(input.name, topicBody(input), { headers: input.headers }),
  }),
  defineTool({
    name: "listSubscriptions",
    description: "Lists matching subscriptions that belong to the given cloud project.",
    method: "GET",
    path: "/v1beta2/{project}/subscriptions",
    inputSchema: z.object({
      project: z.string().min(1).describe("Cloud project whose subscriptions are listed."),
      ...pageSchema,
      ...transportOptionsSchema,
    }),
    handler: (input, client) =>
      client.listSubscriptions(
        input.project,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        { headers: input.headers }
      ),
  }),
  defineTool({
    name: "listTopics",
    description: "Lists matching topics that belong to the given cloud project.",
    method: "GET",
    path: "/v1beta2/{project}/topics",
    inputSchema: z.object({
      project: z.string().min(1).describe("Cloud project whose topics are listed."),
      ...pageSchema,
      ...transportOptionsSchema,
    }),
    handler: (input, client) =>
      client.listTopics(
        input.project,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        { headers: input.headers }
      ),
  }),
  defineTool({
    name: "getIamPolicy",
    description:
      "Gets the access control policy for a resource. Returns an empty policy when the resource exists but has no policy.",
    method: "GET",
    path: "/v1beta2/{resource}:getIamPolicy",
    inputSchema: z.object({
      resource: z.string().min(1).describe("Resource whose policy is requested."),
      requestedPolicyVersion: z.number().int().min(0).optional(),
      ...transportOptionsSchema,
    }),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, input.requestedPolicyVersion, {
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "setIamPolicy",
    description:
      "Sets the access control policy on the specified resource, replacing any existing policy.",
    method: "POST",
    path: "/v1beta2/{resource}:setIamPolicy",
    inputSchema: z.object({
      resource: z.string().min(1).describe("Resource whose policy is set."),
      policy: policySchema.describe("Complete policy to apply to the resource."),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => {
      const body: SetIamPolicyRequest = { policy: input.policy as Policy };
      return client.setIamPolicy(input.resource, body, { headers: input.headers });
    },
  }),
  defineTool({
    name: "testIamPermissions",
    description:
      "Returns the permissions that a caller has on the specified resource, useful for permission-aware UIs.",
    method: "POST",
    path: "/v1beta2/{resource}:testIamPermissions",
    inputSchema: z.object({
      resource: z.string().min(1).describe("Resource whose permissions are checked."),
      permissions: z
        .array(z.string())
        .min(1)
        .describe("Permissions to check; wildcards not allowed."),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => {
      const body: TestIamPermissionsRequest = { permissions: input.permissions };
      return client.testIamPermissions(input.resource, body, { headers: input.headers });
    },
  }),
  defineTool({
    name: "deleteSubscription",
    description:
      "Deletes an existing subscription. Pending messages are dropped and later Pull calls return NOT_FOUND.",
    method: "DELETE",
    path: "/v1beta2/{subscription}",
    inputSchema: z.object({
      subscription: z.string().min(1).describe("Subscription resource name to delete."),
      ...transportOptionsSchema,
    }),
    handler: (input, client) =>
      client.deleteSubscription(input.subscription, { headers: input.headers }),
  }),
  defineTool({
    name: "getSubscription",
    description: "Gets the configuration details of a subscription.",
    method: "GET",
    path: "/v1beta2/{subscription}",
    inputSchema: z.object({
      subscription: z.string().min(1).describe("Subscription resource name to get."),
      ...transportOptionsSchema,
    }),
    handler: (input, client) =>
      client.getSubscription(input.subscription, { headers: input.headers }),
  }),
  defineTool({
    name: "acknowledge",
    description:
      "Acknowledges the messages associated with the ack IDs in the request so the server may drop them.",
    method: "POST",
    path: "/v1beta2/{subscription}:acknowledge",
    inputSchema: z.object({
      subscription: z.string().min(1).describe("Subscription whose messages are acknowledged."),
      ackIds: z.array(z.string()).min(1).describe("Acknowledgment IDs from a Pull response."),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => {
      const body: AcknowledgeRequest = { ackIds: input.ackIds };
      return client.acknowledge(input.subscription, body, { headers: input.headers });
    },
  }),
  defineTool({
    name: "modifyAckDeadline",
    description:
      "Modifies the ack deadline for specific messages, extending processing time or enabling redelivery.",
    method: "POST",
    path: "/v1beta2/{subscription}:modifyAckDeadline",
    inputSchema: z.object({
      subscription: z.string().min(1).describe("Subscription resource name."),
      ackIds: z.array(z.string()).optional(),
      ackId: z.string().optional(),
      ackDeadlineSeconds: z.number().int().min(0).optional(),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => {
      const body: ModifyAckDeadlineRequest = {
        ackIds: input.ackIds,
        ackId: input.ackId,
        ackDeadlineSeconds: input.ackDeadlineSeconds,
      };
      return client.modifyAckDeadline(input.subscription, body, { headers: input.headers });
    },
  }),
  defineTool({
    name: "modifyPushConfig",
    description:
      "Modifies the push configuration of a subscription, switching between push and pull delivery.",
    method: "POST",
    path: "/v1beta2/{subscription}:modifyPushConfig",
    inputSchema: z.object({
      subscription: z.string().min(1).describe("Subscription resource name."),
      pushConfig: pushConfigSchema.optional(),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => {
      const body: ModifyPushConfigRequest =
        input.pushConfig === undefined ? {} : { pushConfig: input.pushConfig as PushConfig };
      return client.modifyPushConfig(input.subscription, body, { headers: input.headers });
    },
  }),
  defineTool({
    name: "pull",
    description:
      "Pulls messages from the server, returning an empty list when no messages are available in the backlog.",
    method: "POST",
    path: "/v1beta2/{subscription}:pull",
    inputSchema: z.object({
      subscription: z.string().min(1).describe("Subscription from which messages are pulled."),
      maxMessages: z.number().int().min(1).max(1000).optional(),
      returnImmediately: z.boolean().optional(),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => {
      const body: PullRequest = {
        maxMessages: input.maxMessages,
        returnImmediately: input.returnImmediately,
      };
      return client.pull(input.subscription, body, { headers: input.headers });
    },
  }),
  defineTool({
    name: "deleteTopic",
    description:
      "Deletes the topic with the given name. Existing subscriptions keep pointing at a deleted topic marker.",
    method: "DELETE",
    path: "/v1beta2/{topic}",
    inputSchema: z.object({
      topic: z.string().min(1).describe("Topic resource name to delete."),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => client.deleteTopic(input.topic, { headers: input.headers }),
  }),
  defineTool({
    name: "getTopic",
    description: "Gets the configuration of a topic.",
    method: "GET",
    path: "/v1beta2/{topic}",
    inputSchema: z.object({
      topic: z.string().min(1).describe("Topic resource name to get."),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => client.getTopic(input.topic, { headers: input.headers }),
  }),
  defineTool({
    name: "listTopicSubscriptions",
    description: "Lists the names of the subscriptions attached to a topic.",
    method: "GET",
    path: "/v1beta2/{topic}/subscriptions",
    inputSchema: z.object({
      topic: z.string().min(1).describe("Topic whose subscriptions are listed."),
      ...pageSchema,
      ...transportOptionsSchema,
    }),
    handler: (input, client) =>
      client.listTopicSubscriptions(
        input.topic,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        { headers: input.headers }
      ),
  }),
  defineTool({
    name: "publish",
    description:
      "Adds one or more messages to the topic. Each message must carry non-empty data or at least one attribute.",
    method: "POST",
    path: "/v1beta2/{topic}:publish",
    inputSchema: z.object({
      topic: z.string().min(1).describe("Topic the messages are published to."),
      messages: z.array(pubsubMessageSchema).min(1),
      ...transportOptionsSchema,
    }),
    handler: (input, client) => {
      const body: PublishRequest = { messages: input.messages as PubsubMessage[] };
      return client.publish(input.topic, body, { headers: input.headers });
    },
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: PubSubClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
