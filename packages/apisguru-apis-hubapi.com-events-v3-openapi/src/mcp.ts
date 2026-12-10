import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CollectionResponseExternalUnifiedEvent,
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

/** Semantic MCP server exposing every operation of the HubSpot Events API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hubapi.com-events-v3-openapi";
const SERVER_VERSION = "0.0.1";

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);

const eventsSchema = z
  .object({
    objectType: z.string().min(1).optional().describe("CRM object type filter, e.g. CONTACT"),
    eventType: z.string().min(1).optional().describe("Event type filter, e.g. e_visited_page"),
    occurredAfter: z
      .string()
      .min(1)
      .optional()
      .describe("ISO 8601 date-time lower bound (exclusive) for the event timestamp"),
    occurredBefore: z
      .string()
      .min(1)
      .optional()
      .describe("ISO 8601 date-time upper bound (exclusive) for the event timestamp"),
    objectId: z.number().int().optional().describe("CRM object id the event belongs to"),
    indexTableName: z.string().min(1).optional().describe("Index table used to look up the events"),
    indexSpecificMetadata: z
      .string()
      .min(1)
      .optional()
      .describe("Metadata selector scoped to the chosen index table"),
    after: z.string().min(1).optional().describe("Paging cursor taken from paging.next.after"),
    before: z.string().min(1).optional().describe("Paging cursor pointing before the current page"),
    limit: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum number of results to display per page"),
    sort: z.array(z.string().min(1)).optional().describe("Sort expressions, repeated as sort params"),
    objectProperty: z
      .record(scalarSchema)
      .optional()
      .describe("Object property filters serialized as objectProperty.<propname>=value"),
    property: z
      .record(scalarSchema)
      .optional()
      .describe("Event property filters serialized as property.<propname>=value"),
    id: z.array(z.string().min(1)).optional().describe("Event ids to filter on, repeated as id params"),
  })
  .strict();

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
        "Page through the timeline of CRM object events (page views, email opens, custom events) " +
        "with filters on object type, event type, time range, properties and cursors from GET /events/v3/events/.",
      method: "GET",
      path: "/events/v3/events/",
      operationId: "get-/events/v3/events/_getPage",
      inputSchema: eventsSchema,
      handler: (input) =>
        run(
          eventsSchema,
          input,
          async (parsed): Promise<CollectionResponseExternalUnifiedEvent> => client.getEvents(parsed)
        ),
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
