import { z } from "zod";
import {
  ApiError,
  EVENT_TYPES,
  OrchidClient,
  type AuditEvent,
  type AuditEventTypesResp,
  type AuditResp,
  type ClientOptions,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server interface. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-audit-1.0.4-openapi";
const SERVER_VERSION = "1.0.4";

const eventTypeSchema = z.enum(EVENT_TYPES);

const eventsSchema = z
  .object({
    eventType: eventTypeSchema.optional().describe("Filter results by this audit event type"),
    dateFrom: z.string().min(1).optional().describe("Start of the time range, ISO-8601 date time"),
    dateTo: z.string().min(1).optional().describe("End of the time range, ISO-8601 date time"),
    searchText: z
      .string()
      .min(1)
      .optional()
      .describe("Return only events whose JSON object contains this search text"),
    page: z.string().min(1).optional().describe("Page number starting with page 1"),
    size: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Number of elements per page (1..100, default 30)"),
  })
  .strict();

const eventIdSchema = z
  .object({
    id: z.string().min(1).describe("UUID of the audit event to retrieve"),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_events",
      description:
        "Retrieve a page of audit events describing changes made to your Vonage API account from GET /events, optionally filtered by event type, date range, search text and pagination.",
      method: "GET",
      path: "/events",
      operationId: "getEvents",
      inputSchema: eventsSchema,
      handler: (input) =>
        run(eventsSchema, input, async (parsed): Promise<AuditResp> =>
          client.getEvents({
            eventType: parsed.eventType,
            dateFrom: parsed.dateFrom,
            dateTo: parsed.dateTo,
            searchText: parsed.searchText,
            page: parsed.page,
            size: parsed.size,
          })
        ),
    },
    {
      name: "get_events_options",
      description:
        "Retrieve the catalogue of audit event types supported by the account from OPTIONS /events.",
      method: "OPTIONS",
      path: "/events",
      operationId: "getEventsOptions",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<AuditEventTypesResp> => client.getEventsOptions()),
    },
    {
      name: "get_event",
      description: "Retrieve a single audit event by its UUID from GET /events/{id}.",
      method: "GET",
      path: "/events/{id}",
      operationId: "getEvent",
      inputSchema: eventIdSchema,
      handler: (input) =>
        run(eventIdSchema, input, async (parsed): Promise<AuditEvent> => client.getEvent(parsed.id)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
