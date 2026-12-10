import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BarcodeDecodeResponse,
  type BarcodeEncodeResponse,
  type BarcodeTypesResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Barcode API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fungenerators.com-barcode-1.5-openapi";
const SERVER_VERSION = "0.0.1";

const secretSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Per-call X-Fungenerators-Api-Secret header overriding the client secret");

const decodeSchema = z
  .object({
    barimage: z
      .string()
      .min(1)
      .describe("Barcode image to decode and get the content value (binary payload as text)"),
    apiSecret: secretSchema,
  })
  .strict();

const encodeSchema = z
  .object({
    number: z.string().min(1).describe("Barcode number to encode into an image"),
    barcodeformat: z
      .string()
      .min(1)
      .optional()
      .describe("Barcode format, default C39. Keys come from GET /barcode/encode/types"),
    outputformat: z
      .enum(["png", "html", "jpg", "svg"])
      .optional()
      .describe("Output image format: png, html, jpg or svg"),
    widthfactor: z.number().int().positive().optional().describe("Width factor of the image"),
    totalheight: z.number().int().positive().optional().describe("Total height of the image"),
    apiSecret: secretSchema,
  })
  .strict();

const typesSchema = z.object({}).strict();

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
      name: "decode_barcode",
      description:
        "Decode a barcode image and return its content values, formats and content types (POST /barcode/decode).",
      method: "POST",
      path: "/barcode/decode",
      operationId: "decodeBarcode",
      inputSchema: decodeSchema,
      handler: (input) =>
        run(decodeSchema, input, async (parsed): Promise<BarcodeDecodeResponse> =>
          client.decodeBarcode({ barimage: parsed.barimage, apiSecret: parsed.apiSecret })
        ),
    },
    {
      name: "get_decode_types",
      description:
        "List the barcode types supported by the decoding process (GET /barcode/decode/types).",
      method: "GET",
      path: "/barcode/decode/types",
      operationId: "getDecodeTypes",
      inputSchema: typesSchema,
      handler: (input) =>
        run(typesSchema, input, async (): Promise<BarcodeTypesResponse> => client.getDecodeTypes()),
    },
    {
      name: "encode_barcode",
      description:
        "Generate a barcode image for a barcode number with optional format, output format and dimensions (GET /barcode/encode).",
      method: "GET",
      path: "/barcode/encode",
      operationId: "encodeBarcode",
      inputSchema: encodeSchema,
      handler: (input) =>
        run(encodeSchema, input, async (parsed): Promise<BarcodeEncodeResponse> =>
          client.encodeBarcode({
            number: parsed.number,
            barcodeformat: parsed.barcodeformat,
            outputformat: parsed.outputformat,
            widthfactor: parsed.widthfactor,
            totalheight: parsed.totalheight,
            apiSecret: parsed.apiSecret,
          })
        ),
    },
    {
      name: "get_encode_types",
      description:
        "List the barcode types supported by encoding / image generation (GET /barcode/encode/types).",
      method: "GET",
      path: "/barcode/encode/types",
      operationId: "getEncodeTypes",
      inputSchema: typesSchema,
      handler: (input) =>
        run(typesSchema, input, async (): Promise<BarcodeTypesResponse> => client.getEncodeTypes()),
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
