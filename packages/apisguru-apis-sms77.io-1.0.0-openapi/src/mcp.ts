import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyticsRow,
  type ClientOptions,
  type CnamResult,
  type FormatResult,
  type HlrResult,
  type HookCreated,
  type HooksResponse,
  type LookupResult,
  type MnpResult,
  type PricingResult,
  type SmsResponse,
  type ValidateForVoiceResult,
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

/** Semantic MCP server exposing every operation of the seven.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sms77.io-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const numberInput = z
  .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
  .describe("Phone number or list of phone numbers in international format");

const flag = z.union([z.literal(0), z.literal(1)]);

const analyticsSchema = z
  .object({
    start: z.string().optional().describe("Start date YYYY-MM-DD, defaults to 30 days ago"),
    end: z.string().optional().describe("End date YYYY-MM-DD, defaults to today"),
    label: z.string().optional().describe("Only data of this label"),
    subaccounts: z.string().optional().describe("Main account, all (sub-)accounts or specific subaccounts"),
    group_by: z
      .enum(["date", "label", "subaccount", "country"])
      .optional()
      .describe("Grouping of the returned data"),
  })
  .strict();

const balanceSchema = z.object({}).strict();

const contactsGetSchema = z
  .object({
    action: z.literal("read").describe("Action to execute"),
    json: flag.optional().describe("1 returns JSON, 0 returns semicolon separated CSV"),
  })
  .strict();

const contactsPostSchema = z
  .object({
    action: z.enum(["del", "write"]).describe("Action to execute"),
    json: flag.optional().describe("1 returns JSON, 0 returns plain text"),
    id: z.string().optional().describe("Contact ID for editing or deletion"),
    nick: z.string().optional().describe("Contact name"),
    empfaenger: z.string().optional().describe("Contact phone number"),
    email: z.string().optional().describe("Contact email address"),
  })
  .strict();

const hooksGetSchema = z
  .object({
    action: z.literal("read").describe("Action to execute"),
  })
  .strict();

const hooksPostSchema = z
  .object({
    action: z.enum(["subscribe", "unsubscribe"]).describe("Action to execute"),
    id: z.number().int().optional().describe("Webhook ID to unsubscribe"),
    target_url: z.string().optional().describe("Target URL of the webhook"),
    event_type: z.enum(["all", "sms_mo", "dlr", "voice_status"]).optional().describe("Event type to receive"),
    request_method: z.enum(["POST", "JSON", "GET"]).optional().describe("Delivery request method"),
  })
  .strict();

const lookupSchema = z
  .object({
    type: z.string().min(1).describe('Lookup type: "cnam", "format", "hlr" or "mnp"'),
    number: numberInput,
    json: z.string().optional().describe("Return JSON (not supported for type format)"),
  })
  .strict();

const numberSchema = z.object({ number: numberInput }).strict();

const lookupMnpSchema = z
  .object({
    number: numberInput,
    json: z.string().optional().describe("Return the response as JSON"),
  })
  .strict();

const pricingSchema = z
  .object({
    country: z.string().optional().describe("Country ISO code (de, fr, at); omit for all channels"),
    format: z.enum(["json", "csv"]).optional().describe("Response format, default json"),
  })
  .strict();

const smsSchema = z
  .object({
    text: z.string().min(1).describe("Text message to send"),
    to: z.string().min(1).describe("Recipient number or group name"),
    from: z.string().optional().describe("Custom sender name"),
    foreign_id: z.string().optional().describe("Identifier returned in callbacks"),
    label: z.string().optional().describe("Custom label"),
    udh: z.string().optional().describe("Custom User Data Header"),
    delay: z.string().optional().describe("Date/time for delayed dispatch"),
    debug: flag.optional().describe("Disable actual sending"),
    no_reload: flag.optional().describe("Allow duplicated messages within 180 seconds"),
    unicode: flag.optional().describe("Force unicode encoding"),
    flash: flag.optional().describe("Send as flash SMS"),
    utf8: flag.optional().describe("Force UTF-8 encoding"),
    details: flag.optional().describe("Attach message details to the response"),
    return_msg_id: flag.optional().describe("Attach the message ID to the second row"),
    json: flag.optional().describe("Return a detailed JSON response"),
    performance_tracking: flag.optional().describe("Enable performance tracking for found URLs"),
  })
  .strict();

const statusSchema = z
  .object({ msg_id: z.string().min(1).describe("ID of a previously sent SMS") })
  .strict();

const validateForVoiceSchema = z
  .object({
    number: z.string().min(1).describe("Recipient number, not a contact"),
    callback: z.string().url().optional().describe("Callback URL queried right after validation"),
  })
  .strict();

const voiceSchema = z
  .object({
    to: z.string().min(1).describe("Receiver number or contact name"),
    text: z.string().min(1).max(10_000).describe("Text converted to speech, plain text or XML"),
    xml: flag.optional().describe("1 when text is XML, 0 for plain text"),
    from: z.string().optional().describe("Verified sender"),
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
      name: "analytics",
      description: "Aggregated usage statistics (SMS, voice, lookup) for a date range from GET /analytics.",
      method: "GET",
      path: "/analytics",
      operationId: "Analytics",
      inputSchema: analyticsSchema,
      handler: (input) =>
        run(analyticsSchema, input, async (parsed): Promise<AnalyticsRow> => client.analytics(parsed)),
    },
    {
      name: "balance",
      description: "Retrieve the current account balance in EUR from GET /balance.",
      method: "GET",
      path: "/balance",
      operationId: "Balance",
      inputSchema: balanceSchema,
      handler: (input) => run(balanceSchema, input, async (): Promise<number> => client.balance()),
    },
    {
      name: "contacts_read",
      description: "Read stored contacts as JSON or semicolon separated CSV from GET /contacts.",
      method: "GET",
      path: "/contacts",
      operationId: "ContactsGet",
      inputSchema: contactsGetSchema,
      handler: (input) =>
        run(contactsGetSchema, input, async (parsed): Promise<string> => client.contactsGet(parsed)),
    },
    {
      name: "contacts_write",
      description: "Create, update or delete a contact via POST /contacts.",
      method: "POST",
      path: "/contacts",
      operationId: "ContactsPOST",
      inputSchema: contactsPostSchema,
      handler: (input) =>
        run(contactsPostSchema, input, async (parsed): Promise<string> => client.contactsPost(parsed)),
    },
    {
      name: "hooks_list",
      description: "List every registered webhook from GET /hooks.",
      method: "GET",
      path: "/hooks",
      operationId: "HooksGet",
      inputSchema: hooksGetSchema,
      handler: (input) =>
        run(hooksGetSchema, input, async (parsed): Promise<HooksResponse> => client.hooksGet(parsed)),
    },
    {
      name: "hooks_manage",
      description: "Subscribe or unsubscribe a webhook via POST /hooks.",
      method: "POST",
      path: "/hooks",
      operationId: "HooksPOST",
      inputSchema: hooksPostSchema,
      handler: (input) =>
        run(hooksPostSchema, input, async (parsed): Promise<HookCreated> => client.hooksPost(parsed)),
    },
    {
      name: "lookup",
      description: "Combined number intelligence (cnam, format, hlr or mnp) via POST /lookup.",
      method: "POST",
      path: "/lookup",
      operationId: "Lookup",
      inputSchema: lookupSchema,
      handler: (input) =>
        run(lookupSchema, input, async (parsed): Promise<LookupResult> => client.lookup(parsed)),
    },
    {
      name: "lookup_cnam",
      description: "Resolve the caller name for a phone number via POST /lookup/cnam.",
      method: "POST",
      path: "/lookup/cnam",
      operationId: "LookupCnam",
      inputSchema: numberSchema,
      handler: (input) =>
        run(numberSchema, input, async (parsed): Promise<CnamResult> => client.lookupCnam(parsed)),
    },
    {
      name: "lookup_format",
      description: "Normalize a phone number and detect its network type via POST /lookup/format.",
      method: "POST",
      path: "/lookup/format",
      operationId: "LookupFormat",
      inputSchema: numberSchema,
      handler: (input) =>
        run(numberSchema, input, async (parsed): Promise<FormatResult> => client.lookupFormat(parsed)),
    },
    {
      name: "lookup_hlr",
      description: "Query home location register data (reachability, porting) via POST /lookup/hlr.",
      method: "POST",
      path: "/lookup/hlr",
      operationId: "LookupHlr",
      inputSchema: numberSchema,
      handler: (input) =>
        run(numberSchema, input, async (parsed): Promise<HlrResult> => client.lookupHlr(parsed)),
    },
    {
      name: "lookup_mnp",
      description: "Check mobile number portability details via POST /lookup/mnp.",
      method: "POST",
      path: "/lookup/mnp",
      operationId: "LookupMnp",
      inputSchema: lookupMnpSchema,
      handler: (input) =>
        run(lookupMnpSchema, input, async (parsed): Promise<MnpResult> => client.lookupMnp(parsed)),
    },
    {
      name: "pricing",
      description: "Retrieve per network SMS pricing as JSON or CSV from GET /pricing.",
      method: "GET",
      path: "/pricing",
      operationId: "Pricing",
      inputSchema: pricingSchema,
      handler: (input) =>
        run(pricingSchema, input, async (parsed): Promise<PricingResult> => client.pricing(parsed)),
    },
    {
      name: "sms_send",
      description: "Send one or many SMS and return dispatch details from POST /sms.",
      method: "POST",
      path: "/sms",
      operationId: "Sms",
      inputSchema: smsSchema,
      handler: (input) => run(smsSchema, input, async (parsed): Promise<SmsResponse> => client.sms(parsed)),
    },
    {
      name: "status",
      description: "Retrieve the delivery status of a sent SMS by ID from GET /status.",
      method: "GET",
      path: "/status",
      operationId: "Status",
      inputSchema: statusSchema,
      handler: (input) => run(statusSchema, input, async (parsed): Promise<string> => client.status(parsed)),
    },
    {
      name: "validate_for_voice",
      description: "Validate a caller ID for the voice API via POST /validate_for_voice.",
      method: "POST",
      path: "/validate_for_voice",
      operationId: "ValidateForVoice",
      inputSchema: validateForVoiceSchema,
      handler: (input) =>
        run(
          validateForVoiceSchema,
          input,
          async (parsed): Promise<ValidateForVoiceResult> => client.validateForVoice(parsed)
        ),
    },
    {
      name: "voice_call",
      description: "Issue a voice call reading out text or XML via POST /voice.",
      method: "POST",
      path: "/voice",
      operationId: "Voice",
      inputSchema: voiceSchema,
      handler: (input) => run(voiceSchema, input, async (parsed): Promise<string> => client.voice(parsed)),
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
