import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type HatInfo,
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

/** Semantic MCP server exposing every operation of the M-Bus HTTPD API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mbus.local-0.3.5-openapi";
const SERVER_VERSION = "0.3.5";

const baudrateSchema = z
  .union([
    z.literal(300),
    z.literal(600),
    z.literal(1200),
    z.literal(2400),
    z.literal(4800),
    z.literal(9600),
  ])
  .describe("Baudrate for the M-Bus communication (300, 600, 1200, 2400, 4800 or 9600)");

const deviceSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Serial device the M-Bus is connected to; /dev/ is prepended by M-Bus HTTPD (e.g. ttyAMA0)");

const addressSchema = z
  .string()
  .min(1)
  .max(16)
  .describe("Slave address, primary (e.g. 48) or secondary");

const emptySchema = z.object({}).strict();

const getSchema = z
  .object({
    device: deviceSchema,
    baudrate: baudrateSchema,
    address: addressSchema,
  })
  .strict();

const getMultiSchema = z
  .object({
    device: deviceSchema,
    baudrate: baudrateSchema,
    address: addressSchema,
    maxframes: z
      .number()
      .int()
      .min(1)
      .max(250)
      .describe("Maximum number of frames to listen for (1-250)"),
  })
  .strict();

const scanSchema = z
  .object({
    device: deviceSchema,
    baudrate: baudrateSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data === undefined || data === null) {
    text = "ok";
  } else {
    text = JSON.stringify(data);
  }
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
      name: "mbus_api",
      description: "Return this API specification (YAML) from GET /mbus/api.",
      method: "GET",
      path: "/mbus/api",
      operationId: "mbus_api",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.mbusApi()),
    },
    {
      name: "get",
      description:
        "Get data as an XML document from the M-Bus slave identified by address via POST /mbus/get/{device}/{baudrate}/{address}.",
      method: "POST",
      path: "/mbus/get/{device}/{baudrate}/{address}",
      operationId: "get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<string> => client.get(parsed)),
    },
    {
      name: "get_multi",
      description:
        "Get data supporting multiple slave responses via POST /mbus/getMulti/{device}/{baudrate}/{address}/{maxframes}.",
      method: "POST",
      path: "/mbus/getMulti/{device}/{baudrate}/{address}/{maxframes}",
      operationId: "getMulti",
      inputSchema: getMultiSchema,
      handler: (input) =>
        run(getMultiSchema, input, async (parsed): Promise<string> => client.getMulti(parsed)),
    },
    {
      name: "hat",
      description: "Get Raspberry Pi M-Bus master hat information as JSON from GET /mbus/hat.",
      method: "GET",
      path: "/mbus/hat",
      operationId: "hat",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<HatInfo> => client.hat()),
    },
    {
      name: "hat_off",
      description: "Turn off power to the M-Bus via POST /mbus/hat/off.",
      method: "POST",
      path: "/mbus/hat/off",
      operationId: "hatOff",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<void> => client.hatOff()),
    },
    {
      name: "hat_on",
      description: "Turn on power to the M-Bus via POST /mbus/hat/on.",
      method: "POST",
      path: "/mbus/hat/on",
      operationId: "hatOn",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<void> => client.hatOn()),
    },
    {
      name: "scan",
      description:
        "Scan the specified serial device for M-Bus slaves via POST /mbus/scan/{device}/{baudrate}.",
      method: "POST",
      path: "/mbus/scan/{device}/{baudrate}",
      operationId: "scan",
      inputSchema: scanSchema,
      handler: (input) =>
        run(scanSchema, input, async (parsed): Promise<string> => client.scan(parsed)),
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
