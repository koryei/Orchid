/**
 * Semantic MCP server for the Twilio Proxy API (v1, 1.55.0).
 *
 * Every OpenAPI operation is exposed as one MCP tool. Rows come from the
 * single route table in `./client`; each tool's Zod input schema is generated
 * from the row's path placeholders plus a small per-kind field map, so no
 * schema is written out by hand.
 */
import { z } from "zod";
import { ProxyClient, SDK_ENDPOINTS, type EndpointSpec } from "./client";

const sid = z.string().min(34).max(34).describe("Twilio resource SID.");

const PATH_FIELDS: Record<string, z.ZodTypeAny> = {
  ServiceSid: z.string().min(34).max(34).describe("SID of the parent Proxy Service (KS-prefixed)."),
  SessionSid: z.string().min(34).max(34).describe("SID of the parent Proxy Session (KC-prefixed)."),
  ParticipantSid: z
    .string()
    .min(34)
    .max(34)
    .describe("SID of the Proxy Participant (KP-prefixed)."),
  Sid: sid,
};

const PAGE_FIELDS = {
  pageSize: z.number().int().min(1).max(1000).describe("Records per page (default 50)."),
  page: z.number().int().min(0).describe("Page index, for client state."),
  pageToken: z.string().describe("Page token provided by the API."),
};

const BODY_FIELDS: Record<string, z.ZodTypeAny> = {
  UniqueName: z.string().max(191).describe("Unique, PII-free name."),
  CallbackUrl: z.string().describe("URL called when the interaction status changes."),
  ChatInstanceSid: z.string().describe("Chat Service Instance SID managed by Proxy."),
  DefaultTtl: z.number().int().describe("Default Session TTL in seconds."),
  GeoMatchLevel: z.enum(["area-code", "overlay", "radius", "country"]),
  InterceptCallbackUrl: z.string().describe("URL called on each interaction."),
  NumberSelectionBehavior: z.enum(["avoid-sticky", "prefer-sticky"]),
  OutOfSessionCallbackUrl: z.string().describe("URL called out of session."),
  DateExpiry: z.string().describe("ISO 8601 date when the Session expires."),
  Mode: z.enum(["message-only", "voice-only", "voice-and-message"]),
  Participants: z.array(z.unknown()).describe("Participant objects to include."),
  Status: z.enum(["open", "in-progress", "closed", "failed", "unknown"]),
  Ttl: z.number().int().describe("Session TTL in seconds."),
  IsReserved: z.boolean().describe("Whether the number stays reserved."),
  PhoneNumber: z.string().describe("Phone number in E.164 format."),
  Sid: z.string().describe("SID of the Twilio resource to assign."),
  Identifier: z.string().min(1).describe("Phone number or channel identifier."),
  FriendlyName: z.string().max(255),
  ProxyIdentifier: z.string(),
  ProxyIdentifierSid: z.string(),
  Body: z.string().describe("The message to send to the participant."),
  MediaUrl: z.array(z.string()).describe("Reserved; not currently supported."),
};

/** Body fields allowed for each operation id, in declaration order. */
const OPERATION_FIELDS: Record<string, string[]> = {
  CreateService: ["UniqueName", "CallbackUrl", "ChatInstanceSid", "DefaultTtl", "GeoMatchLevel", "InterceptCallbackUrl", "NumberSelectionBehavior", "OutOfSessionCallbackUrl"],
  UpdateService: ["UniqueName", "CallbackUrl", "ChatInstanceSid", "DefaultTtl", "GeoMatchLevel", "InterceptCallbackUrl", "NumberSelectionBehavior", "OutOfSessionCallbackUrl"],
  CreatePhoneNumber: ["IsReserved", "PhoneNumber", "Sid"],
  UpdatePhoneNumber: ["IsReserved"],
  CreateSession: ["DateExpiry", "Mode", "Participants", "Status", "Ttl", "UniqueName"],
  UpdateSession: ["DateExpiry", "Status", "Ttl"],
  CreateParticipant: ["Identifier", "FriendlyName", "ProxyIdentifier", "ProxyIdentifierSid"],
  CreateMessageInteraction: ["Body", "MediaUrl"],
  CreateShortCode: ["Sid"],
  UpdateShortCode: ["IsReserved"],
};

const REQUIRED_FIELDS: Record<string, string[]> = {
  CreateService: ["UniqueName"],
  CreateParticipant: ["Identifier"],
  CreateShortCode: ["Sid"],
};

/** Leading verb of an operation id mapped to a human description. */
const VERBS: Record<string, string> = {
  List: "Retrieve a list of",
  Create: "Create",
  Fetch: "Fetch",
  Update: "Update",
  Delete: "Delete",
};

function describe(row: EndpointSpec): string {
  const verb = row.operationId.replace(/^([A-Z][a-z]+).*$/, "$1");
  const noun = row.operationId.slice(verb.length).replace(/([a-z])([A-Z])/g, "$1 $2");
  return `${VERBS[verb] ?? verb} ${noun} for Twilio Proxy (${row.method} ${row.path}).`;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ProxyClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ProxyClient) => Promise<unknown>;
}

let sharedClient: ProxyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ProxyClient {
  if (sharedClient === null) {
    sharedClient = new ProxyClient();
  }
  return sharedClient;
}

function shapeOf(row: EndpointSpec): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of row.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = PATH_FIELDS[name] ?? sid;
  }
  if (row.operationId.startsWith("List")) {
    for (const [key, schema] of Object.entries(PAGE_FIELDS)) {
      shape[key] = schema.optional();
    }
  }
  const required = REQUIRED_FIELDS[row.operationId] ?? [];
  for (const field of OPERATION_FIELDS[row.operationId] ?? []) {
    const schema = BODY_FIELDS[field] ?? z.unknown();
    shape[field] = required.includes(field) ? schema : schema.optional();
  }
  return shape;
}

function handlerOf(
  row: EndpointSpec,
  shapeKeys: string[]
): (input: Record<string, unknown>, client: ProxyClient) => Promise<unknown> {
  const pathNames = [...row.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
  return (input, client) => {
    const args: unknown[] = pathNames.map((name) => input[name]);
    const rest: Record<string, unknown> = {};
    for (const key of shapeKeys) {
      if (!pathNames.includes(key) && input[key] !== undefined) {
        rest[key] = input[key];
      }
    }
    if (Object.keys(rest).length > 0) {
      args.push(rest);
    }
    return client.call(row.operationId, ...args);
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((row) => {
  const shape = shapeOf(row);
  const inputSchema = z.object(shape);
  const keys = Object.keys(shape);
  return {
    name: row.operationId,
    description: describe(row),
    method: row.method,
    path: row.path,
    inputSchema,
    handler: (input: unknown, client?: ProxyClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      return handlerOf(row, keys)(parsed, client ?? getSharedClient());
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: ProxyClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
