/**
 * Semantic MCP server for the 1Password Events API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { EventsClient } from "./client";
import { EventsClient as EventsClientImpl } from "./client";

/** Timestamp in RFC 3339 / ISO 8601 form. */
const dateTimeRfc3339 = z.string().datetime({ offset: true });

/** Cursor request: continue polling from a previously returned cursor. */
export const cursorSchema = z
  .object({
    /** Cursor returned by a previous response, used to continue polling. */
    cursor: z.string().min(1),
  })
  .strict();

/** Reset-cursor request: start a fresh window bounded by timestamps. */
export const resetCursorSchema = z
  .object({
    /** Exclusive end of the window. */
    end_time: dateTimeRfc3339.optional(),
    /** Maximum number of events to return (1 - 1000). */
    limit: z.number().int().min(1).max(1000).optional(),
    /** Inclusive start of the window. */
    start_time: dateTimeRfc3339.optional(),
  })
  .strict();

/** Union accepted by the event collection endpoints. */
export const eventsRequestSchema = z.union([cursorSchema, resetCursorSchema]);

/** Schema for tools that take no arguments. */
export const emptyInputSchema = z.object({}).strict();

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

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "get_auth_introspect",
    description:
      "Performs introspection of the provided Bearer JWT token (deprecated v1 endpoint; prefer get_auth_introspect_v2).",
    method: "GET",
    path: "/api/auth/introspect",
    operationId: "getAuthIntrospect",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.getAuthIntrospect(),
  },
  {
    name: "get_audit_events",
    description:
      "Retrieves audit events for actions performed by team members within a 1Password account. Requires the auditevents feature on the token.",
    method: "POST",
    path: "/api/v1/auditevents",
    operationId: "getAuditEvents",
    inputSchema: eventsRequestSchema,
    handler: async (client, args) => client.getAuditEvents(eventsRequestSchema.parse(args)),
  },
  {
    name: "get_item_usages",
    description:
      "Retrieves events for each usage of an item stored in a shared vault within a 1Password account. Requires the itemusages feature on the token.",
    method: "POST",
    path: "/api/v1/itemusages",
    operationId: "getItemUsages",
    inputSchema: eventsRequestSchema,
    handler: async (client, args) => client.getItemUsages(eventsRequestSchema.parse(args)),
  },
  {
    name: "get_sign_in_attempts",
    description:
      "Retrieves events for both successful and failed attempts to sign into a 1Password account. Requires the signinattempts feature on the token.",
    method: "POST",
    path: "/api/v1/signinattempts",
    operationId: "getSignInAttempts",
    inputSchema: eventsRequestSchema,
    handler: async (client, args) => client.getSignInAttempts(eventsRequestSchema.parse(args)),
  },
  {
    name: "get_auth_introspect_v2",
    description: "Performs introspection of the provided Bearer JWT token using the v2 response shape.",
    method: "GET",
    path: "/api/v2/auth/introspect",
    operationId: "getAuthIntrospectV2",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.getAuthIntrospectV2(),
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
