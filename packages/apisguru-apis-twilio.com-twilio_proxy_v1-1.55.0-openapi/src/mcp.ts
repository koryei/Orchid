/**
 * Semantic MCP server for the Twilio Proxy API (v1, 1.55.0).
 *
 * Every OpenAPI operation is exposed as one MCP tool. Rows come from the
 * single route table in `./client`; each tool's Zod input schema is generated
 * from the row's path placeholders plus a small per-kind field map, so no
 * schema is written out by hand.
 *
 * Hostile input is bounded before it reaches Zod: path parameters are shape
 * and length checked plus traversal-checked, string fields are capped, object
 * shapes are strict, and validation issues are returned without echoing the
 * rejected value (no token leakage).
 */
import { z } from "zod";
import { ProxyClient, SDK_ENDPOINTS, type EndpointSpec } from "./client";
import {
  MAX_DEPTH,
  MAX_TEXT_LENGTH,
  assertSafeKey,
  assertSafePathValue,
  redactSecrets,
} from "./security";

const MAX_SID = 64;
const NO_CONTROL = /^[^\u0000-\u001f\u007f]*$/;
const SID_PATTERN = /^[A-Z]{2}[0-9A-Za-z]{32}$/;

/** Bounded string: the length cap is what defeats oversized payloads. */
function text(description: string): z.ZodString {
  return z.string().max(MAX_TEXT_LENGTH).describe(description);
}

/** Bounded string that also refuses CR/LF/NUL characters. */
function safeString(description: string): z.ZodString {
  return text(description).regex(NO_CONTROL, "contains control characters");
}

/**
 * Bounded path placeholder: shape pattern (when given), no control characters
 * and no traversal segment.
 */
function pathString(name: string, pattern?: RegExp): z.ZodTypeAny {
  const base = z
    .string()
    .max(MAX_SID)
    .regex(NO_CONTROL, "contains control characters");
  const shaped = pattern === undefined ? base : base.regex(pattern, `invalid ${name}`);
  return shaped
    .refine((value) => {
      try {
        assertSafePathValue(name, value);
        return true;
      } catch {
        return false;
      }
    }, `unsafe path parameter ${name}`)
    .describe(`Path parameter ${name}.`);
}

const sid = pathString("Sid", SID_PATTERN);

const PATH_FIELDS: Record<string, z.ZodTypeAny> = {
  ServiceSid: pathString("ServiceSid", SID_PATTERN),
  SessionSid: pathString("SessionSid", SID_PATTERN),
  ParticipantSid: pathString("ParticipantSid", SID_PATTERN),
  Sid: sid,
};

const PAGE_FIELDS = {
  pageSize: z.number().int().min(1).max(1000).describe("Records per page (default 50)."),
  page: z.number().int().min(0).describe("Page index, for client state."),
  pageToken: safeString("Page token provided by the API.").max(4096),
};

const BODY_FIELDS: Record<string, z.ZodTypeAny> = {
  UniqueName: safeString("Unique, PII-free name.").max(191),
  CallbackUrl: safeString("URL called when the interaction status changes.").max(2048),
  ChatInstanceSid: safeString("Chat Service Instance SID managed by Proxy.").max(MAX_SID),
  DefaultTtl: z.number().int().min(0).max(1_000_000).describe("Default Session TTL in seconds."),
  GeoMatchLevel: z.enum(["area-code", "overlay", "radius", "country"]),
  InterceptCallbackUrl: safeString("URL called on each interaction.").max(2048),
  NumberSelectionBehavior: z.enum(["avoid-sticky", "prefer-sticky"]),
  OutOfSessionCallbackUrl: safeString("URL called out of session.").max(2048),
  DateExpiry: safeString("ISO 8601 date when the Session expires.").max(64),
  Mode: z.enum(["message-only", "voice-only", "voice-and-message"]),
  Participants: z
    .array(z.record(z.string(), z.unknown()))
    .max(100)
    .describe("Participant objects to include."),
  Status: z.enum(["open", "in-progress", "closed", "failed", "unknown"]),
  Ttl: z.number().int().min(0).max(1_000_000).describe("Session TTL in seconds."),
  IsReserved: z.boolean().describe("Whether the number stays reserved."),
  PhoneNumber: safeString("Phone number in E.164 format.").max(32),
  Sid: safeString("SID of the Twilio resource to assign.").max(MAX_SID),
  Identifier: safeString("Phone number or channel identifier.").min(1).max(256),
  FriendlyName: safeString("Human readable name.").max(255),
  ProxyIdentifier: safeString("Proxy identifier to use.").max(64),
  ProxyIdentifierSid: safeString("Proxy identifier SID.").max(MAX_SID),
  Body: safeString("The message to send to the participant."),
  MediaUrl: z
    .array(safeString("Media URL.").max(2048))
    .max(20)
    .describe("Reserved; not currently supported."),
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
    shape[name] = PATH_FIELDS[name] ?? pathString(name);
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
      assertSafeKey(key);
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
  const inputSchema = z.object(shape).strict();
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
  client?: ProxyClient,
  secrets: readonly string[] = []
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  try {
    return await tool.handler(input, client);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
      throw new Error(redactSecrets(`Invalid input for ${name}: ${issues.join("; ")}`, secrets));
    }
    if (error instanceof Error && secrets.length > 0) {
      const safe = redactSecrets(error.message, secrets);
      if (safe !== error.message) {
        throw new Error(safe);
      }
    }
    throw error;
  }
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** The nesting bound applied to free-form inputs. */
export const MAX_INPUT_DEPTH = MAX_DEPTH;

/** The SID length ceiling enforced by the generated schemas. */
export const MAX_SID_LENGTH = MAX_SID;

/** The Twilio SID shape enforced on path placeholders. */
export const SID_SHAPE = SID_PATTERN;
