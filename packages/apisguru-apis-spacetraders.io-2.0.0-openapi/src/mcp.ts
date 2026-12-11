/**
 * Semantic MCP server for the SpaceTraders API.
 *
 * Every OpenAPI operation becomes one MCP tool whose strict Zod input schema
 * is generated from the route row (path parameters, optional query object and
 * optional JSON body), so 100% parity with the spec is structural rather than
 * hand-written per endpoint.
 *
 * Hostile tool input is bounded before it reaches Zod: nesting depth, array
 * length and string length are capped, prototype-polluting keys are refused
 * and path parameters reject traversal sequences.
 */
import { z } from "zod";
import { ApiError, invoke, methodName, pathParams, type ClientOptions, type OrchidClient, OrchidClient as Client } from "./client";
import { ROUTES, splitRow } from "./endpoints";
import { MAX_ARRAY_LENGTH, MAX_JSON_DEPTH, MAX_STRING_LENGTH, isUnsafeKey } from "./security";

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

/** Semantic MCP server exposing every operation of the SpaceTraders API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-spacetraders.io-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const PATH_DESCRIPTIONS: Record<string, string> = {
  factionSymbol: "The faction symbol",
  contractId: "The contract ID",
  shipSymbol: "The ship symbol",
  systemSymbol: "The system symbol",
  waypointSymbol: "The waypoint symbol",
};

/** A path parameter: bounded, control-character free and traversal free. */
const pathField = z
  .string()
  .min(1)
  .max(MAX_STRING_LENGTH)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
  .refine((value) => !/%2e|%2f|%5c|%00/i.test(value), "Encoded path traversal is not allowed")
  .refine(
    (value) => value.split(/[\\/]/).every((segment) => segment !== "." && segment !== ".."),
    "Path traversal is not allowed"
  );

const pageFields = {
  page: z.number().int().min(1).optional().describe("What entry offset to request"),
  limit: z.number().int().min(1).max(20).optional().describe("How many entries to return per page"),
};

const surveySchema = z
  .object({
    signature: z.string().min(1),
    symbol: z.string().min(1),
    deposits: z.array(z.object({ symbol: z.string() })),
    expiration: z.string(),
    size: z.enum(["SMALL", "MODERATE", "LARGE"]),
  })
  .strict();

const BODY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  "deliver-contract": z
    .object({
      shipSymbol: z.string().min(1).describe("The ship delivering the cargo"),
      tradeSymbol: z.string().min(1).describe("The trade good being delivered"),
      units: z.number().int().describe("The number of units delivered"),
    })
    .strict(),
  "purchase-ship": z
    .object({
      shipType: z.string().min(1).describe("The type of ship to purchase"),
      waypointSymbol: z.string().min(1).describe("The waypoint to purchase the ship at"),
    })
    .strict(),
  "extract-resources": z.object({ survey: surveySchema.optional().describe("Optional survey to target specific yields") }).strict(),
  jettison: z
    .object({ symbol: z.string().min(1).describe("The trade symbol to jettison"), units: z.number().int().min(1) })
    .strict(),
  "jump-ship": z.object({ systemSymbol: z.string().min(1).describe("The system symbol to jump to") }).strict(),
  "patch-ship-nav": z
    .object({ flightMode: z.enum(["DRIFT", "STEALTH", "CRUISE", "BURN"]).optional().describe("The ship's speed between waypoints") })
    .strict(),
  "navigate-ship": z.object({ waypointSymbol: z.string().min(1).describe("The target destination") }).strict(),
  "purchase-cargo": z
    .object({ symbol: z.string().min(1).describe("The trade symbol to purchase"), units: z.number().int() })
    .strict(),
  "ship-refine": z
    .object({
      produce: z
        .enum(["IRON", "COPPER", "SILVER", "GOLD", "ALUMINUM", "PLATINUM", "URANITE", "MERITIUM", "FUEL"])
        .describe("The material to refine"),
    })
    .strict(),
  "sell-cargo": z.object({ symbol: z.string().min(1).describe("The trade symbol to sell"), units: z.number().int() }).strict(),
  "transfer-cargo": z
    .object({
      shipSymbol: z.string().min(1).describe("The ship that receives the cargo"),
      tradeSymbol: z.string().min(1).describe("The trade good being transferred"),
      units: z.number().int().describe("The number of units transferred"),
    })
    .strict(),
  "warp-ship": z.object({ waypointSymbol: z.string().min(1).describe("The target destination") }).strict(),
  register: z
    .object({
      symbol: z.string().min(3).max(14).describe("How other agents will see your ships and information"),
      faction: z.enum(["COSMIC", "VOID", "GALACTIC", "QUANTUM", "DOMINION"]).describe("Your starting faction"),
    })
    .strict(),
};

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "" }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/**
 * Bounded pre-validation of untrusted tool input.
 *
 * Returns an error message when the payload is too deep, too wide, or carries
 * a prototype-polluting key; otherwise `null`.
 */
export function guardInput(value: unknown, depth = 0): string | null {
  if (depth > MAX_JSON_DEPTH) {
    return "Input nesting exceeds the allowed depth";
  }
  if (typeof value === "string" && value.length > MAX_STRING_LENGTH * 16) {
    return "Input string exceeds the allowed length";
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      return "Input array exceeds the allowed length";
    }
    for (const entry of value) {
      const problem = guardInput(entry, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (isUnsafeKey(key)) {
        return `Forbidden key: ${key}`;
      }
      const problem = guardInput((value as Record<string, unknown>)[key], depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return null;
}

/** Build the strict input schema of one route row. */
function schemaFor(row: string): z.ZodTypeAny {
  const { path, operationId, flags } = splitRow(row);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = pathField.describe(PATH_DESCRIPTIONS[name] ?? name);
  }
  if (flags.includes("q")) {
    Object.assign(shape, pageFields);
  }
  if (flags.includes("b")) {
    const body = BODY_SCHEMAS[operationId] ?? z.object({}).strict();
    Object.assign(shape, (body as z.ZodObject<z.ZodRawShape>).shape);
  }
  return z.object(shape).strict();
}

/** Arguments to forward to the SDK method, in its declared parameter order. */
function argsFor(row: string, parsed: Record<string, unknown>): unknown[] {
  const { path, flags } = splitRow(row);
  const args: unknown[] = pathParams(path).map((name) => parsed[name]);
  if (flags.includes("q")) {
    args.push({ page: parsed.page, limit: parsed.limit });
  }
  if (flags.includes("b")) {
    const body: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!path.includes(`{${key}}`) && key !== "page" && key !== "limit") {
        body[key] = value;
      }
    }
    args.push(body);
  }
  return args;
}

function describe(row: string): string {
  const { method, path, operationId } = splitRow(row);
  return `SpaceTraders ${operationId} (${method} ${path})`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((row) => {
    const { method, path, operationId } = splitRow(row);
    const inputSchema = schemaFor(row);
    return {
      name: methodName(operationId).replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`),
      description: describe(row),
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const unsafe = guardInput(input);
        if (unsafe !== null) {
          return errorResult(new Error(unsafe));
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
        }
        try {
          return textResult(await invoke(client, operationId, argsFor(row, parsed.data as Record<string, unknown>)));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new Client());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new Client());

export type { ClientOptions };
