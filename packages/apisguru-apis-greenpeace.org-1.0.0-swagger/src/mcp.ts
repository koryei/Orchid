import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CollectionResponse,
  type Event,
  type Group,
  type ItemResponse,
  type Volunteer,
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

/** Semantic MCP server exposing every operation of the Greenwire Public API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-greenpeace.org-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const uuidSchema = z
  .string()
  .min(1)
  .describe("Canonical UUID of the resource, e.g. de305d54-75b4-431b-adb2-eb6b9e546014");

const domainSchema = z
  .string()
  .min(1)
  .describe("The site / country the resource belongs to, e.g. netherlands");

const limitSchema = z.string().min(1).optional().describe("The number of desired records");

const collectionSchema = z
  .object({
    domain: domainSchema,
    limit: limitSchema,
  })
  .strict();

const volunteerCollectionSchema = z
  .object({
    domain: domainSchema,
    limit: limitSchema,
    must_have_default_avatar: z
      .boolean()
      .optional()
      .describe("Filter on people that have the default avatar or not"),
  })
  .strict();

const itemSchema = z.object({ uuid: uuidSchema }).strict();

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
        "Return the upcoming events (start date >= today) for a domain as an array of Event objects (GET /events).",
      method: "GET",
      path: "/events",
      operationId: "get_events",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<CollectionResponse<Event>> =>
          client.getEvents({ domain: parsed.domain, limit: parsed.limit })
        ),
    },
    {
      name: "get_event",
      description: "Get one Event object by its UUID in the url path (GET /events/{UUID}).",
      method: "GET",
      path: "/events/{UUID}",
      operationId: "get_events_UUID",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ItemResponse<Event>> => client.getEvent(parsed.uuid)),
    },
    {
      name: "get_groups",
      description: "Gets an array of Group objects for a domain (GET /groups).",
      method: "GET",
      path: "/groups",
      operationId: "get_groups",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<CollectionResponse<Group>> =>
          client.getGroups({ domain: parsed.domain, limit: parsed.limit })
        ),
    },
    {
      name: "get_group",
      description: "Get one Group object by its UUID in the url path (GET /groups/{UUID}).",
      method: "GET",
      path: "/groups/{UUID}",
      operationId: "get_groups_UUID",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ItemResponse<Group>> => client.getGroup(parsed.uuid)),
    },
    {
      name: "get_volunteers",
      description:
        "Gets an array of Volunteer objects for a domain, optionally filtered on the default avatar (GET /volunteers).",
      method: "GET",
      path: "/volunteers",
      operationId: "get_volunteers",
      inputSchema: volunteerCollectionSchema,
      handler: (input) =>
        run(volunteerCollectionSchema, input, async (parsed): Promise<CollectionResponse<Volunteer>> =>
          client.getVolunteers({
            domain: parsed.domain,
            limit: parsed.limit,
            must_have_default_avatar: parsed.must_have_default_avatar,
          })
        ),
    },
    {
      name: "get_volunteer",
      description: "Get one specific Volunteer object by its UUID in the url path (GET /volunteers/{UUID}).",
      method: "GET",
      path: "/volunteers/{UUID}",
      operationId: "get_volunteers_UUID",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ItemResponse<Volunteer>> =>
          client.getVolunteer(parsed.uuid)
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
