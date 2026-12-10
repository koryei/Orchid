import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BlockBehavior,
  type CallControlUser,
  type CallReport,
  type ClientOptions,
  type Complaints,
  type Reputation,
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

/** Semantic MCP server exposing every operation of the Call Control API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-callcontrol.com-2015-11-01-swagger";
const SERVER_VERSION = "2015-11-01";

const phoneNumberSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9+][0-9+\-. ()]*$/, "must be a phone number")
  .describe("Phone number, e.g. 18008472911");

const complaintsSchema = z
  .object({
    phoneNumber: phoneNumberSchema,
  })
  .strict();

const getUserSchema = z
  .object({
    phoneNumber: phoneNumberSchema,
  })
  .strict();

const shouldBlockSchema = z
  .object({
    phoneNumber: phoneNumberSchema,
    userPhoneNumber: phoneNumberSchema.describe("Phone number of the user whose block rules apply"),
  })
  .strict();

const blockBehaviorSchema = z.enum(["allow", "voiceMail", "block"]);

const dayOfWeekSchema = z.enum([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

const quietHourSchema = z
  .object({
    DayOfWeekList: z.array(dayOfWeekSchema).optional(),
    DurationMin: z.number().int().optional(),
    StartHourLocal: z.number().int().min(0).max(23).optional(),
    StartMinLocal: z.number().int().min(0).max(59).optional(),
    TimeZoneName: z.string().optional(),
  })
  .strict();

const callerTypeSchema = z.enum([
  "Unknown",
  "Telemarketing",
  "Collection_Agency",
  "Political",
  "Surveyor",
  "Prank_Call",
  "Fund_Raiser",
  "Other_Commercial",
  "Scam",
  "VOIP",
  "Business",
  "Reminder_Notification_Call",
  "Junk_Fax",
  "Fax_Machine",
  "Spam_Text",
  "RoboCall",
  "NotSpam",
  "Callback",
]);

const userSchema = z
  .object({
    PhoneNumber: phoneNumberSchema,
    Age: z.number().int().optional(),
    BlackList: z.array(z.string().min(1)).optional(),
    BlockBehavior: blockBehaviorSchema.optional(),
    BreakThroughQhWithMultipleCalls: z.boolean().optional(),
    Email: z.string().optional(),
    FirstName: z.string().optional(),
    Gender: z.string().optional(),
    LastName: z.string().optional(),
    MiddleName: z.string().optional(),
    PhoneNumbeRegion: z.string().optional(),
    QuietHourList: z.array(quietHourSchema).optional(),
    Salutation: z.string().optional(),
    Suffix: z.string().optional(),
    UseCommunityBlacklist: z.boolean().optional(),
    WhiteList: z.array(z.string().min(1)).optional(),
    WhiteListBreaksQh: z.boolean().optional(),
  })
  .strict();

const upsertUserSchema = z
  .object({
    user: userSchema,
  })
  .strict();

const callReportSchema = z
  .object({
    PhoneNumber: phoneNumberSchema,
    CallTime: z.string().optional(),
    CallerType: callerTypeSchema.optional(),
    Comment: z.string().optional(),
    IpAddress: z.string().optional(),
    Latitude: z.number().optional(),
    Longitude: z.number().optional(),
    ReportedCallerId: z.string().optional(),
    ReportedCallerName: z.string().optional(),
    Reporter: z.string().optional(),
    UnwantedCall: z.boolean().optional(),
  })
  .strict();

const reportSchema = z
  .object({
    report: callReportSchema,
  })
  .strict();

const reputationSchema = z
  .object({
    phoneNumber: phoneNumberSchema,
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
      name: "get_complaints",
      description:
        "Community and government (FTC, FCC, IRS) complaint lookup by phone number: complaint totals by entity, reported caller name and extracted tags.",
      method: "GET",
      path: "/api/2015-11-01/Complaints/{phoneNumber}",
      operationId: "Complaints_Complaints",
      inputSchema: complaintsSchema,
      handler: (input) =>
        run(complaintsSchema, input, async (parsed): Promise<Complaints> =>
          client.getComplaints(parsed.phoneNumber)
        ),
    },
    {
      name: "get_enterprise_user",
      description:
        "Fetch the enterprise user record (white list, black list, quiet hours, block behavior) for a phone number.",
      method: "GET",
      path: "/api/2015-11-01/Enterprise/GetUser/{phoneNumber}",
      operationId: "EnterpriseApi_GetUser",
      inputSchema: getUserSchema,
      handler: (input) =>
        run(getUserSchema, input, async (parsed): Promise<CallControlUser> =>
          client.getUser(parsed.phoneNumber)
        ),
    },
    {
      name: "should_block",
      description:
        "Decide whether a call from a phone number should be allowed, sent to voicemail or blocked for a given user phone number.",
      method: "GET",
      path: "/api/2015-11-01/Enterprise/ShouldBlock/{phoneNumber}/{userPhoneNumber}",
      operationId: "EnterpriseApi_ShouldBlock",
      inputSchema: shouldBlockSchema,
      handler: (input) =>
        run(shouldBlockSchema, input, async (parsed): Promise<BlockBehavior> =>
          client.shouldBlock(parsed.phoneNumber, parsed.userPhoneNumber)
        ),
    },
    {
      name: "upsert_enterprise_user",
      description:
        "Insert or update every property of an enterprise user: phone number, white/black lists, quiet hours, community blacklist usage and quiet-hour breakthrough settings.",
      method: "POST",
      path: "/api/2015-11-01/Enterprise/UpsertUser",
      operationId: "EnterpriseApi_UpsertUser",
      inputSchema: upsertUserSchema,
      handler: (input) =>
        run(upsertUserSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          client.upsertUser(parsed.user as CallControlUser)
        ),
    },
    {
      name: "report_call",
      description:
        "Report an unwanted or spam call to improve the community blacklist algorithms: phone number, caller name, category, comment and unwanted flag.",
      method: "POST",
      path: "/api/2015-11-01/Report",
      operationId: "Reputation_Report",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<unknown> =>
          client.reportCall(parsed.report as CallReport)
        ),
    },
    {
      name: "get_reputation",
      description:
        "Premium reputation lookup for a phone number: spam flag, confidence score, call type, last complaint date and tags.",
      method: "GET",
      path: "/api/2015-11-01/Reputation/{phoneNumber}",
      operationId: "Reputation_Reputation",
      inputSchema: reputationSchema,
      handler: (input) =>
        run(reputationSchema, input, async (parsed): Promise<Reputation> =>
          client.getReputation(parsed.phoneNumber)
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
