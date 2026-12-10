/**
 * Semantic MCP server for Amazon Kinesis Video Signaling Channels
 * (2019-12-04).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  KinesisVideoSignalingClient,
  type GetIceServerConfigRequest,
  type JsonObject,
  type SendAlexaOfferToMasterRequest,
} from "./client";

const channelArnSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^arn:aws:kinesisvideo:[a-z0-9-]+:[0-9]+:[a-z]+\/[a-zA-Z0-9_.-]+\/[0-9]+$/)
  .describe(
    "The ARN of the signaling channel, e.g. arn:aws:kinesisvideo:us-east-1:123456789012:channel/demo/1234567890123."
  );

const clientIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Unique identifier for the viewer, unique within the signaling channel.");

const usernameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("An optional user ID to be associated with the credentials.");

const iceServiceSchema = z
  .enum(["TURN"])
  .describe("Specifies the desired service. Currently, TURN is the only valid value.");

const messagePayloadSchema = z
  .string()
  .min(1)
  .max(10000)
  .regex(/^[a-zA-Z0-9+/=]+$/)
  .describe("The base64-encoded SDP offer content.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: KinesisVideoSignalingClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KinesisVideoSignalingClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: KinesisVideoSignalingClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: KinesisVideoSignalingClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KinesisVideoSignalingClient {
  if (sharedClient === null) {
    sharedClient = new KinesisVideoSignalingClient();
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
    handler: (input: unknown, client?: KinesisVideoSignalingClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetIceServerConfig",
    description:
      "Gets the Interactive Connectivity Establishment (ICE) server configuration information, including URIs, username and password, used to configure a WebRTC connection and authenticate with the TURN relay server.",
    method: "POST",
    path: "/v1/get-ice-server-config",
    inputSchema: z
      .object({
        ChannelARN: channelArnSchema.describe(
          "The ARN of the signaling channel to be used for the peer-to-peer connection between configured peers."
        ),
        ClientId: clientIdSchema.optional(),
        Service: iceServiceSchema.optional(),
        Username: usernameSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.getIceServerConfig(input as GetIceServerConfigRequest),
  }),
  defineTool({
    name: "SendAlexaOfferToMaster",
    description:
      "Connects WebRTC-enabled devices with Alexa display devices by sending the Alexa SDP offer to the master peer and returning the master's SDP answer, redelivering until the message expires when the master is not yet connected.",
    method: "POST",
    path: "/v1/send-alexa-offer-to-master",
    inputSchema: z
      .object({
        ChannelARN: channelArnSchema.describe(
          "The ARN of the signaling channel by which Alexa and the master peer communicate."
        ),
        SenderClientId: clientIdSchema.describe("The unique identifier for the sender client."),
        MessagePayload: messagePayloadSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.sendAlexaOfferToMaster(input as SendAlexaOfferToMasterRequest),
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
  client?: KinesisVideoSignalingClient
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
