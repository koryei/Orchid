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

/** Semantic MCP server exposing every operation of the Vonage Integration Suite API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vonage.com-vgis-1.0.1-openapi";
const SERVER_VERSION = "1.0.1";

const idField = z.string().min(1).describe("Unique resource identifier");

const idSchema = z.object({ id: idField }).strict();

const emptySchema = z.object({}).strict();

const directionField = z
  .string()
  .describe("Filter by direction, comma separated for multiple criteria (INBOUND, OUTBOUND)");
const callStatesField = z
  .string()
  .describe(
    "Filter by state, comma separated for multiple criteria (INITIALIZING, RINGING, ACTIVE, HELD, REMOTE_HELD)"
  );
const timeFields = {
  fromDate: z.number().int().optional().describe("Return records after this point in time (epoch millis)"),
  toDate: z.number().int().optional().describe("Return records before this point in time (epoch millis)"),
};

const listCallsSchema = z
  .object({
    ...timeFields,
    direction: directionField.optional(),
    states: callStatesField.optional(),
    offset: z.number().int().optional().describe("Page number of calls to return"),
    size: z.number().int().optional().describe("Amount of calls to return"),
    order: z.enum(["ASC", "DESC"]).optional().describe("Sort order"),
    sort: z.string().optional().describe("Property to sort calls by"),
  })
  .strict();

const callsCountSchema = z
  .object({
    ...timeFields,
    direction: directionField.optional(),
    states: callStatesField.optional(),
  })
  .strict();

const listEventsSchema = z
  .object({
    types: z.enum(["CALL"]).optional().describe("Record type"),
    ...timeFields,
    direction: directionField.optional(),
    states: z
      .string()
      .optional()
      .describe("Filter by state, comma separated for multiple criteria"),
    offset: z.number().int().optional().describe("Page number of events to return"),
    size: z.number().int().optional().describe("Amount of events to return"),
    order: z.enum(["ASC", "DESC"]).optional().describe("Sort order"),
    sort: z.string().optional().describe("Property to sort events by"),
  })
  .strict();

const eventsCountSchema = z
  .object({
    ...timeFields,
    direction: directionField.optional(),
    states: z
      .string()
      .optional()
      .describe("Filter by state, comma separated for multiple criteria"),
  })
  .strict();

const callCreateSchema = z
  .object({ phoneNumber: z.string().min(1).describe("Phone number to call") })
  .strict();

const callTransferSchema = z
  .object({ phoneNumber: z.string().min(1).describe("Phone number to transfer to") })
  .strict();

const webhookCreateSchema = z
  .object({
    events: z.array(z.enum(["CALL"])).optional().describe("Events to subscribe to"),
    metadataPolicy: z.enum(["NONE", "HEADER", "BODY"]).optional().describe("Metadata policy"),
    signingAlgo: z.enum(["HMAC_SHA256"]).optional().describe("Signing algorithm"),
    signingKey: z.string().optional().describe("Signing key"),
    url: z.string().url().optional().describe("Destination URL for events"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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
      name: "get_user",
      description: "User info: details of the authenticated user (GET /self).",
      method: "GET",
      path: "/self",
      operationId: "getUser",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getUser()),
    },
    {
      name: "get_account",
      description: "Account info: account of the authenticated user (GET /self/account).",
      method: "GET",
      path: "/self/account",
      operationId: "getAccount",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getAccount()),
    },
    {
      name: "list_calls",
      description: "List active calls with optional time, direction and state filters (GET /self/calls).",
      method: "GET",
      path: "/self/calls",
      operationId: "listCalls",
      inputSchema: listCallsSchema,
      handler: (input) => run(listCallsSchema, input, async (parsed) => client.listCalls(parsed)),
    },
    {
      name: "create_call",
      description: "Place a call to a phone number (POST /self/calls).",
      method: "POST",
      path: "/self/calls",
      operationId: "createCall",
      inputSchema: callCreateSchema,
      handler: (input) => run(callCreateSchema, input, async (parsed) => client.createCall(parsed)),
    },
    {
      name: "get_calls_count",
      description: "Count calls matching the filters (GET /self/calls/count).",
      method: "GET",
      path: "/self/calls/count",
      operationId: "getCallsCount",
      inputSchema: callsCountSchema,
      handler: (input) => run(callsCountSchema, input, async (parsed) => client.getCallsCount(parsed)),
    },
    {
      name: "destroy_call",
      description: "End a call by identifier (DELETE /self/calls/{id}).",
      method: "DELETE",
      path: "/self/calls/{id}",
      operationId: "destroyCall",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.destroyCall(parsed.id)),
    },
    {
      name: "get_call",
      description: "Get a call by identifier (GET /self/calls/{id}).",
      method: "GET",
      path: "/self/calls/{id}",
      operationId: "getRoles",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.getCall(parsed.id)),
    },
    {
      name: "call_answer",
      description: "Answer a call on supported devices (PUT /self/calls/{id}/answer).",
      method: "PUT",
      path: "/self/calls/{id}/answer",
      operationId: "callAnswer",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.callAnswer(parsed.id)),
    },
    {
      name: "call_unhold",
      description: "Take a call off hold (DELETE /self/calls/{id}/hold).",
      method: "DELETE",
      path: "/self/calls/{id}/hold",
      operationId: "callUnold",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.callUnhold(parsed.id)),
    },
    {
      name: "call_hold",
      description: "Put a call on hold (PUT /self/calls/{id}/hold).",
      method: "PUT",
      path: "/self/calls/{id}/hold",
      operationId: "callHold",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.callHold(parsed.id)),
    },
    {
      name: "call_transfer",
      description: "Transfer a call to another phone number (POST /self/calls/{id}/transfer).",
      method: "POST",
      path: "/self/calls/{id}/transfer",
      operationId: "callTransfer",
      inputSchema: z.object({ id: idField, phoneNumber: z.string().min(1) }).strict(),
      handler: (input) =>
        run(
          z.object({ id: idField, phoneNumber: z.string().min(1) }).strict(),
          input,
          async (parsed) => client.callTransfer(parsed.id, { phoneNumber: parsed.phoneNumber })
        ),
    },
    {
      name: "call_vm_transfer",
      description: "Send a call to voicemail (PUT /self/calls/{id}/vmtransfer).",
      method: "PUT",
      path: "/self/calls/{id}/vmtransfer",
      operationId: "callVMTransfer",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.callVmTransfer(parsed.id)),
    },
    {
      name: "list_events",
      description: "List call events with optional time, direction and state filters (GET /self/events).",
      method: "GET",
      path: "/self/events",
      operationId: "listEvents",
      inputSchema: listEventsSchema,
      handler: (input) => run(listEventsSchema, input, async (parsed) => client.listEvents(parsed)),
    },
    {
      name: "get_events_count",
      description: "Count events matching the filters (GET /self/events/count).",
      method: "GET",
      path: "/self/events/count",
      operationId: "getEventsCount",
      inputSchema: eventsCountSchema,
      handler: (input) => run(eventsCountSchema, input, async (parsed) => client.getEventsCount(parsed)),
    },
    {
      name: "get_event",
      description: "Get an event by identifier (GET /self/events/{id}).",
      method: "GET",
      path: "/self/events/{id}",
      operationId: "getEvent",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.getEvent(parsed.id)),
    },
    {
      name: "list_webhooks",
      description: "List webhook subscriptions (GET /self/webhooks).",
      method: "GET",
      path: "/self/webhooks",
      operationId: "listWebhooks",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listWebhooks()),
    },
    {
      name: "create_webhook",
      description: "Create a webhook subscription for call events (POST /self/webhooks).",
      method: "POST",
      path: "/self/webhooks",
      operationId: "createWebhook",
      inputSchema: webhookCreateSchema,
      handler: (input) => run(webhookCreateSchema, input, async (parsed) => client.createWebhook(parsed)),
    },
    {
      name: "destroy_webhook",
      description: "Remove a webhook subscription (DELETE /self/webhooks/{id}).",
      method: "DELETE",
      path: "/self/webhooks/{id}",
      operationId: "destroyWebhook",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.destroyWebhook(parsed.id)),
    },
    {
      name: "view_webhook",
      description: "Get webhook details (GET /self/webhooks/{id}).",
      method: "GET",
      path: "/self/webhooks/{id}",
      operationId: "viewWebhook",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.viewWebhook(parsed.id)),
    },
    {
      name: "renew_webhook",
      description: "Renew a webhook subscription (PUT /self/webhooks/{id}/renew).",
      method: "PUT",
      path: "/self/webhooks/{id}/renew",
      operationId: "renewWebhook",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.renewWebhook(parsed.id)),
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
