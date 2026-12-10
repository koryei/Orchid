/**
 * Semantic MCP (Model Context Protocol) server surface for the Botschaft
 * messaging API (0.1.0).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link BotschaftClient}.
 */
import { z } from "zod";
import { BotschaftClient } from "./client";

/** A single MCP tool exposing one Botschaft API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BotschaftClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  call: (client: BotschaftClient, input: z.infer<S>) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function op<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (args: unknown, client: BotschaftClient): Promise<unknown> =>
      spec.call(client, spec.inputSchema.parse(args)),
  };
}

// ---- shared input schemas --------------------------------------------------

const noArgs = z.object({}).strict();

const authorizationHeader = z
  .string()
  .describe("Optional `authorization` header forwarded to the upstream provider")
  .optional();

const messageText = z.string().describe("Plain-text message body").optional();
const base64Message = z.string().describe("Base64-encoded message body").optional();

const getMessageArgs = z
  .object({
    channel: z.string().min(1).describe("Target channel identifier"),
    message: messageText,
    base64_message: base64Message,
    authorization: authorizationHeader,
  })
  .strict();

const postMessageArgs = z
  .object({
    channel: z.string().min(1).describe("Target channel identifier"),
    message: messageText,
    base64_message: base64Message,
    authorization: authorizationHeader,
  })
  .strict();

const snsGetArgs = z
  .object({
    message: messageText,
    base64_message: base64Message,
    authorization: authorizationHeader,
  })
  .strict();

const snsPostArgs = z
  .object({
    message: messageText,
    base64_message: base64Message,
    authorization: authorizationHeader,
  })
  .strict();

const topicArgs = z
  .object({
    topic_name: z.string().min(1).describe("Name of the topic to publish to"),
    message: messageText,
    base64_message: base64Message,
    authorization: authorizationHeader,
  })
  .strict();

const twilioGetArgs = z
  .object({
    to: z.string().min(1).describe("Destination phone number"),
    message: messageText,
    base64_message: base64Message,
    authorization: authorizationHeader,
  })
  .strict();

const twilioPostArgs = z
  .object({
    to: z.string().min(1).describe("Destination phone number"),
    message: messageText,
    base64_message: base64Message,
    authorization: authorizationHeader,
  })
  .strict();

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  op({
    name: "get_config",
    description: "Return the runtime configuration of the Botschaft deployment (providers and topics).",
    method: "GET",
    path: "/config",
    inputSchema: noArgs,
    call: (c) => c.getConfig(),
  }),
  op({
    name: "discord_get",
    description: "Send a Discord message using query parameters (channel plus optional message).",
    method: "GET",
    path: "/discord",
    inputSchema: getMessageArgs,
    call: (c, i) =>
      c.discordGet({ channel: i.channel, message: i.message, base64_message: i.base64_message }),
  }),
  op({
    name: "discord_post",
    description: "Send a Discord message using a JSON request body.",
    method: "POST",
    path: "/discord",
    inputSchema: postMessageArgs,
    call: (c, i) =>
      c.discordPost({ channel: i.channel, message: i.message, base64_message: i.base64_message }),
  }),
  op({
    name: "slack_get",
    description: "Send a Slack message using query parameters (channel plus optional message).",
    method: "GET",
    path: "/slack",
    inputSchema: getMessageArgs,
    call: (c, i) => c.slackGet({ channel: i.channel, message: i.message, base64_message: i.base64_message }),
  }),
  op({
    name: "slack_post",
    description: "Send a Slack message using a JSON request body.",
    method: "POST",
    path: "/slack",
    inputSchema: postMessageArgs,
    call: (c, i) => c.slackPost({ channel: i.channel, message: i.message, base64_message: i.base64_message }),
  }),
  op({
    name: "sns_get",
    description: "Publish an SNS message using query parameters.",
    method: "GET",
    path: "/sns",
    inputSchema: snsGetArgs,
    call: (c, i) => c.snsGet({ message: i.message, base64_message: i.base64_message }),
  }),
  op({
    name: "sns_post",
    description: "Publish an SNS message using a JSON request body.",
    method: "POST",
    path: "/sns",
    inputSchema: snsPostArgs,
    call: (c, i) => c.snsPost({ message: i.message, base64_message: i.base64_message }),
  }),
  op({
    name: "topic_get",
    description: "Publish a message to a named topic.",
    method: "GET",
    path: "/topic/{topic_name}",
    inputSchema: topicArgs,
    call: (c, i) =>
      c.topicGet({ topicName: i.topic_name, message: i.message, base64_message: i.base64_message }),
  }),
  op({
    name: "twilio_get",
    description: "Send a Twilio SMS message using query parameters (destination plus optional message).",
    method: "GET",
    path: "/twilio",
    inputSchema: twilioGetArgs,
    call: (c, i) => c.twilioGet({ to: i.to, message: i.message, base64_message: i.base64_message }),
  }),
  op({
    name: "twilio_post",
    description: "Send a Twilio SMS message using a JSON request body.",
    method: "POST",
    path: "/twilio",
    inputSchema: twilioPostArgs,
    call: (c, i) => c.twilioPost({ to: i.to, message: i.message, base64_message: i.base64_message }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: BotschaftClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
