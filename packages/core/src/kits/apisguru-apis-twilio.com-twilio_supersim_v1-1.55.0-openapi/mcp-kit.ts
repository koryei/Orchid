/**
 * Table-driven MCP surface for the Twilio Super SIM API.
 *
 * Each OpenAPI operation becomes one semantic tool whose strict Zod input
 * schema is generated from the operation's path parameters plus a table of
 * accepted fields, so no schema is typed out by hand.
 */
import { z } from "zod";
import { ApiError } from "./engine";
import { CONTROL } from "./guards";
import { camel, pathParams, snake, type EndpointSpec } from "./names";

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

/** Listing entry returned by `McpServer.listTools`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Maximum object/array nesting accepted from an MCP client. */
export const MAX_INPUT_DEPTH = 8;
/** Maximum number of values accepted in a single MCP tool input. */
export const MAX_INPUT_NODES = 5_000;
/** Maximum length of a single string accepted from an MCP client. */
export const MAX_INPUT_STRING = 8_192;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Reject hostile MCP payloads before they reach a Zod schema: prototype
 * pollution keys, oversized strings, excessive node counts and deep nesting
 * (which would otherwise make validation recursive and expensive).
 */
export function inspectPayload(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) {
      continue;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Payload rejected: too many values");
    }
    if (next.depth > MAX_INPUT_DEPTH) {
      throw new Error("Payload rejected: nesting too deep");
    }
    const value = next.value;
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) {
        throw new Error("Payload rejected: string too long");
      }
      if (CONTROL.test(value)) {
        throw new Error("Payload rejected: control characters");
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: next.depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const key of Object.keys(value)) {
        if (DANGEROUS_KEYS.has(key)) {
          throw new Error(`Payload rejected: unsafe key ${key}`);
        }
        stack.push({ value: (value as Record<string, unknown>)[key], depth: next.depth + 1 });
      }
    }
  }
}

/** Bounded string schema that rejects header-splitting control characters. */
const text = (max: number): z.ZodType<string> =>
  z
    .string()
    .max(max)
    .refine((value) => !CONTROL.test(value), { message: "control characters are not allowed" });

const id = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
const httpMethod = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);

/** Field schema registry shared by every generated tool schema. */
const FIELDS: Record<string, z.ZodTypeAny> = {
  Sid: id,
  SimSid: id,
  NetworkAccessProfileSid: id,
  AccountSid: text(64),
  Fleet: id,
  Sim: id,
  Network: id,
  NetworkAccessProfile: id,
  PageSize: z.number().int().min(1).max(1000),
  Page: z.number().int().min(0).max(1_000_000),
  PageToken: text(512),
  CallbackUrl: text(2048),
  IpCommandsUrl: text(2048),
  SmsCommandsUrl: text(2048),
  CallbackMethod: httpMethod,
  IpCommandsMethod: httpMethod,
  SmsCommandsMethod: httpMethod,
  DataEnabled: z.boolean(),
  SmsCommandsEnabled: z.boolean(),
  GenerateMatchingId: z.boolean(),
  DataLimit: z.number().int().min(1).max(2_000_000),
  DevicePort: z.number().int().min(0).max(65_535),
  Payload: text(1600),
  PayloadType: z.enum(["text", "binary"]),
  Networks: z.array(id).max(100),
  Iccid: text(64),
  RegistrationCode: text(128),
  UniqueName: text(256),
  Status: text(32),
  Direction: z.enum(["to_sim", "from_sim"]),
  IsoCountry: text(2),
  Mcc: text(8),
  Mnc: text(8),
  Group: z.enum(["sim", "fleet", "network", "isoCountry"]),
  Granularity: z.enum(["hour", "day", "all"]),
  StartTime: text(64),
  EndTime: text(64),
  Eid: text(128),
};

/**
 * Accepted input fields per operation: a `*` suffix marks a required field.
 * Anything not listed is rejected by the strict object schema.
 */
const PARAMS = `
ListEsimProfile Eid SimSid Status PageSize Page PageToken
CreateEsimProfile CallbackMethod CallbackUrl Eid GenerateMatchingId
FetchEsimProfile Sid*
ListFleet NetworkAccessProfile PageSize Page PageToken
CreateFleet DataEnabled DataLimit IpCommandsMethod IpCommandsUrl NetworkAccessProfile* SmsCommandsEnabled SmsCommandsMethod SmsCommandsUrl UniqueName
FetchFleet Sid*
UpdateFleet Sid* DataLimit IpCommandsMethod IpCommandsUrl NetworkAccessProfile SmsCommandsMethod SmsCommandsUrl UniqueName
ListIpCommand Sim SimIccid Status Direction PageSize Page PageToken
CreateIpCommand CallbackMethod CallbackUrl DevicePort* Payload* PayloadType Sim*
FetchIpCommand Sid*
ListNetworkAccessProfile PageSize Page PageToken
CreateNetworkAccessProfile Networks UniqueName
ListNetworkAccessProfileNetwork NetworkAccessProfileSid* PageSize Page PageToken
CreateNetworkAccessProfileNetwork NetworkAccessProfileSid* Network*
DeleteNetworkAccessProfileNetwork NetworkAccessProfileSid* Sid*
FetchNetworkAccessProfileNetwork NetworkAccessProfileSid* Sid*
FetchNetworkAccessProfile Sid*
UpdateNetworkAccessProfile Sid* UniqueName
ListNetwork IsoCountry Mcc Mnc PageSize Page PageToken
FetchNetwork Sid*
ListSettingsUpdate Sim Status PageSize Page PageToken
ListSim Status Fleet Iccid PageSize Page PageToken
CreateSim Iccid* RegistrationCode*
FetchSim Sid*
UpdateSim Sid* AccountSid CallbackMethod CallbackUrl Fleet Status UniqueName
ListBillingPeriod SimSid* PageSize Page PageToken
ListSimIpAddress SimSid* PageSize Page PageToken
ListSmsCommand Sim Status Direction PageSize Page PageToken
CreateSmsCommand CallbackMethod CallbackUrl Payload* Sim*
FetchSmsCommand Sid*
ListUsageRecord Sim Fleet Network IsoCountry Group Granularity StartTime EndTime PageSize Page PageToken
`;

const PARAM_ROWS = new Map<string, readonly string[]>(
  PARAMS.trim()
    .split("\n")
    .map((row) => row.trim().split(/\s+/))
    .map(([operationId = "", ...fields]) => [operationId, fields])
);

/** Build the strict Zod schema of one operation from its field list. */
function schemaFor(operationId: string, params: readonly string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of params) {
    shape[name] = id;
  }
  for (const field of PARAM_ROWS.get(operationId) ?? []) {
    const required = field.endsWith("*");
    const name = required ? field.slice(0, -1) : field;
    const base = FIELDS[name] ?? text(256);
    shape[name] = required ? base : base.optional();
  }
  return z.object(shape).strict();
}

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

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    inspectPayload(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

type Dispatch = Record<string, (...args: unknown[]) => Promise<unknown>>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(
  client: Dispatch,
  endpoints: readonly EndpointSpec[]
): readonly McpTool[] {
  return endpoints.map(({ method, path, operationId }) => {
    const params = pathParams(path);
    const inputSchema = schemaFor(operationId, params);
    return {
      name: snake(operationId),
      description: `${operationId} maps to ${method} ${path} on the Twilio Super SIM API.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: (input: unknown) =>
        run(inputSchema, input, async (parsed) => {
          const args: unknown[] = params.map((name) => parsed[name]);
          const rest: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(parsed)) {
            if (!params.includes(key)) {
              rest[key] = value;
            }
          }
          if (method === "DELETE") {
            await client[camel(operationId)]?.(...args, rest);
            return "deleted";
          }
          return client[camel(operationId)]?.(...args, rest);
        }),
    };
  });
}

/** Assemble a semantic MCP server around an already-built tool catalogue. */
export function createMcpServer(
  name: string,
  version: string,
  tools: readonly McpTool[]
): McpServer {
  const registry = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolName, input) => {
      const tool = registry.get(toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
