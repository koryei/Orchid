import { z } from "zod";
import { API_VERSION, ApiError, OrchidClient, type ClientOptions, type EventGridEvent } from "./client";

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

/** Semantic MCP server exposing every operation of the Event Grid API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const eventSchema = z
  .object({
    id: z.string().min(1).describe("An unique identifier for the event."),
    subject: z.string().describe("A resource path relative to the topic path."),
    data: z.record(z.unknown()).describe("Event data specific to the event type."),
    eventType: z.string().min(1).describe("The type of the event that occurred."),
    eventTime: z
      .string()
      .min(1)
      .describe("The time (in UTC) the event was generated, RFC 3339 date-time."),
    dataVersion: z.string().min(1).describe("The schema version of the data object."),
    metadataVersion: z
      .string()
      .optional()
      .describe("The schema version of the event metadata (read-only, set by the service)."),
    topic: z.string().optional().describe("The resource path of the event source."),
  })
  .strict();

const publishEventsSchema = z
  .object({
    events: z
      .array(eventSchema)
      .min(1)
      .describe("An array of events to be published to Event Grid."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe(`Version of the API to be used with the client request, defaults to ${API_VERSION}.`),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "OK" : JSON.stringify(data);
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
      name: "publish_events",
      description:
        "Publish a batch of events to an Azure Event Grid topic (POST /api/events, operationId PublishEvents).",
      method: "POST",
      path: "/api/events",
      operationId: "PublishEvents",
      inputSchema: publishEventsSchema,
      handler: (input) =>
        run(publishEventsSchema, input, async (parsed): Promise<undefined> => {
          await client.publishEvents({
            events: parsed.events as readonly EventGridEvent[],
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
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
