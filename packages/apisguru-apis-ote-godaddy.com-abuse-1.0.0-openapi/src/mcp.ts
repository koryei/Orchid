import { z } from "zod";
import {
  ABUSE_TYPES,
  ApiError,
  OrchidClient,
  type AbuseTicket,
  type AbuseTicketCreate,
  type AbuseTicketId,
  type AbuseTicketList,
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

/** Semantic MCP server exposing every operation of the Abuse API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-abuse-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const abuseTypeSchema = z
  .enum(ABUSE_TYPES)
  .describe("The category of abuse, matching the API definitions exactly");

const isoDateTimeSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 datetime, e.g. 2024-01-31T12:00:00.000Z");

const ticketsQuerySchema = z
  .object({
    type: abuseTypeSchema.optional(),
    closed: z.boolean().optional().describe("Only return closed tickets (default false)"),
    sourceDomainOrIp: z
      .string()
      .min(1)
      .max(255)
      .optional()
      .describe("The domain name or ip address the abuse originated from"),
    target: z
      .string()
      .min(1)
      .max(255)
      .optional()
      .describe("The brand/company the abuse is targeting, e.g. a bank name"),
    createdStart: isoDateTimeSchema.optional(),
    createdEnd: isoDateTimeSchema.optional(),
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Number of abuse ticket numbers to return (max 100, default 100)"),
    offset: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("The earliest result set record number to pull abuse tickets for"),
  })
  .strict();

const ticketCreateSchema = z
  .object({
    info: z
      .string()
      .max(10_000)
      .optional()
      .describe("Additional information assisting the investigator, e.g. server logs or mail headers"),
    infoUrl: z.string().url().optional().describe("Reporter URL with additional information"),
    intentional: z
      .boolean()
      .optional()
      .describe("Do you believe this is intentional abuse by the domain holder?"),
    proxy: z
      .string()
      .max(1_000)
      .optional()
      .describe("Proxy information required to view the abuse, e.g. IP or country"),
    source: z
      .string()
      .min(1)
      .max(2_048)
      .optional()
      .describe("The URL or IP where live abuse content is located"),
    target: z.string().min(1).max(255).optional().describe("The brand/company the abuse targets"),
    type: abuseTypeSchema.optional(),
  })
  .strict();

const ticketInfoSchema = z
  .object({
    ticketId: z.string().min(1).max(255).describe("A unique abuse ticket identifier"),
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

function toCreateBody(parsed: z.infer<typeof ticketCreateSchema>): AbuseTicketCreate {
  return {
    info: parsed.info,
    infoUrl: parsed.infoUrl,
    intentional: parsed.intentional,
    proxy: parsed.proxy,
    source: parsed.source,
    target: parsed.target,
    type: parsed.type,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_abuse_tickets",
      description:
        "List all abuse ticket ids that match the reporter provided filters such as abuse type, source domain or IP, target brand, creation window and pagination (GET /v1/abuse/tickets).",
      method: "GET",
      path: "/v1/abuse/tickets",
      operationId: "getTickets",
      inputSchema: ticketsQuerySchema,
      handler: (input) =>
        run(ticketsQuerySchema, input, async (parsed): Promise<AbuseTicketList> =>
          client.getTickets({
            type: parsed.type,
            closed: parsed.closed,
            sourceDomainOrIp: parsed.sourceDomainOrIp,
            target: parsed.target,
            createdStart: parsed.createdStart,
            createdEnd: parsed.createdEnd,
            limit: parsed.limit,
            offset: parsed.offset,
          })
        ),
    },
    {
      name: "create_abuse_ticket",
      description:
        "Create a new abuse ticket for a miscategorized-free report: supply the abuse type, the source URL or IP, the targeted brand and optional evidence (POST /v1/abuse/tickets).",
      method: "POST",
      path: "/v1/abuse/tickets",
      operationId: "createTicket",
      inputSchema: ticketCreateSchema,
      handler: (input) =>
        run(ticketCreateSchema, input, async (parsed): Promise<AbuseTicketId> =>
          client.createTicket(toCreateBody(parsed))
        ),
    },
    {
      name: "get_abuse_ticket",
      description:
        "Return the abuse ticket data (reporter, domain/IP, type, target, source, open/closed state and timestamps) for a given ticket id (GET /v1/abuse/tickets/{ticketId}).",
      method: "GET",
      path: "/v1/abuse/tickets/{ticketId}",
      operationId: "getTicketInfo",
      inputSchema: ticketInfoSchema,
      handler: (input) =>
        run(ticketInfoSchema, input, async (parsed): Promise<AbuseTicket> =>
          client.getTicketInfo(parsed.ticketId)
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
