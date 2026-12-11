import { z } from "zod";
import { ApiError, OrchidClient, ROUTES, type JsonValue } from "./client";
import { assertSafeStructure, MAX_INPUT_DEPTH } from "./guards";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Postmark server API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-postmarkapp.com-server-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";
const PARAM = /\{([^}]+)\}/g;

/** Recursive JSON value schema shared by the free-form request bodies. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const trackLinksSchema = z.enum(["None", "HtmlAndText", "HtmlOnly", "TextOnly"]);

const bounceTypeSchema = z.enum([
  "HardBounce",
  "Transient",
  "Unsubscribe",
  "Subscribe",
  "AutoResponder",
  "AddressChange",
  "DnsError",
  "SpamNotification",
  "OpenRelayTest",
  "Unknown",
  "SoftBounce",
  "VirusNotification",
  "MailFrontier Matador.",
  "BadEmailAddress",
  "SpamComplaint",
  "ManuallyDeactivated",
  "Unconfirmed",
  "Blocked",
  "SMTPApiError",
  "InboundError",
  "DMARCPolicy",
  "TemplateRenderingFailed",
]);

const serverColorSchema = z.enum(["purple", "blue", "turqoise", "green", "red", "yellow", "grey"]);

const headerSchema = z
  .object({
    Name: z.string().describe("The header name."),
    Value: z.string().describe("The header value."),
  })
  .strict();

const attachmentSchema = z
  .object({
    Name: z.string().describe("Attachment file name."),
    Content: z.string().describe("Base64 encoded attachment content."),
    ContentType: z.string().optional().describe("MIME type of the attachment."),
    ContentID: z.string().optional().describe("Content-ID for inline attachments."),
  })
  .strict();

const sendEmailBody = z
  .object({
    From: z.string().describe("Sender address, must be a confirmed Sender Signature."),
    To: z.string().describe("Recipient address(es), comma separated, max 50."),
    Subject: z.string().optional(),
    HtmlBody: z.string().optional(),
    TextBody: z.string().optional(),
    Cc: z.string().optional(),
    Bcc: z.string().optional(),
    ReplyTo: z.string().optional(),
    Tag: z.string().optional(),
    TrackOpens: z.boolean().optional(),
    TrackLinks: trackLinksSchema.optional(),
    Headers: z.array(headerSchema).optional(),
    Attachments: z.array(attachmentSchema).optional(),
  })
  .strict();

const emailWithTemplateBody = z
  .object({
    TemplateId: z.number().int().optional().describe("Required if TemplateAlias is not specified."),
    TemplateAlias: z.string().optional().describe("Required if TemplateId is not specified."),
    TemplateModel: z.record(jsonValue).describe("Model used to render the template."),
    To: z.string(),
    From: z.string(),
    Cc: z.string().optional(),
    Bcc: z.string().optional(),
    ReplyTo: z.string().optional(),
    Tag: z.string().optional(),
    TrackOpens: z.boolean().optional(),
    TrackLinks: trackLinksSchema.optional(),
    InlineCss: z.boolean().optional(),
    Headers: z.array(headerSchema).optional(),
    Attachments: z.array(attachmentSchema).optional(),
  })
  .strict();

const templateRequestSchema = z
  .object({
    Name: z.string().optional(),
    Subject: z.string().optional(),
    HtmlBody: z.string().optional(),
    TextBody: z.string().optional(),
    Alias: z.string().optional(),
  })
  .strict();

const templateValidationSchema = z
  .object({
    Subject: z.string().optional(),
    HtmlBody: z.string().optional(),
    TextBody: z.string().optional(),
    TestRenderModel: z.record(jsonValue).optional(),
    InlineCssForHtmlTestRender: z.boolean().optional(),
  })
  .strict();

const serverConfigurationEditSchema = z
  .object({
    Name: z.string().optional(),
    Color: serverColorSchema.optional(),
    SmtpApiActivated: z.boolean().optional(),
    RawEmailEnabled: z.boolean().optional(),
    DeliveryHookUrl: z.string().optional(),
    InboundHookUrl: z.string().optional(),
    BounceHookUrl: z.string().optional(),
    OpenHookUrl: z.string().optional(),
    ClickHookUrl: z.string().optional(),
    PostFirstOpenOnly: z.boolean().optional(),
    TrackOpens: z.boolean().optional(),
    TrackLinks: trackLinksSchema.optional(),
    InboundDomain: z.string().optional(),
    InboundSpamThreshold: z.number().int().optional(),
  })
  .strict();

const statsRange = {
  tag: z.string().optional().describe("Filter by tag."),
  fromdate: z.string().optional().describe("Start date, e.g. 2014-01-01."),
  todate: z.string().optional().describe("End date, e.g. 2014-02-01."),
};

const page = {
  count: z.number().int().min(0).describe("Number of records to return."),
  offset: z.number().int().min(0).describe("Number of records to skip."),
};

const pageSchema = z.object(page).strict();

const bounceIdSchema = z.object({ bounceid: z.number().int().describe("The bounce ID.") }).strict();

const templateKeySchema = z
  .object({ templateIdOrAlias: z.string().min(1).describe("Template ID or alias.") })
  .strict();

const inboundQuerySchema = z
  .object({
    ...page,
    recipient: z.string().optional(),
    fromemail: z.string().optional(),
    subject: z.string().optional(),
    mailboxhash: z.string().optional(),
    tag: z.string().optional(),
    status: z.enum(["blocked", "processed", "queued", "failed", "scheduled"]).optional(),
    todate: z.string().optional(),
    fromdate: z.string().optional(),
  })
  .strict();

const outboundQuerySchema = z
  .object({
    ...page,
    recipient: z.string().optional(),
    fromemail: z.string().optional(),
    tag: z.string().optional(),
    status: z.enum(["queued", "sent"]).optional(),
    todate: z.string().optional(),
    fromdate: z.string().optional(),
  })
  .strict();

const eventSearchSchema = z
  .object({
    ...page,
    recipient: z.string().optional(),
    tag: z.string().optional(),
    client_name: z.string().optional(),
    client_company: z.string().optional(),
    client_family: z.string().optional(),
    os_name: z.string().optional(),
    os_family: z.string().optional(),
    os_company: z.string().optional(),
    platform: z.string().optional(),
    country: z.string().optional(),
    region: z.string().optional(),
    city: z.string().optional(),
  })
  .strict();

/**
 * Parse untrusted tool input: structural guards (prototype pollution keys and
 * nesting depth) run first, so a hostile payload is refused before the
 * recursive Zod schema ever walks it.
 */
export function parseToolInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  assertSafeStructure(input);
  return schema.parse(input) as z.infer<S>;
}

/** Maximum nesting depth accepted by {@link parseToolInput}. */
export const MAX_TOOL_INPUT_DEPTH = MAX_INPUT_DEPTH;

/** Hand-written schemas for the operations whose input shape matters most. */
const SCHEMA_OVERRIDES: Readonly<Record<string, z.ZodTypeAny>> = {
  getBounces: z
    .object({
      ...page,
      type: bounceTypeSchema.optional().describe("Filter by bounce type."),
      inactive: z.boolean().optional().describe("Filter by deactivated addresses."),
      emailFilter: z.string().optional().describe("Filter by email address."),
      messageID: z.string().optional().describe("Filter by message ID."),
      tag: z.string().optional(),
      todate: z.string().optional(),
      fromdate: z.string().optional(),
    })
    .strict(),
  sendEmail: z.object({ body: sendEmailBody }).strict(),
  sendEmailBatch: z.object({ body: z.array(sendEmailBody).min(1) }).strict(),
  sendEmailWithTemplate: z.object({ body: emailWithTemplateBody }).strict(),
  sendEmailBatchWithTemplates: z
    .object({ body: z.object({ Messages: z.array(emailWithTemplateBody).min(1) }).strict() })
    .strict(),
  testTemplateContent: z.object({ body: templateValidationSchema }).strict(),
  editCurrentServerConfiguration: z.object({ body: serverConfigurationEditSchema }).strict(),
  createTemplate: z.object({ body: templateRequestSchema }).strict(),
  updateTemplate: z.object({ templateIdOrAlias: z.string().min(1), body: templateRequestSchema }).strict(),
  getSingleBounce: bounceIdSchema,
  activateBounce: bounceIdSchema,
  getBounceDump: bounceIdSchema,
  getSingleTemplate: templateKeySchema,
  deleteTemplate: templateKeySchema,
  deleteInboundRule: z.object({ triggerid: z.number().int().describe("Inbound rule ID.") }).strict(),
  searchInboundMessages: inboundQuerySchema,
  searchOutboundMessages: outboundQuerySchema,
  searchClicksForOutboundMessages: eventSearchSchema,
  searchOpensForOutboundMessages: eventSearchSchema,
  createInboundRule: z.object({ body: z.object({ Rule: z.string().min(1) }).strict() }).strict(),
};

/** Route flag of an endpoint row: `Q` query, `B` body, `-` neither. */
function flagOf(row: string): string {
  return row.split(" ")[2] ?? "-";
}

/** `getDeliveryStats` becomes `get_delivery_stats`. */
function toolName(operationId: string): string {
  return operationId.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`).replace(/^_/, "");
}

/**
 * Build a tool schema from the route itself: one required string per path
 * parameter, pagination for query endpoints, a JSON body for body endpoints.
 * {@link SCHEMA_OVERRIDES} replaces it where the API needs a richer shape.
 */
function schemaFor(path: string, flag: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(PARAM)) {
    shape[match[1] ?? ""] = z.string().min(1).describe("Path parameter.");
  }
  if (flag === "Q") {
    Object.assign(shape, path.startsWith("/stats") ? statsRange : page);
  } else if (flag === "B") {
    shape["body"] = jsonValue.describe("JSON request body.");
  }
  return z.object(shape).strict();
}

/** Positional arguments of a generated operation method. */
function callArgs(path: string, flag: string, input: Record<string, unknown>): unknown[] {
  const names = [...path.matchAll(PARAM)].map((match) => match[1] ?? "");
  const args: unknown[] = names.map((name) => input[name]);
  if (flag === "Q") {
    const query: Record<string, unknown> = { ...input };
    for (const name of names) {
      delete query[name];
    }
    args.push(query);
  } else if (flag === "B") {
    args.push(input["body"]);
  }
  return args;
}

/** Operations whose MCP input is flatter than the SDK method signature. */
const INVOKE_OVERRIDES: Readonly<
  Record<string, (client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>>
> = {
  getClicksForSingleOutboundMessage: (client, input) =>
    client.getClicksForSingleOutboundMessage(String(input["messageid"]), {
      count: Number(input["count"]),
      offset: Number(input["offset"]),
    }),
  getOpensForSingleOutboundMessage: (client, input) =>
    client.getOpensForSingleOutboundMessage(String(input["messageid"]), {
      count: Number(input["count"]),
      offset: Number(input["offset"]),
    }),
};

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly invoke: (client: OrchidClient, input: unknown) => Promise<unknown>;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = ROUTES.map((row) => {
  const [method = "", path = "", , operationId = ""] = row.split(" ");
  const flag = flagOf(row);
  const inputSchema = SCHEMA_OVERRIDES[operationId] ?? schemaFor(path, flag);
  return {
    name: toolName(operationId),
    description: `${method} ${path} (${operationId}).`,
    method,
    path,
    operationId,
    inputSchema,
    invoke: (client: OrchidClient, input: unknown): Promise<unknown> => {
      const parsed = parseToolInput(inputSchema, input) as Record<string, unknown>;
      const override = INVOKE_OVERRIDES[operationId];
      if (override) {
        return override(client, parsed);
      }
      const target = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
      const call = target[operationId];
      if (!call) {
        throw new Error(`Unknown operation: ${operationId}`);
      }
      return call.apply(client, callArgs(path, flag, parsed));
    },
  };
});

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: ${message}` }], isError: true };
  }
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${issues.join("; ")}` }], isError: true };
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        return textResult(await definition.invoke(client, input));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
