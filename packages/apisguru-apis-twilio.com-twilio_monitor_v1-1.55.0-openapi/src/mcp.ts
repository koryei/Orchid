/**
 * Semantic MCP (Model Context Protocol) server surface for the Twilio Monitor API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link MonitorClient}.
 */
import { z } from "zod";
import { MonitorClient, type ListAlertParams, type ListEventParams } from "./client";

/** A single MCP tool exposing one monitoring operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: MonitorClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: MonitorClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: MonitorClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const alertSid = z
  .string()
  .length(34)
  .regex(/^NO[0-9a-fA-F]{32}$/, "must match ^NO[0-9a-fA-F]{32}$")
  .describe("The SID of the Alert resource to fetch (NO + 32 hex characters)");

const eventSid = z
  .string()
  .length(34)
  .regex(/^AE[0-9a-fA-F]{32}$/, "must match ^AE[0-9a-fA-F]{32}$")
  .describe("The SID of the Event resource to fetch (AE + 32 hex characters)");

const actorSid = z
  .string()
  .length(34)
  .regex(/^US[0-9a-fA-F]{32}$/, "must match ^US[0-9a-fA-F]{32}$")
  .describe("Only include events initiated by this Actor SID");

const resourceSid = z
  .string()
  .length(34)
  .regex(/^[a-zA-Z]{2}[0-9a-fA-F]{32}$/, "must match ^[a-zA-Z]{2}[0-9a-fA-F]{32}$")
  .describe("Only include events that refer to this resource SID");

const pageSize = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("How many resources to return in each list page (default 50, maximum 1000)");

const page = z.number().int().min(0).describe("The page index, for client state");

const pageToken = z.string().describe("The page token, provided by the API");

const startDate = z.string().describe("Only include records that occurred on or after this GMT date/time");

const endDate = z.string().describe("Only include records that occurred on or before this GMT date/time");

const listAlertSchema = z
  .object({
    LogLevel: z.string().describe("Only show alerts for this log-level: error, warning, notice or debug"),
    StartDate: startDate.optional(),
    EndDate: endDate.optional(),
    PageSize: pageSize.optional(),
    Page: page.optional(),
    PageToken: pageToken.optional(),
  })
  .strict();

const listEventSchema = z
  .object({
    ActorSid: actorSid.optional(),
    EventType: z.string().describe("Only include events of this event type"),
    ResourceSid: resourceSid.optional(),
    SourceIpAddress: z.string().describe("Only include events that originated from this IP address"),
    StartDate: startDate.optional(),
    EndDate: endDate.optional(),
    PageSize: pageSize.optional(),
    Page: page.optional(),
    PageToken: pageToken.optional(),
  })
  .strict();

const fetchAlertSchema = z.object({ Sid: alertSid }).strict();

const fetchEventSchema = z.object({ Sid: eventSid }).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_alert",
    description:
      "Lists debugger alerts for the account, optionally filtered by log level and date range, with Twilio pagination.",
    method: "GET",
    path: "/v1/Alerts",
    inputSchema: listAlertSchema,
    handler: (input, client) => client.listAlerts(input as ListAlertParams),
  }),
  defineTool({
    name: "fetch_alert",
    description:
      "Fetches a single debugger alert by SID, including the request and response diagnostics captured for it.",
    method: "GET",
    path: "/v1/Alerts/{Sid}",
    inputSchema: fetchAlertSchema,
    handler: (input, client) => client.fetchAlert(input.Sid),
  }),
  defineTool({
    name: "list_event",
    description:
      "Returns a list of debugger events in the account, sorted by event date, filterable by actor, event type, resource and source IP.",
    method: "GET",
    path: "/v1/Events",
    inputSchema: listEventSchema,
    handler: (input, client) => client.listEvents(input as ListEventParams),
  }),
  defineTool({
    name: "fetch_event",
    description: "Fetches a single debugger event by SID.",
    method: "GET",
    path: "/v1/Events/{Sid}",
    inputSchema: fetchEventSchema,
    handler: (input, client) => client.fetchEvent(input.Sid),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: MonitorClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
