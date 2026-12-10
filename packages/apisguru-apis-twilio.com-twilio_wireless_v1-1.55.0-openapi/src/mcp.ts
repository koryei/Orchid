import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountUsageRecordList,
  type ClientOptions,
  type CommandList,
  type CommandResource,
  type DataSessionList,
  type RatePlanList,
  type RatePlanResource,
  type SimList,
  type SimResource,
  type SimUsageRecordList,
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

/** Semantic MCP server exposing every operation of the Wireless API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_wireless_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const callbackMethodSchema = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);
const commandModeSchema = z.enum(["text", "binary"]);
const commandStatusSchema = z.enum(["queued", "sent", "delivered", "received", "failed"]);
const commandDirectionSchema = z.enum(["from_sim", "to_sim"]);
const commandTransportSchema = z.enum(["sms", "ip"]);
const simStatusSchema = z.enum([
  "new",
  "ready",
  "active",
  "suspended",
  "deactivated",
  "canceled",
  "scheduled",
  "updating",
]);
const granularitySchema = z.enum(["hourly", "daily", "all"]);

const pageFields = {
  PageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page (default 50, max 1000)."),
  Page: z.number().int().min(0).optional().describe("The page index, for client state."),
  PageToken: z.string().optional().describe("The page token provided by the API."),
};

const sidPath = {
  Sid: z.string().min(1).describe("The SID (or unique name) of the resource."),
};

const commandSidPath = {
  Sid: z
    .string()
    .length(34)
    .regex(/^DC[0-9a-fA-F]{32}$/)
    .describe("The Command SID (34 characters, DC prefix)."),
};

const simSidPath = {
  SimSid: z.string().min(1).describe("The SID of the Sim resource."),
};

const listCommandSchema = z
  .object({
    Sim: z.string().optional().describe("The `sid` or `unique_name` of the Sim resource to read."),
    Status: commandStatusSchema.optional().describe("Only return Commands with this status."),
    Direction: commandDirectionSchema.optional().describe("Only return Commands with this direction."),
    Transport: commandTransportSchema.optional().describe("Only return Commands with this transport."),
    ...pageFields,
  })
  .strict();

const createCommandSchema = z
  .object({
    Command: z.string().min(1).describe("The message body of the Command."),
    CallbackMethod: callbackMethodSchema.optional().describe("HTTP method used to call `CallbackUrl`."),
    CallbackUrl: z.string().url().optional().describe("The URL called when the Command finishes sending."),
    CommandMode: commandModeSchema.optional().describe("The mode used to send the SMS message."),
    DeliveryReceiptRequested: z.boolean().optional().describe("Whether to request a delivery receipt."),
    IncludeSid: z.string().optional().describe("Whether to include the SID in the message body: none, start, end."),
    Sim: z.string().optional().describe("The `sid` or `unique_name` of the SIM to send the Command to."),
  })
  .strict();

const deleteCommandSchema = z.object({ ...commandSidPath }).strict();
const fetchCommandSchema = z.object({ ...commandSidPath }).strict();

const listRatePlanSchema = z.object({ ...pageFields }).strict();

const createRatePlanSchema = z
  .object({
    DataEnabled: z.boolean().optional().describe("Whether SIMs can use GPRS/3G/4G/LTE data connectivity."),
    DataLimit: z.number().int().optional().describe("Total monthly data usage in Megabytes on the home network."),
    DataMetering: z.string().optional().describe("The model used to meter data usage."),
    FriendlyName: z.string().optional().describe("A descriptive string for the resource."),
    InternationalRoaming: z
      .array(z.string())
      .optional()
      .describe("Services usable outside of the United States."),
    InternationalRoamingDataLimit: z
      .number()
      .int()
      .optional()
      .describe("Total monthly data usage in Megabytes while roaming abroad."),
    MessagingEnabled: z.boolean().optional().describe("Whether SIMs can send and receive SMS."),
    NationalRoamingDataLimit: z
      .number()
      .int()
      .optional()
      .describe("Total monthly data usage in Megabytes on non-home networks."),
    NationalRoamingEnabled: z.boolean().optional().describe("Whether SIMs can roam on non-home networks."),
    UniqueName: z.string().optional().describe("An application-defined unique identifier for the resource."),
    VoiceEnabled: z.boolean().optional().describe("Deprecated."),
  })
  .strict();

const deleteRatePlanSchema = z.object({ ...sidPath }).strict();
const fetchRatePlanSchema = z.object({ ...sidPath }).strict();

const updateRatePlanSchema = z
  .object({
    ...sidPath,
    FriendlyName: z.string().optional().describe("A descriptive string for the resource."),
    UniqueName: z.string().optional().describe("An application-defined unique identifier for the resource."),
  })
  .strict();

const listSimSchema = z
  .object({
    Status: simStatusSchema.optional().describe("Only return Sim resources with this status."),
    Iccid: z.string().optional().describe("Only return Sim resources with this ICCID."),
    RatePlan: z.string().optional().describe("The SID or unique name of a RatePlan resource."),
    EId: z.string().optional().describe("Deprecated."),
    SimRegistrationCode: z.string().optional().describe("Only return Sim resources with this registration code."),
    ...pageFields,
  })
  .strict();

const deleteSimSchema = z.object({ ...sidPath }).strict();
const fetchSimSchema = z.object({ ...sidPath }).strict();

const updateSimSchema = z
  .object({
    ...sidPath,
    AccountSid: z.string().optional().describe("The Account SID the Sim resource should belong to."),
    CallbackMethod: callbackMethodSchema.optional().describe("HTTP method used to call `CallbackUrl`."),
    CallbackUrl: z.string().url().optional().describe("The URL called when the SIM has finished updating."),
    CommandsCallbackMethod: callbackMethodSchema
      .optional()
      .describe("HTTP method used to call `CommandsCallbackUrl`."),
    CommandsCallbackUrl: z.string().url().optional().describe("The URL called when the SIM sends a Command."),
    FriendlyName: z.string().optional().describe("A descriptive string for the Sim resource."),
    RatePlan: z.string().optional().describe("The SID or unique name of the RatePlan to assign."),
    ResetStatus: z.enum(["resetting"]).optional().describe("Set to `resetting` to initiate a connectivity reset."),
    SmsFallbackMethod: callbackMethodSchema.optional().describe("HTTP method used to call `SmsFallbackUrl`."),
    SmsFallbackUrl: z.string().url().optional().describe("The URL called when an error occurs on `SmsUrl`."),
    SmsMethod: callbackMethodSchema.optional().describe("HTTP method used to call `SmsUrl`."),
    SmsUrl: z.string().url().optional().describe("The URL called for SMS messages that are not Commands."),
    Status: simStatusSchema.optional().describe("The new status of the Sim resource."),
    UniqueName: z.string().optional().describe("An application-defined unique identifier for the resource."),
    VoiceFallbackMethod: callbackMethodSchema.optional().describe("Deprecated."),
    VoiceFallbackUrl: z.string().url().optional().describe("Deprecated."),
    VoiceMethod: callbackMethodSchema.optional().describe("Deprecated."),
    VoiceUrl: z.string().url().optional().describe("Deprecated."),
  })
  .strict();

const listDataSessionSchema = z.object({ ...simSidPath, ...pageFields }).strict();

const listUsageRecordSchema = z
  .object({
    ...simSidPath,
    End: z.string().optional().describe("Only include usage that occurred on or before this date (ISO 8601)."),
    Start: z.string().optional().describe("Only include usage that occurred on or after this date (ISO 8601)."),
    Granularity: granularitySchema.optional().describe("How to summarize the usage by time."),
    ...pageFields,
  })
  .strict();

const listAccountUsageRecordSchema = z
  .object({
    End: z.string().optional().describe("Only include usage that occurred on or before this date (ISO 8601)."),
    Start: z.string().optional().describe("Only include usage that occurred on or after this date (ISO 8601)."),
    Granularity: granularitySchema.optional().describe("How to summarize the usage by time."),
    ...pageFields,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
      name: "list_command",
      description:
        "Retrieve a list of Commands from your account, optionally filtered by Sim, status, direction or transport (GET /v1/Commands).",
      method: "GET",
      path: "/v1/Commands",
      operationId: "ListCommand",
      inputSchema: listCommandSchema,
      handler: (input) =>
        run(listCommandSchema, input, async (parsed): Promise<CommandList> => client.listCommand(parsed)),
    },
    {
      name: "create_command",
      description:
        "Send a Command to a Sim; `Command` is required and callback, mode and Sim targeting are optional (POST /v1/Commands).",
      method: "POST",
      path: "/v1/Commands",
      operationId: "CreateCommand",
      inputSchema: createCommandSchema,
      handler: (input) =>
        run(createCommandSchema, input, async (parsed): Promise<CommandResource> => client.createCommand(parsed)),
    },
    {
      name: "delete_command",
      description: "Delete a Command instance from your account by its SID (DELETE /v1/Commands/{Sid}).",
      method: "DELETE",
      path: "/v1/Commands/{Sid}",
      operationId: "DeleteCommand",
      inputSchema: deleteCommandSchema,
      handler: (input) => run(deleteCommandSchema, input, async (parsed): Promise<void> => client.deleteCommand(parsed.Sid)),
    },
    {
      name: "fetch_command",
      description: "Fetch a single Command instance from your account by its SID (GET /v1/Commands/{Sid}).",
      method: "GET",
      path: "/v1/Commands/{Sid}",
      operationId: "FetchCommand",
      inputSchema: fetchCommandSchema,
      handler: (input) =>
        run(fetchCommandSchema, input, async (parsed): Promise<CommandResource> => client.fetchCommand(parsed.Sid)),
    },
    {
      name: "list_rate_plan",
      description: "List the RatePlans that describe SIM capabilities and restrictions (GET /v1/RatePlans).",
      method: "GET",
      path: "/v1/RatePlans",
      operationId: "ListRatePlan",
      inputSchema: listRatePlanSchema,
      handler: (input) =>
        run(listRatePlanSchema, input, async (parsed): Promise<RatePlanList> => client.listRatePlan(parsed)),
    },
    {
      name: "create_rate_plan",
      description:
        "Create a RatePlan controlling data, messaging and roaming capabilities of SIMs (POST /v1/RatePlans).",
      method: "POST",
      path: "/v1/RatePlans",
      operationId: "CreateRatePlan",
      inputSchema: createRatePlanSchema,
      handler: (input) =>
        run(
          createRatePlanSchema,
          input,
          async (parsed): Promise<RatePlanResource> => client.createRatePlan(parsed)
        ),
    },
    {
      name: "delete_rate_plan",
      description: "Delete a RatePlan by its SID (DELETE /v1/RatePlans/{Sid}).",
      method: "DELETE",
      path: "/v1/RatePlans/{Sid}",
      operationId: "DeleteRatePlan",
      inputSchema: deleteRatePlanSchema,
      handler: (input) =>
        run(deleteRatePlanSchema, input, async (parsed): Promise<void> => client.deleteRatePlan(parsed.Sid)),
    },
    {
      name: "fetch_rate_plan",
      description: "Fetch a single RatePlan by its SID (GET /v1/RatePlans/{Sid}).",
      method: "GET",
      path: "/v1/RatePlans/{Sid}",
      operationId: "FetchRatePlan",
      inputSchema: fetchRatePlanSchema,
      handler: (input) =>
        run(fetchRatePlanSchema, input, async (parsed): Promise<RatePlanResource> => client.fetchRatePlan(parsed.Sid)),
    },
    {
      name: "update_rate_plan",
      description: "Update the friendly name or unique name of a RatePlan (POST /v1/RatePlans/{Sid}).",
      method: "POST",
      path: "/v1/RatePlans/{Sid}",
      operationId: "UpdateRatePlan",
      inputSchema: updateRatePlanSchema,
      handler: (input) =>
        run(updateRatePlanSchema, input, async (parsed): Promise<RatePlanResource> => {
          const { Sid, ...rest } = parsed;
          return client.updateRatePlan(Sid, rest);
        }),
    },
    {
      name: "list_sim",
      description:
        "Retrieve a list of Sim resources on your Account filtered by status, ICCID, RatePlan or registration code (GET /v1/Sims).",
      method: "GET",
      path: "/v1/Sims",
      operationId: "ListSim",
      inputSchema: listSimSchema,
      handler: (input) => run(listSimSchema, input, async (parsed): Promise<SimList> => client.listSim(parsed)),
    },
    {
      name: "delete_sim",
      description: "Delete a Sim resource on your Account by SID or unique name (DELETE /v1/Sims/{Sid}).",
      method: "DELETE",
      path: "/v1/Sims/{Sid}",
      operationId: "DeleteSim",
      inputSchema: deleteSimSchema,
      handler: (input) =>
        run(deleteSimSchema, input, async (parsed): Promise<void> => client.deleteSim(parsed.Sid)),
    },
    {
      name: "fetch_sim",
      description: "Fetch a Sim resource on your Account by SID or unique name (GET /v1/Sims/{Sid}).",
      method: "GET",
      path: "/v1/Sims/{Sid}",
      operationId: "FetchSim",
      inputSchema: fetchSimSchema,
      handler: (input) =>
        run(fetchSimSchema, input, async (parsed): Promise<SimResource> => client.fetchSim(parsed.Sid)),
    },
    {
      name: "update_sim",
      description:
        "Update the given properties of a Sim resource: status, rate plan, callbacks, connectivity reset (POST /v1/Sims/{Sid}).",
      method: "POST",
      path: "/v1/Sims/{Sid}",
      operationId: "UpdateSim",
      inputSchema: updateSimSchema,
      handler: (input) =>
        run(updateSimSchema, input, async (parsed): Promise<SimResource> => {
          const { Sid, ...rest } = parsed;
          return client.updateSim(Sid, rest);
        }),
    },
    {
      name: "list_data_session",
      description: "List the data sessions recorded for a Sim (GET /v1/Sims/{SimSid}/DataSessions).",
      method: "GET",
      path: "/v1/Sims/{SimSid}/DataSessions",
      operationId: "ListDataSession",
      inputSchema: listDataSessionSchema,
      handler: (input) =>
        run(listDataSessionSchema, input, async (parsed): Promise<DataSessionList> => {
          const { SimSid, ...rest } = parsed;
          return client.listDataSession(SimSid, rest);
        }),
    },
    {
      name: "list_usage_record",
      description:
        "List usage records of a Sim over a date range summarized by granularity (GET /v1/Sims/{SimSid}/UsageRecords).",
      method: "GET",
      path: "/v1/Sims/{SimSid}/UsageRecords",
      operationId: "ListUsageRecord",
      inputSchema: listUsageRecordSchema,
      handler: (input) =>
        run(listUsageRecordSchema, input, async (parsed): Promise<SimUsageRecordList> => {
          const { SimSid, ...rest } = parsed;
          return client.listUsageRecord(SimSid, rest);
        }),
    },
    {
      name: "list_account_usage_record",
      description:
        "Aggregated usage information for all SIMs on an Account over a date range (GET /v1/UsageRecords).",
      method: "GET",
      path: "/v1/UsageRecords",
      operationId: "ListAccountUsageRecord",
      inputSchema: listAccountUsageRecordSchema,
      handler: (input) =>
        run(
          listAccountUsageRecordSchema,
          input,
          async (parsed): Promise<AccountUsageRecordList> => client.listAccountUsageRecord(parsed)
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
