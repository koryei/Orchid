/**
 * Semantic MCP server for Amazon Mobile Analytics (2014-06-05).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MobileAnalyticsClient,
  PUT_EVENTS_PATH,
  type JsonObject,
  type PutEventsRequest,
} from "./client";

const timestampSchema = z
  .string()
  .min(20)
  .max(35)
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/)
  .describe("ISO 8601 timestamp in UTC, e.g. 2014-06-30T19:07:47.885Z.");

const sessionSchema = z
  .object({
    id: z.string().min(1).max(50).optional().describe("A unique identifier for the session."),
    duration: z.number().int().optional().describe("The duration of the session."),
    startTimestamp: timestampSchema.optional().describe("When the session started."),
    stopTimestamp: timestampSchema.optional().describe("When the session terminated."),
  })
  .describe("Describes the session the event occurred within.");

const attributesSchema = z
  .record(z.string().min(0).max(1000))
  .refine((value) => Object.keys(value).length <= 50, "at most 50 attributes")
  .describe("Developer-defined key-value pairs giving additional context to the event.");

const metricsSchema = z
  .record(z.number())
  .refine((value) => Object.keys(value).length <= 50, "at most 50 metrics")
  .describe("Developer-defined measurable key-value pairs for the event.");

const eventSchema = z
  .object({
    eventType: z
      .string()
      .min(1)
      .max(50)
      .describe("Name signifying an event that occurred; groups like events for reporting."),
    timestamp: timestampSchema,
    session: sessionSchema.optional(),
    version: z.string().min(1).max(10).optional().describe("The version of the event."),
    attributes: attributesSchema.optional(),
    metrics: metricsSchema.optional(),
  })
  .describe("A JSON object representing one unique event occurrence in your app.");

const eventsSchema = z
  .array(eventSchema)
  .min(1)
  .describe("An array of Event JSON objects recorded by the PutEvents operation.");

const clientContextSchema = z
  .string()
  .min(1)
  .max(8192)
  .describe(
    "Base64 client context carrying the client ID, app title, app version and package name."
  );

const clientContextEncodingSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Encoding used for the client context, e.g. base64.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MobileAnalyticsClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MobileAnalyticsClient;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MobileAnalyticsClient) => Promise<unknown>;
}

let sharedClient: MobileAnalyticsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MobileAnalyticsClient {
  if (sharedClient === null) {
    sharedClient = new MobileAnalyticsClient();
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
    handler: (input: unknown, client?: MobileAnalyticsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "PutEvents",
    description:
      "Records one or more events for an app: up to 1,500 unique custom events, 40 attributes and metrics per event.",
    method: "POST",
    path: PUT_EVENTS_PATH,
    inputSchema: z.object({
      events: eventsSchema,
      clientContext: clientContextSchema,
      clientContextEncoding: clientContextEncodingSchema.optional(),
    }),
    handler: (input, client) => client.putEvents(input as PutEventsRequest),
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
  client?: MobileAnalyticsClient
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
