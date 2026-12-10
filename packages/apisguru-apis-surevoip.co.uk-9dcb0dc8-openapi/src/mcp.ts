import { z } from "zod";
import { ApiError, SureVoipClient, createClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of The SureVoIP RESTful API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-surevoip.co.uk-9dcb0dc8-openapi";
const SERVER_VERSION = "0.0.1";

const signalSchema = z
  .object({})
  .strict()
  .describe("No parameters required.");
const accountSchema = z
  .object({
    account: z.number().int().positive().describe("Account ID of the customer"),
  })
  .strict();
const announcementSchema = z
  .object({
    account: z.number().int().positive().describe("Account ID of the customer"),
    announcementId: z.string().min(1).describe("Announcement ID of the audio file"),
  })
  .strict();
const listResourcesSchema = z
  .object({
    hypermedia: z.enum(["yes", "no"]).optional().describe("Disable Hypermedia"),
    contentType: z
      .enum(["application/json", "text/html", "text/xml", "application/xml"])
      .optional()
      .describe("Requested content type"),
  })
  .strict();
const createAnnouncementSchema = z
  .object({
    description: z.string().optional().describe("Human readable description of the wav file"),
    file: z.string().optional().describe("Wav audio payload (10Mb limit, ending in .wav)"),
    filename: z.string().optional().describe("File name reported to the API, defaults to announcement.wav"),
  })
  .strict();
const validateCallSchema = z
  .object({
    validate: z
      .number()
      .int()
      .optional()
      .describe("Validate a phone number by calling it for one ring"),
  })
  .strict();
const playAudioSchema = z
  .object({
    announcement_id: z.string().min(1).describe("Id of an uploaded announcement audio file"),
  })
  .strict();
const createCallSchema = z
  .object({
    to: z.string().min(1).describe("The b leg of the call, i.e. the person you are calling"),
    from: z.string().min(1).describe("The a leg of the call, must answer before the b leg rings"),
    caller_id: z.string().min(1).describe("The caller ID to show the b leg"),
    announcement_at: z.string().optional().describe("Seconds into the call to play announcement_id"),
    announcement_id: z.string().optional().describe("Announcement to play at announcement_at"),
    hangup_announcement_id: z.string().optional().describe("Announcement played when hanging up"),
    hangup_at: z.string().optional().describe("Seconds from answer until the system hangs up"),
    options: z
      .object({
        a_leg_caller_id: z.string().optional().describe("Caller ID shown to the a leg"),
        a_leg_only: z.number().int().optional().describe("Only ring the from number"),
        cancel_key: z.number().int().optional().describe("Keypad digit that cancels the call"),
        connect_key: z.number().int().optional().describe("Keypad digit that connects the b leg"),
        play_audio: z.array(playAudioSchema).optional().describe("Audio played to the a leg"),
      })
      .strict()
      .optional()
      .describe("Dial-plan options"),
  })
  .strict();
const echoSchema = z
  .object({
    payload: z.unknown().describe("Any JSON payload echoed back by the API"),
  })
  .strict();
const chargeSchema = z
  .object({
    payload: z.unknown().describe("Charge document forwarded to the API"),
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (client: SureVoipClient, parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>, client: SureVoipClient): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, (parsed) => spec.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SureVoipClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "list_resources",
        description: "List global resources of the SureVoIP API from GET /.",
        method: "GET",
        path: "/",
        operationId: "listResources",
        schema: listResourcesSchema,
        execute: (c, p) => c.listResources(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_announcements",
        description: "List global announcement audio files from GET /announcements.",
        method: "GET",
        path: "/announcements",
        operationId: "listAnnouncements",
        schema: signalSchema,
        execute: (c) => c.listAnnouncements(),
      },
      client
    ),
    defineTool(
      {
        name: "create_announcement",
        description: "Upload a wav announcement audio file via POST /announcements (multipart/form-data).",
        method: "POST",
        path: "/announcements",
        operationId: "createAnnouncement",
        schema: createAnnouncementSchema,
        execute: (c, p) => c.createAnnouncement(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_areacodes",
        description: "List areacodes of numbers SureVoIP can supply from GET /areacodes.",
        method: "GET",
        path: "/areacodes",
        operationId: "listAreacodes",
        schema: signalSchema,
        execute: (c) => c.listAreacodes(),
      },
      client
    ),
    defineTool(
      {
        name: "get_billing",
        description: "List global billing detail and invoices from GET /billing.",
        method: "GET",
        path: "/billing",
        operationId: "getBilling",
        schema: signalSchema,
        execute: (c) => c.getBilling(),
      },
      client
    ),
    defineTool(
      {
        name: "list_calls",
        description: "List live calls or validate a phone number by calling it once from GET /calls.",
        method: "GET",
        path: "/calls",
        operationId: "listCalls",
        schema: validateCallSchema,
        execute: (c, p) => c.listCalls(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_call",
        description:
          "Create a phone call and optionally play announcement audio to the a leg or schedule a hangup via POST /calls.",
        method: "POST",
        path: "/calls",
        operationId: "createCall",
        schema: createCallSchema,
        execute: (c, p) => c.createCall(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_charges",
        description: "List charges from GET /charges.",
        method: "GET",
        path: "/charges",
        operationId: "listCharges",
        schema: signalSchema,
        execute: (c) => c.listCharges(),
      },
      client
    ),
    defineTool(
      {
        name: "create_charge",
        description: "Create a charge for a customer invoice via POST /charges.",
        method: "POST",
        path: "/charges",
        operationId: "createCharge",
        schema: chargeSchema,
        execute: (c, p) => c.createCharge(p.payload),
      },
      client
    ),
    defineTool(
      {
        name: "list_contacts",
        description: "List contacts from GET /contacts.",
        method: "GET",
        path: "/contacts",
        operationId: "listContacts",
        schema: signalSchema,
        execute: (c) => c.listContacts(),
      },
      client
    ),
    defineTool(
      {
        name: "list_customers",
        description: "List all customers or find your own account from GET /customers.",
        method: "GET",
        path: "/customers",
        operationId: "listCustomers",
        schema: signalSchema,
        execute: (c) => c.listCustomers(),
      },
      client
    ),
    defineTool(
      {
        name: "get_customer",
        description: "Represent one customer account from GET /customers/{account}.",
        method: "GET",
        path: "/customers/{account}",
        operationId: "getCustomer",
        schema: accountSchema,
        execute: (c, p) => c.getCustomer(p.account),
      },
      client
    ),
    defineTool(
      {
        name: "list_customer_announcements",
        description: "List a customer's announcement audio files from GET /customers/{account}/announcements.",
        method: "GET",
        path: "/customers/{account}/announcements",
        operationId: "listCustomerAnnouncements",
        schema: accountSchema,
        execute: (c, p) => c.listCustomerAnnouncements(p.account),
      },
      client
    ),
    defineTool(
      {
        name: "get_customer_announcement",
        description:
          "Represent one announcement audio file from GET /customers/{account}/announcements/{announcement_id}.",
        method: "GET",
        path: "/customers/{account}/announcements/{announcement_id}",
        operationId: "getCustomerAnnouncement",
        schema: announcementSchema,
        execute: (c, p) => c.getCustomerAnnouncement(p.account, p.announcementId),
      },
      client
    ),
    defineTool(
      {
        name: "delete_customer_announcement",
        description:
          "Delete an announcement audio file via DELETE /customers/{account}/announcements/{announcement_id}.",
        method: "DELETE",
        path: "/customers/{account}/announcements/{announcement_id}",
        operationId: "deleteCustomerAnnouncement",
        schema: announcementSchema,
        execute: (c, p) => c.deleteCustomerAnnouncement(p.account, p.announcementId),
      },
      client
    ),
    defineTool(
      {
        name: "list_faxes",
        description: "List global ongoing faxes from GET /faxes.",
        method: "GET",
        path: "/faxes",
        operationId: "listFaxes",
        schema: signalSchema,
        execute: (c) => c.listFaxes(),
      },
      client
    ),
    defineTool(
      {
        name: "list_hosted",
        description: "List Hosted VoIP domains from GET /hosted.",
        method: "GET",
        path: "/hosted",
        operationId: "listHosted",
        schema: signalSchema,
        execute: (c) => c.listHosted(),
      },
      client
    ),
    defineTool(
      {
        name: "get_ip_address",
        description: "Return the IP address this API request originated from via GET /ip-address.",
        method: "GET",
        path: "/ip-address",
        operationId: "getIpAddress",
        schema: signalSchema,
        execute: (c) => c.getIpAddress(),
      },
      client
    ),
    defineTool(
      {
        name: "get_support_ip_address",
        description: "Return the originating IP address via GET /support/ip-address.",
        method: "GET",
        path: "/support/ip-address",
        operationId: "getSupportIpAddress",
        schema: signalSchema,
        execute: (c) => c.getSupportIpAddress(),
      },
      client
    ),
    defineTool(
      {
        name: "list_mobile",
        description: "List mobile accounts and SIMs from GET /mobile.",
        method: "GET",
        path: "/mobile",
        operationId: "listMobile",
        schema: signalSchema,
        execute: (c) => c.listMobile(),
      },
      client
    ),
    defineTool(
      {
        name: "list_numbers",
        description: "List available SureVoIP Ofcom number allocations for purchase from GET /numbers.",
        method: "GET",
        path: "/numbers",
        operationId: "listNumbers",
        schema: signalSchema,
        execute: (c) => c.listNumbers(),
      },
      client
    ),
    defineTool(
      {
        name: "list_number_areacodes",
        description: "Search available numbers by areacode from GET /numbers/areacodes.",
        method: "GET",
        path: "/numbers/areacodes",
        operationId: "listNumberAreacodes",
        schema: signalSchema,
        execute: (c) => c.listNumberAreacodes(),
      },
      client
    ),
    defineTool(
      {
        name: "list_partners",
        description: "List SureVoIP Partner accounts from GET /partners.",
        method: "GET",
        path: "/partners",
        operationId: "listPartners",
        schema: signalSchema,
        execute: (c) => c.listPartners(),
      },
      client
    ),
    defineTool(
      {
        name: "list_porting",
        description: "List ported numbers from GET /porting.",
        method: "GET",
        path: "/porting",
        operationId: "listPorting",
        schema: signalSchema,
        execute: (c) => c.listPorting(),
      },
      client
    ),
    defineTool(
      {
        name: "get_service_status",
        description: "List all service status messages from GET /service-status.",
        method: "GET",
        path: "/service-status",
        operationId: "getServiceStatus",
        schema: signalSchema,
        execute: (c) => c.getServiceStatus(),
      },
      client
    ),
    defineTool(
      {
        name: "get_support_service_status",
        description: "List all service status messages from GET /support/service-status.",
        method: "GET",
        path: "/support/service-status",
        operationId: "getSupportServiceStatus",
        schema: signalSchema,
        execute: (c) => c.getSupportServiceStatus(),
      },
      client
    ),
    defineTool(
      {
        name: "list_sip",
        description: "List all SIP accounts from GET /sip.",
        method: "GET",
        path: "/sip",
        operationId: "listSip",
        schema: signalSchema,
        execute: (c) => c.listSip(),
      },
      client
    ),
    defineTool(
      {
        name: "list_sms",
        description: "List SMS messages from GET /sms.",
        method: "GET",
        path: "/sms",
        operationId: "listSms",
        schema: signalSchema,
        execute: (c) => c.listSms(),
      },
      client
    ),
    defineTool(
      {
        name: "echo",
        description: "Return your posted data for testing via POST /support/echo.",
        method: "POST",
        path: "/support/echo",
        operationId: "echo",
        schema: echoSchema,
        execute: (c, p) => c.echo(p.payload),
      },
      client
    ),
    defineTool(
      {
        name: "list_topups",
        description: "List all account credit topups from GET /topups.",
        method: "GET",
        path: "/topups",
        operationId: "listTopups",
        schema: signalSchema,
        execute: (c) => c.listTopups(),
      },
      client
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SureVoipClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(createClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(createClient());

export type { ClientOptions };
