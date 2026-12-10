import { z } from "zod";
import {
  ApiError,
  PositioningClient,
  type ApiHealthStatus,
  type ApiVersion,
  type ClientOptions,
  type LocateResponse,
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

/** Semantic MCP server exposing every operation of the Positioning API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-here.com-positioning-2.1.1-openapi";
const SERVER_VERSION = "2.1.1";

const emptySchema = z.object({}).strict();

const macSchema = z
  .string()
  .regex(/^((([0-9a-fA-F]{2}:){5})|(([0-9a-fA-F]{2}-){5}))[0-9a-fA-F]{2}$/, "must be a MAC-48 address")
  .describe("WLAN access point MAC-48 address, colon or hyphen separated");

const wlanSchema = z
  .object({
    mac: macSchema,
    rss: z.number().int().min(-128).max(0).optional().describe("Received signal level in dBm"),
  })
  .strict();

const cdmaNmrSchema = z
  .object({
    pnOffset: z.number().int().min(0).max(511),
    channel: z.number().int().min(0).max(2047),
    bsid: z.number().int().min(0).max(65535).optional(),
    pilotPower: z.number().int().min(-142).max(-49).optional(),
  })
  .strict();

const cdmaSchema = z
  .object({
    sid: z.number().int().min(1).max(32767),
    nid: z.number().int().min(0).max(65535),
    bsid: z.number().int().min(0).max(65535),
    localId: z
      .object({ pnOffset: z.number().int().min(0).max(511), channel: z.number().int().min(0).max(2047) })
      .strict()
      .optional(),
    nmr: z.array(cdmaNmrSchema).min(1).max(32).optional(),
    baseLat: z.number().min(-90).max(90).optional(),
    baseLng: z.number().min(-180).max(180).optional(),
    pilotPower: z.number().int().min(-142).max(-49).optional(),
    rz: z.number().int().min(0).max(4095).optional(),
  })
  .strict();

const gsmNmrSchema = z
  .object({
    bsic: z.number().int().min(0).max(63),
    bcch: z.number().int().min(0).max(1023),
    globalIdentity: z
      .object({
        lac: z.number().int().min(1).max(65535),
        cid: z.number().int().min(0).max(65535),
      })
      .strict()
      .optional(),
    rxLevel: z.number().int().min(-110).max(-25).optional(),
  })
  .strict();

const gsmSchema = z
  .object({
    mcc: z.number().int().min(200).max(999),
    mnc: z.number().int().min(0).max(999),
    lac: z.number().int().min(1).max(65535),
    cid: z.number().int().min(0).max(65535),
    localId: z
      .object({ bsic: z.number().int().min(0).max(63), bcch: z.number().int().min(0).max(1023) })
      .strict()
      .optional(),
    nmr: z.array(gsmNmrSchema).min(1).max(32).optional(),
    rxLevel: z.number().int().min(-110).max(-25).optional(),
    ta: z.number().int().min(0).max(63).optional(),
  })
  .strict();

const lteNmrSchema = z
  .object({
    pci: z.number().int().min(0).max(503),
    earfcn: z.number().int().min(0).max(262143),
    cid: z.number().int().min(0).max(268435455).optional(),
    rsrp: z.number().int().min(-140).max(-44).optional(),
    rsrq: z.number().min(-19.5).max(-3).optional(),
  })
  .strict();

const lteSchema = z
  .object({
    mcc: z.number().int().min(200).max(999),
    mnc: z.number().int().min(0).max(999),
    cid: z.number().int().min(0).max(268435455),
    localId: z
      .object({ pci: z.number().int().min(0).max(503), earfcn: z.number().int().min(0).max(262143) })
      .strict()
      .optional(),
    nmr: z.array(lteNmrSchema).min(1).max(32).optional(),
    rsrp: z.number().int().min(-140).max(-44).optional(),
    rsrq: z.number().min(-19.5).max(-3).optional(),
    ta: z.number().int().min(0).max(1282).optional(),
    tac: z.number().int().min(0).max(65535).optional(),
  })
  .strict();

const wcdmaNmrSchema = z
  .object({
    uarfcndl: z.number().int().min(0).max(16383),
    psc: z.number().int().min(0).max(511),
    cid: z.number().int().min(0).max(268435455).optional(),
    pathloss: z.number().int().min(46).max(158).optional(),
    rscp: z.number().int().min(-120).max(-25).optional(),
  })
  .strict();

const wcdmaSchema = z
  .object({
    mcc: z.number().int().min(200).max(999),
    mnc: z.number().int().min(0).max(999),
    cid: z.number().int().min(0).max(268435455),
    lac: z.number().int().min(1).max(65535).optional(),
    localId: z
      .object({ uarfcndl: z.number().int().min(0).max(16383), psc: z.number().int().min(0).max(511) })
      .strict()
      .optional(),
    nmr: z.array(wcdmaNmrSchema).min(1).max(32).optional(),
    pathloss: z.number().int().min(46).max(158).optional(),
    rscp: z.number().int().min(-120).max(-25).optional(),
  })
  .strict();

const tdscdmaNmrSchema = z
  .object({
    uarfcn: z.number().int().min(0).max(16383),
    cellParams: z.number().int().min(0).max(127),
    cid: z.number().int().min(0).max(268435455).optional(),
    pathloss: z.number().int().min(46).max(158).optional(),
    rscp: z.number().int().min(-120).max(-25).optional(),
  })
  .strict();

const tdscdmaSchema = z
  .object({
    mcc: z.number().int().min(200).max(999),
    mnc: z.number().int().min(0).max(999),
    cid: z.number().int().min(0).max(268435455),
    lac: z.number().int().min(1).max(65535).optional(),
    localId: z
      .object({ uarfcn: z.number().int().min(0).max(16383), cellParams: z.number().int().min(0).max(127) })
      .strict()
      .optional(),
    nmr: z.array(tdscdmaNmrSchema).min(1).max(32).optional(),
    pathloss: z.number().int().min(46).max(158).optional(),
    rscp: z.number().int().min(-120).max(-25).optional(),
    ta: z.number().int().min(0).max(1530).optional(),
  })
  .strict();

const clientInfoSchema = z
  .object({
    manufacturer: z.string().min(2).max(50),
    model: z.string().min(1).max(50),
    name: z.string().min(3).max(50),
    version: z.string().min(3).max(13),
    firmware: z.string().min(1).max(150).optional(),
    platform: z.string().min(3).max(50).optional(),
  })
  .strict();

const locateBodySchema = z
  .object({
    gsm: z.array(gsmSchema).min(1).max(16).optional(),
    wcdma: z.array(wcdmaSchema).min(1).max(16).optional(),
    tdscdma: z.array(tdscdmaSchema).min(1).max(16).optional(),
    lte: z.array(lteSchema).min(1).max(16).optional(),
    cdma: z.array(cdmaSchema).min(1).max(16).optional(),
    wlan: z.array(wlanSchema).min(1).max(256).optional(),
    client: clientInfoSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.gsm || value.wcdma || value.tdscdma || value.lte || value.cdma || value.wlan),
    { message: "at least one of gsm, wcdma, tdscdma, lte, cdma or wlan is required" }
  );

const locateSchema = z
  .object({
    body: locateBodySchema.describe("Cell and/or WLAN measurement data"),
    confidence: z
      .number()
      .int()
      .min(50)
      .max(99)
      .optional()
      .describe("Confidence level in percent for the accuracy radius (default 68)"),
    contentEncoding: z.literal("gzip").optional().describe("Request body is gzip-encoded"),
    fallback: z
      .array(z.enum(["any", "area", "singleWifi"]))
      .optional()
      .describe("Acceptable fallback options for cell and WLAN positioning"),
    desired: z.array(z.enum(["altitude"])).optional().describe("Optional response data fields"),
    required: z.array(z.enum(["altitude"])).optional().describe("Required response data fields"),
    requestId: z.string().optional().describe("X-Request-ID header value"),
    correlationId: z.string().uuid().optional().describe("X-Correlation-ID header value"),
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
export function createMcpTools(client: PositioningClient): readonly McpTool[] {
  return [
    {
      name: "get_health",
      description: "Tests basic health of the service and returns its status from GET /health.",
      method: "GET",
      path: "/health",
      operationId: "getHealth",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ApiHealthStatus> => client.getHealth()),
    },
    {
      name: "locate",
      description:
        "Request WGS-84 geocoordinates for a location based on 2G/3G/4G cell and/or WLAN measurements from POST /locate.",
      method: "POST",
      path: "/locate",
      operationId: "postLocate",
      inputSchema: locateSchema,
      handler: (input) =>
        run(locateSchema, input, async (parsed): Promise<LocateResponse> =>
          client.postLocate(parsed.body, {
            confidence: parsed.confidence,
            contentEncoding: parsed.contentEncoding,
            fallback: parsed.fallback,
            desired: parsed.desired,
            required: parsed.required,
            requestId: parsed.requestId,
            correlationId: parsed.correlationId,
          })
        ),
    },
    {
      name: "get_api_version",
      description: "Retrieves API specification version information from GET /version.",
      method: "GET",
      path: "/version",
      operationId: "getApiVersion",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ApiVersion> => client.getApiVersion()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PositioningClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PositioningClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PositioningClient());

export type { ClientOptions };
