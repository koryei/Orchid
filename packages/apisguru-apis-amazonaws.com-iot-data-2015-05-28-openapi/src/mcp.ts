/**
 * Semantic MCP server for the AWS IoT Data Plane (2015-05-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  IotDataClient,
  type EmptyResult,
  type GetRetainedMessageResponse,
  type JsonObject,
  type ListNamedShadowsForThingResponse,
  type ListRetainedMessagesResponse,
  type ThingShadowResponse,
} from "./client";

const thingNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9:_-]+$/)
  .describe("The name of the thing, e.g. TemperatureSensor-01.");

const shadowNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[$a-zA-Z0-9:_-]+$/)
  .describe("The name of the named shadow; omit for the classic shadow.");

const topicSchema = z
  .string()
  .min(1)
  .max(65535)
  .describe("The MQTT topic name, e.g. sensors/room1/temperature.");

const jsonDocumentSchema = z
  .string()
  .min(1)
  .describe('The state information as a JSON document, e.g. {"state":{"reported":{"on":true}}}.');

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Pagination token returned by a previous call.");

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("The result page size (1-100).");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .describe("The maximum number of retained messages to return (1-200).");

const qosSchema = z
  .union([z.literal(0), z.literal(1)])
  .describe("MQTT quality of service level: 0 (at most once) or 1 (at least once).");

const payloadSchema = z
  .string()
  .describe("The message body; MQTT accepts text, binary and empty payloads.");

const payloadFormatIndicatorSchema = z
  .enum(["UNSPECIFIED_BYTES", "UTF8_DATA"])
  .describe("Whether the publish payload is UTF-8 encoded data.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: IotDataClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IotDataClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: IotDataClient) => Promise<unknown>;
}

let sharedClient: IotDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IotDataClient {
  if (sharedClient === null) {
    sharedClient = new IotDataClient();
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
    handler: (input: unknown, client?: IotDataClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteThingShadow",
    description: "Deletes the shadow for the specified thing and returns the deleted document.",
    method: "DELETE",
    path: "/things/{thingName}/shadow",
    inputSchema: z.object({ thingName: thingNameSchema, name: shadowNameSchema.optional() }),
    handler: (input, client) => client.deleteThingShadow(input),
  }),
  defineTool({
    name: "GetThingShadow",
    description: "Gets the current shadow document of the specified thing.",
    method: "GET",
    path: "/things/{thingName}/shadow",
    inputSchema: z.object({ thingName: thingNameSchema, name: shadowNameSchema.optional() }),
    handler: (input, client) => client.getThingShadow(input),
  }),
  defineTool({
    name: "UpdateThingShadow",
    description: "Updates the shadow of the specified thing with a new JSON state document.",
    method: "POST",
    path: "/things/{thingName}/shadow",
    inputSchema: z.object({
      thingName: thingNameSchema,
      name: shadowNameSchema.optional(),
      payload: jsonDocumentSchema,
    }),
    handler: (input, client) => client.updateThingShadow(input),
  }),
  defineTool({
    name: "GetRetainedMessage",
    description: "Gets the details and payload of a single retained message for a topic.",
    method: "GET",
    path: "/retainedMessage/{topic}",
    inputSchema: z.object({ topic: topicSchema }),
    handler: (input, client) => client.getRetainedMessage(input),
  }),
  defineTool({
    name: "ListNamedShadowsForThing",
    description: "Lists the named shadows of the specified thing, one page at a time.",
    method: "GET",
    path: "/api/things/shadow/ListNamedShadowsForThing/{thingName}",
    inputSchema: z.object({
      thingName: thingNameSchema,
      nextToken: nextTokenSchema.optional(),
      pageSize: pageSizeSchema.optional(),
    }),
    handler: (input, client) => client.listNamedShadowsForThing(input),
  }),
  defineTool({
    name: "ListRetainedMessages",
    description: "Lists summary information about the retained messages stored for the account.",
    method: "GET",
    path: "/retainedMessage",
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listRetainedMessages(input),
  }),
  defineTool({
    name: "Publish",
    description: "Publishes an MQTT message to a topic, optionally retained with MQTT5 options.",
    method: "POST",
    path: "/topics/{topic}",
    inputSchema: z.object({
      topic: topicSchema,
      payload: payloadSchema.optional(),
      qos: qosSchema.optional(),
      retain: z
        .boolean()
        .optional()
        .describe("Sets the RETAIN flag; retaining an empty payload deletes the retained message."),
      contentType: z
        .string()
        .optional()
        .describe("UTF-8 string describing the content of the publishing message."),
      responseTopic: z
        .string()
        .optional()
        .describe("Topic name the receiver should publish a response to."),
      messageExpiry: z
        .number()
        .int()
        .optional()
        .describe("Message expiry interval in seconds; absent means the message never expires."),
      userProperties: z
        .string()
        .optional()
        .describe("Base64-encoded JSON array of MQTT5 user properties."),
      payloadFormatIndicator: payloadFormatIndicatorSchema.optional(),
      correlationData: z
        .string()
        .optional()
        .describe("Base64-encoded binary data identifying the request a response belongs to."),
    }),
    handler: (input, client) => client.publish(input),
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
  client?: IotDataClient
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

export type {
  EmptyResult,
  GetRetainedMessageResponse,
  ListNamedShadowsForThingResponse,
  ListRetainedMessagesResponse,
  ThingShadowResponse,
};
