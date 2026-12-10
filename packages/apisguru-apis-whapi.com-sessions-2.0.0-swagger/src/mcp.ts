import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the William Hill Sessions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-whapi.com-sessions-2.0.0-swagger";
const SERVER_VERSION = "2.0.0";

const tgtSchema = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9-]{39,100}$/, "Ticket Granting Ticket obtained from a previous request");

const fieldList = z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]);

const commonShape = {
  apiKey: z.string().min(1).optional().describe("Per-call application key overriding the client key"),
  apiSecret: z.string().min(1).optional().describe("Per-call application secret overriding the client secret"),
  territory: z.enum(["COM", "ES", "IT"]).optional().describe("Territory from which the request originates"),
  languageAsPerTerritory: z
    .boolean()
    .optional()
    .describe("true (default) returns field names in the territory language, false returns English"),
  fields: fieldList.optional().describe("Absolute field list to return (comma separated)"),
  include: fieldList.optional().describe("Fields to include in addition to the default (comma separated)"),
  exclude: fieldList.optional().describe("Fields from the default to exclude (comma separated)"),
};

const loginSchema = z
  .object({
    username: z.string().min(5).max(15).describe("Customer username"),
    password: z.string().min(6).max(15).describe("Customer password"),
    extended: z
      .boolean()
      .optional()
      .describe("Issue a ticket valid for 60 days without expiring due to inactivity"),
    ...commonShape,
  })
  .strict();

const ticketSchema = z
  .object({
    tgt: tgtSchema.describe("Ticket Granting Ticket obtained from a previous request"),
    ...commonShape,
  })
  .strict();

const serviceTicketSchema = z
  .object({
    tgt: tgtSchema.describe("Ticket Granting Ticket obtained from a previous request"),
    target: z.string().min(1).describe("The target URL of the CAS enabled service to use the ticket with"),
    ...commonShape,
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
      name: "log_in",
      description:
        "Log a customer in and obtain an authentication ticket usable with the other William Hill APIs (POST /tickets).",
      method: "POST",
      path: "/tickets",
      operationId: "logIn",
      inputSchema: loginSchema,
      handler: (input) =>
        run(loginSchema, input, async (parsed) =>
          client.logIn(
            { username: parsed.username, password: parsed.password, extended: parsed.extended },
            {
              apiKey: parsed.apiKey,
              apiSecret: parsed.apiSecret,
              territory: parsed.territory,
              languageAsPerTerritory: parsed.languageAsPerTerritory,
              fields: parsed.fields,
              include: parsed.include,
              exclude: parsed.exclude,
            }
          )
        ),
    },
    {
      name: "log_out",
      description: "Log a customer out and invalidate the authentication ticket (DELETE /tickets/{tgt}).",
      method: "DELETE",
      path: "/tickets/{tgt}",
      operationId: "logOut",
      inputSchema: ticketSchema,
      handler: (input) =>
        run(ticketSchema, input, async (parsed) =>
          client.logOut(parsed.tgt, {
            apiKey: parsed.apiKey,
            apiSecret: parsed.apiSecret,
            territory: parsed.territory,
            languageAsPerTerritory: parsed.languageAsPerTerritory,
          })
        ),
    },
    {
      name: "validate_session",
      description: "Check the validity of a session ticket (GET /tickets/{tgt}).",
      method: "GET",
      path: "/tickets/{tgt}",
      operationId: "validateSession",
      inputSchema: ticketSchema,
      handler: (input) =>
        run(ticketSchema, input, async (parsed) =>
          client.validateSession(parsed.tgt, {
            apiKey: parsed.apiKey,
            apiSecret: parsed.apiSecret,
            territory: parsed.territory,
            languageAsPerTerritory: parsed.languageAsPerTerritory,
          })
        ),
    },
    {
      name: "get_service_ticket",
      description:
        "Obtain a one-time Service Ticket for another CAS enabled William Hill service (GET /tickets/{tgt}/serviceTicket).",
      method: "GET",
      path: "/tickets/{tgt}/serviceTicket",
      operationId: "getServiceTicket",
      inputSchema: serviceTicketSchema,
      handler: (input) =>
        run(serviceTicketSchema, input, async (parsed) =>
          client.getServiceTicket(parsed.tgt, parsed.target, {
            apiKey: parsed.apiKey,
            apiSecret: parsed.apiSecret,
            territory: parsed.territory,
            languageAsPerTerritory: parsed.languageAsPerTerritory,
            fields: parsed.fields,
            include: parsed.include,
            exclude: parsed.exclude,
          })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
