/**
 * Semantic MCP (Model Context Protocol) server surface for the Ably Control API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link ControlClient}.
 */
import { z } from "zod";
import { ControlClient } from "./client";

/** A single MCP tool exposing one control-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ControlClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ControlClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ControlClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const accountId = z.string().min(1).max(128).describe("Ably account identifier");
const appId = z.string().min(1).max(128).describe("Ably application identifier");
const keyId = z.string().min(1).max(128).describe("Ably API key identifier");
const namespaceId = z.string().min(1).max(128).describe("Ably namespace identifier");
const queueId = z.string().min(1).max(128).describe("Ably queue identifier");
const ruleId = z.string().min(1).max(128).describe("Ably Reactor rule identifier");

const appStatus = z.enum(["enabled", "disabled"]).describe("Application or rule status");

const capabilityName = z
  .enum([
    "publish",
    "subscribe",
    "history",
    "presence",
    "channel-metadata",
    "push-admin",
    "push-subscribe",
    "statistics",
  ])
  .describe("A single Ably capability");

const appFields = {
  name: z.string().min(1).max(256).describe("Friendly application name"),
  status: appStatus.optional(),
  tlsOnly: z.boolean().nullable().optional().describe("Enforce TLS for all connections"),
  apnsCertificate: z.string().nullable().optional().describe("Apple Push Notification service certificate"),
  apnsPrivateKey: z.string().nullable().optional().describe("Apple Push Notification service private key"),
  apnsUseSandboxEndpoint: z.boolean().nullable().optional().describe("Use the APNs sandbox endpoint"),
  fcmKey: z.string().nullable().optional().describe("Firebase Cloud Messaging key"),
};

const appPostSchema = z.object({ ...appFields }).strict();

const appPatchSchema = z
  .object({
    name: appFields.name.optional(),
    status: appFields.status,
    tlsOnly: appFields.tlsOnly,
    apnsCertificate: appFields.apnsCertificate,
    apnsPrivateKey: appFields.apnsPrivateKey,
    apnsUseSandboxEndpoint: appFields.apnsUseSandboxEndpoint,
    fcmKey: appFields.fcmKey,
  })
  .strict();

const appPkcs12Schema = z
  .object({
    p12File: z.string().min(1).describe("Base64 encoded contents of the .p12 file"),
    p12Pass: z.string().describe("Password for the .p12 file"),
  })
  .strict();

const keyFields = {
  name: z.string().min(1).max(256).describe("Friendly API key name"),
  channels: z.string().min(1).describe("Channels and queues this key may be used with"),
  capabilities: z.array(capabilityName).min(1).describe("Capabilities granted to this key"),
};

const keyPostSchema = z.object({ ...keyFields }).strict();

const keyPatchSchema = z
  .object({
    name: keyFields.name.optional(),
    channels: keyFields.channels.optional(),
    capabilities: keyFields.capabilities.optional(),
  })
  .strict();

const namespaceFlags = {
  persisted: z.boolean().optional().describe("Store all channel messages for 24 hours"),
  persistLast: z.boolean().optional().describe("Store the last message on a channel for 365 days"),
  pushEnabled: z.boolean().optional().describe("Allow push payloads in the extras field"),
  authenticated: z.boolean().optional().describe("Require identified clients on this namespace"),
  tlsOnly: z.boolean().optional().describe("Only allow TLS connections on this namespace"),
};

const namespacePostSchema = z
  .object({
    id: z.string().min(1).max(256).describe("Namespace or channel name the rule applies to"),
    ...namespaceFlags,
  })
  .strict();

const namespacePatchSchema = z.object({ ...namespaceFlags }).strict();

const queuePostSchema = z
  .object({
    name: z.string().min(1).describe("Friendly queue name"),
    ttl: z.number().int().nonnegative().describe("Message TTL in minutes"),
    maxLength: z.number().int().positive().describe("Maximum number of messages"),
    region: z.string().min(1).describe("Data center region, e.g. us-east-1-a"),
  })
  .strict();

const ruleSource = z
  .object({
    channelFilter: z.string().describe("Regular expression matched against channel names"),
    type: z
      .enum(["channel.message", "channel.presence", "channel.lifecycle", "channel.occupancy"])
      .describe("Event source type"),
  })
  .strict();

const ruleSourcePatch = z
  .object({
    channelFilter: ruleSource.shape.channelFilter.optional(),
    type: ruleSource.shape.type.optional(),
  })
  .strict();

const ruleTarget = z.record(z.string(), z.unknown()).describe("Rule-type specific delivery target");

const ruleFields = {
  ruleType: z.string().min(1).describe("Rule type discriminator, e.g. http or aws/lambda"),
  requestMode: z.enum(["single", "batch"]).optional().describe("Single or batched event delivery"),
  status: appStatus.optional(),
};

const rulePostSchema = z
  .object({
    ...ruleFields,
    source: ruleSource,
    target: ruleTarget,
  })
  .strict();

const rulePatchSchema = z
  .object({
    ...ruleFields,
    source: ruleSourcePatch.optional(),
    target: ruleTarget.optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_apps",
    description: "Lists every Ably app owned by an account.",
    method: "GET",
    path: "/accounts/{account_id}/apps",
    inputSchema: z.object({ account_id: accountId }).strict(),
    handler: (input, client) => client.listApps(input.account_id),
  }),
  defineTool({
    name: "create_app",
    description: "Creates a new Ably app inside an account.",
    method: "POST",
    path: "/accounts/{account_id}/apps",
    inputSchema: z.object({ account_id: accountId, body: appPostSchema }).strict(),
    handler: (input, client) => client.createApp(input.account_id, input.body),
  }),
  defineTool({
    name: "list_keys",
    description: "Lists the API keys of an app.",
    method: "GET",
    path: "/apps/{app_id}/keys",
    inputSchema: z.object({ app_id: appId }).strict(),
    handler: (input, client) => client.listKeys(input.app_id),
  }),
  defineTool({
    name: "create_key",
    description: "Creates an API key with channels and capabilities for an app.",
    method: "POST",
    path: "/apps/{app_id}/keys",
    inputSchema: z.object({ app_id: appId, body: keyPostSchema }).strict(),
    handler: (input, client) => client.createKey(input.app_id, input.body),
  }),
  defineTool({
    name: "update_key",
    description: "Updates the name, channels or capabilities of an API key.",
    method: "PATCH",
    path: "/apps/{app_id}/keys/{key_id}",
    inputSchema: z.object({ app_id: appId, key_id: keyId, body: keyPatchSchema }).strict(),
    handler: (input, client) => client.updateKey(input.app_id, input.key_id, input.body),
  }),
  defineTool({
    name: "revoke_key",
    description: "Permanently revokes an API key.",
    method: "POST",
    path: "/apps/{app_id}/keys/{key_id}/revoke",
    inputSchema: z.object({ app_id: appId, key_id: keyId }).strict(),
    handler: (input, client) => client.revokeKey(input.app_id, input.key_id),
  }),
  defineTool({
    name: "list_namespaces",
    description: "Lists the namespaces configured for an app.",
    method: "GET",
    path: "/apps/{app_id}/namespaces",
    inputSchema: z.object({ app_id: appId }).strict(),
    handler: (input, client) => client.listNamespaces(input.app_id),
  }),
  defineTool({
    name: "create_namespace",
    description: "Creates a namespace on an app.",
    method: "POST",
    path: "/apps/{app_id}/namespaces",
    inputSchema: z.object({ app_id: appId, body: namespacePostSchema }).strict(),
    handler: (input, client) => client.createNamespace(input.app_id, input.body),
  }),
  defineTool({
    name: "delete_namespace",
    description: "Deletes a namespace from an app.",
    method: "DELETE",
    path: "/apps/{app_id}/namespaces/{namespace_id}",
    inputSchema: z.object({ app_id: appId, namespace_id: namespaceId }).strict(),
    handler: (input, client) => client.deleteNamespace(input.app_id, input.namespace_id),
  }),
  defineTool({
    name: "update_namespace",
    description: "Updates namespace flags such as persistence or push.",
    method: "PATCH",
    path: "/apps/{app_id}/namespaces/{namespace_id}",
    inputSchema: z.object({ app_id: appId, namespace_id: namespaceId, body: namespacePatchSchema }).strict(),
    handler: (input, client) => client.updateNamespace(input.app_id, input.namespace_id, input.body),
  }),
  defineTool({
    name: "list_queues",
    description: "Lists the queues provisioned for an app.",
    method: "GET",
    path: "/apps/{app_id}/queues",
    inputSchema: z.object({ app_id: appId }).strict(),
    handler: (input, client) => client.listQueues(input.app_id),
  }),
  defineTool({
    name: "create_queue",
    description: "Provisions a queue for an app.",
    method: "POST",
    path: "/apps/{app_id}/queues",
    inputSchema: z.object({ app_id: appId, body: queuePostSchema }).strict(),
    handler: (input, client) => client.createQueue(input.app_id, input.body),
  }),
  defineTool({
    name: "delete_queue",
    description: "Deletes a queue from an app.",
    method: "DELETE",
    path: "/apps/{app_id}/queues/{queue_id}",
    inputSchema: z.object({ app_id: appId, queue_id: queueId }).strict(),
    handler: (input, client) => client.deleteQueue(input.app_id, input.queue_id),
  }),
  defineTool({
    name: "list_rules",
    description: "Lists the Reactor integration rules of an app.",
    method: "GET",
    path: "/apps/{app_id}/rules",
    inputSchema: z.object({ app_id: appId }).strict(),
    handler: (input, client) => client.listRules(input.app_id),
  }),
  defineTool({
    name: "create_rule",
    description: "Creates a Reactor integration rule on an app.",
    method: "POST",
    path: "/apps/{app_id}/rules",
    inputSchema: z.object({ app_id: appId, body: rulePostSchema }).strict(),
    handler: (input, client) => client.createRule(input.app_id, input.body),
  }),
  defineTool({
    name: "delete_rule",
    description: "Deletes a Reactor integration rule.",
    method: "DELETE",
    path: "/apps/{app_id}/rules/{rule_id}",
    inputSchema: z.object({ app_id: appId, rule_id: ruleId }).strict(),
    handler: (input, client) => client.deleteRule(input.app_id, input.rule_id),
  }),
  defineTool({
    name: "get_rule",
    description: "Fetches a single Reactor integration rule by ID.",
    method: "GET",
    path: "/apps/{app_id}/rules/{rule_id}",
    inputSchema: z.object({ app_id: appId, rule_id: ruleId }).strict(),
    handler: (input, client) => client.getRule(input.app_id, input.rule_id),
  }),
  defineTool({
    name: "update_rule",
    description: "Updates a Reactor integration rule.",
    method: "PATCH",
    path: "/apps/{app_id}/rules/{rule_id}",
    inputSchema: z.object({ app_id: appId, rule_id: ruleId, body: rulePatchSchema }).strict(),
    handler: (input, client) => client.updateRule(input.app_id, input.rule_id, input.body),
  }),
  defineTool({
    name: "delete_app",
    description: "Deletes an app and all of its resources.",
    method: "DELETE",
    path: "/apps/{id}",
    inputSchema: z.object({ id: appId }).strict(),
    handler: (input, client) => client.deleteApp(input.id),
  }),
  defineTool({
    name: "update_app",
    description: "Updates the configuration of an app.",
    method: "PATCH",
    path: "/apps/{id}",
    inputSchema: z.object({ id: appId, body: appPatchSchema }).strict(),
    handler: (input, client) => client.updateApp(input.id, input.body),
  }),
  defineTool({
    name: "upload_apns_p12",
    description: "Uploads an APNs .p12 certificate and password for an app.",
    method: "POST",
    path: "/apps/{id}/pkcs12",
    inputSchema: z.object({ id: appId, body: appPkcs12Schema }).strict(),
    handler: (input, client) => client.uploadApnsP12(input.id, input.body),
  }),
  defineTool({
    name: "get_me",
    description: "Returns the account, user and token behind the current credentials.",
    method: "GET",
    path: "/me",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getMe(),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ControlClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
