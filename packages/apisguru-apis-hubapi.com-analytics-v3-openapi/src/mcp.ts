/**
 * Semantic MCP server for the HubSpot Events Send Event Completions API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { EventsClient } from "./client";
import { EventsClient as EventsClientImpl } from "./client";
import type { BehavioralEventHttpCompletionRequest } from "./types";

/** A property value is always a string on the wire. */
const propertyValue = z.string().max(65_536);

/** Map of property internal name to property value. */
export const propertiesSchema = z.record(propertyValue);

/** Body schema of `POST /events/v3/send` (`BehavioralEventHttpCompletionRequest`). */
export const sendEventInputSchema = z
  .object({
    eventName: z
      .string()
      .min(1)
      .max(256)
      .describe("Internal name of the event-type to trigger"),
    email: z.string().max(320).optional().describe("Email of the visitor"),
    objectId: z
      .string()
      .max(256)
      .optional()
      .describe("The object id that this event occurred on. Could be a contact id or a visitor id"),
    occurredAt: z
      .string()
      .datetime({ offset: true })
      .optional()
      .describe("ISO-8601 date-time when the event occurred; defaults to the current time"),
    properties: propertiesSchema.optional().describe("Map of property internal name to property value"),
    utk: z.string().max(256).optional().describe("User token"),
    uuid: z.string().max(128).optional().describe("Unique identifier of the event occurrence"),
  })
  .strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: EventsClient, args: unknown) => Promise<unknown>;
}

function toRequest(input: z.infer<typeof sendEventInputSchema>): BehavioralEventHttpCompletionRequest {
  const request: BehavioralEventHttpCompletionRequest = { eventName: input.eventName };
  if (input.email !== undefined) request.email = input.email;
  if (input.objectId !== undefined) request.objectId = input.objectId;
  if (input.occurredAt !== undefined) request.occurredAt = input.occurredAt;
  if (input.properties !== undefined) request.properties = input.properties;
  if (input.utk !== undefined) request.utk = input.utk;
  if (input.uuid !== undefined) request.uuid = input.uuid;
  return request;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "send_custom_event_completion",
    description:
      "Send an instance of a custom behavioral event so it is recorded against a contact or visitor. Returns the empty body of the 204 response.",
    method: "POST",
    path: "/events/v3/send",
    operationId: "post-/events/v3/send_send",
    inputSchema: sendEventInputSchema,
    handler: async (client, args) => {
      const input = sendEventInputSchema.parse(args);
      await client.sendEvent(toRequest(input));
      return { sent: true, eventName: input.eventName };
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: EventsClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: EventsClient = new EventsClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
