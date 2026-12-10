/**
 * Semantic MCP server for Amazon Personalize Events (2018-03-22).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { PersonalizeEventsClient, type JsonObject } from "./client";

const arnSchema = z
  .string()
  .max(256)
  .regex(/^arn:([a-z\d-]+):personalize:.*:.*:.+$/)
  .describe(
    "ARN of the dataset, e.g. arn:aws:personalize:us-east-1:123456789012:dataset/my-dataset."
  );

const shortStringSchema = z.string().min(1).max(256);

const dateTimeSchema = z
  .string()
  .describe("ISO-8601 date-time of when the event occurred, e.g. 2024-01-01T08:00:00Z.");

const impressionSchema = z
  .array(shortStringSchema)
  .min(1)
  .max(25)
  .describe("Item IDs shown to the user, in display order (1-25 entries).");

const metricAttributionSchema = z
  .object({
    eventAttributionSource: z.string().max(1024).describe("The source of the event, such as a third party."),
  })
  .describe("Metric attribution associated with the event.");

const eventSchema = z.object({
  eventId: shortStringSchema.optional().describe("Optional client-supplied unique event ID."),
  eventType: shortStringSchema.describe("Event type such as click or download."),
  eventValue: z.number().optional().describe("Numeric value for the EVENT_VALUE field."),
  itemId: shortStringSchema.optional().describe("Item ID the event refers to."),
  properties: z
    .string()
    .min(1)
    .max(1024)
    .optional()
    .describe("JSON encoded event-specific properties."),
  sentAt: dateTimeSchema,
  recommendationId: z.string().min(1).max(40).optional().describe("Recommendation list ID."),
  impression: impressionSchema.optional(),
  metricAttribution: metricAttributionSchema.optional(),
});

const itemSchema = z.object({
  itemId: shortStringSchema.describe("The ID associated with the item."),
  properties: z
    .string()
    .min(1)
    .max(24262)
    .optional()
    .describe("JSON encoded item metadata matching the Items dataset schema."),
});

const userSchema = z.object({
  userId: shortStringSchema.describe("The ID associated with the user."),
  properties: z
    .string()
    .min(1)
    .max(4096)
    .optional()
    .describe("JSON encoded user metadata matching the Users dataset schema."),
});

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PersonalizeEventsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: PersonalizeEventsClient) => Promise<unknown>;
}

let sharedClient: PersonalizeEventsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PersonalizeEventsClient {
  if (sharedClient === null) {
    sharedClient = new PersonalizeEventsClient();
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
    handler: (input: unknown, client?: PersonalizeEventsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "PutEvents",
    description:
      "Records user interaction event data for a session against a tracking ID so Amazon Personalize can learn from it.",
    method: "POST",
    path: "/events",
    inputSchema: z.object({
      trackingId: shortStringSchema.describe("The event tracker ID created by CreateEventTracker."),
      userId: shortStringSchema.optional().describe("The user associated with the event."),
      sessionId: shortStringSchema.describe("The session ID associated with the user's visit."),
      eventList: z.array(eventSchema).min(1).max(10).describe("A list of event data from the session."),
    }),
    handler: (input, client) => client.putEvents(input),
  }),
  defineTool({
    name: "PutItems",
    description:
      "Adds one or more items to an Items dataset so they become available to Amazon Personalize recommenders.",
    method: "POST",
    path: "/items",
    inputSchema: z.object({
      datasetArn: arnSchema,
      items: z.array(itemSchema).min(1).max(10).describe("A list of item data."),
    }),
    handler: (input, client) => client.putItems(input),
  }),
  defineTool({
    name: "PutUsers",
    description:
      "Adds one or more users to a Users dataset so they become available to Amazon Personalize recommenders.",
    method: "POST",
    path: "/users",
    inputSchema: z.object({
      datasetArn: arnSchema,
      users: z.array(userSchema).min(1).max(10).describe("A list of user data."),
    }),
    handler: (input, client) => client.putUsers(input),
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
  client?: PersonalizeEventsClient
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
