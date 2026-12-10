import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QrDecodeResponse,
  type QrGenerateResponse,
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

/** Semantic MCP server exposing every operation of the QR Code API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fungenerators.com-qrcode-1.5-swagger";
const SERVER_VERSION = "0.0.1";

const formatSchema = z
  .enum(["png", "eps", "raw", "svg"])
  .optional()
  .describe("Output image format: png, eps, raw or svg");

const businessCardSchema = z
  .object({
    firstName: z.string().min(1).describe("First name"),
    lastName: z.string().min(1).describe("Last name"),
    middleName: z.string().min(1).optional().describe("Middle name"),
    email: z.string().min(1).describe("Email id"),
    company: z.string().min(1).optional().describe("Company name"),
    phoneWork: z.string().min(1).optional().describe("Work phone number"),
    phoneHome: z.string().min(1).optional().describe("Home phone number"),
    phoneCell: z.string().min(1).optional().describe("Cell phone number"),
    street1: z.string().min(1).optional().describe("Street address"),
    street2: z.string().min(1).optional().describe("Street address 2"),
    city: z.string().min(1).optional().describe("City"),
    zip: z.string().min(1).optional().describe("Zip code"),
    state: z.string().min(1).optional().describe("State"),
    country: z.string().min(1).optional().describe("Country"),
    format: formatSchema,
  })
  .strict();

const decodeSchema = z
  .object({
    qrImage: z
      .string()
      .min(1)
      .describe("QR code image to decode (base64 payload or raw image bytes as text)"),
  })
  .strict();

const emailSchema = z
  .object({
    email: z.string().min(1).describe("Email id to send the email to"),
    subject: z.string().min(1).optional().describe("Subject of the email"),
    body: z.string().min(1).optional().describe("Body of the email"),
    format: formatSchema,
  })
  .strict();

const numberSchema = z
  .object({
    number: z.string().min(1).describe("Phone number"),
    format: formatSchema,
  })
  .strict();

const rawSchema = z
  .object({
    rawText: z.string().min(1).describe("Raw text value"),
    format: formatSchema,
  })
  .strict();

const skypeSchema = z
  .object({
    username: z.string().min(1).describe("Skype user name"),
    format: formatSchema,
  })
  .strict();

const textSchema = z
  .object({
    text: z.string().min(1).describe("Text value"),
    format: formatSchema,
  })
  .strict();

const urlSchema = z
  .object({
    url: z.string().min(1).describe("URL value"),
    format: formatSchema,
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

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is represented exactly once.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "qrcode_business_card",
      description:
        "Generate a QR code image for a business card (vCard) with names, email, company, phones and address.",
      method: "GET",
      path: "/qrcode/business_card",
      operationId: "qrcodeBusinessCard",
      inputSchema: businessCardSchema,
      handler: (input) =>
        run(
          businessCardSchema,
          input,
          async (parsed): Promise<QrGenerateResponse> => client.qrcodeBusinessCard(parsed)
        ),
    },
    {
      name: "qrcode_decode",
      description: "Decode a QR code image and return the encoded content value.",
      method: "POST",
      path: "/qrcode/decode",
      operationId: "qrcodeDecode",
      inputSchema: decodeSchema,
      handler: (input) =>
        run(decodeSchema, input, async (parsed): Promise<QrDecodeResponse> =>
          client.qrcodeDecode(parsed)
        ),
    },
    {
      name: "qrcode_email",
      description: "Generate a QR code image for an email address with optional subject and body.",
      method: "GET",
      path: "/qrcode/email",
      operationId: "qrcodeEmail",
      inputSchema: emailSchema,
      handler: (input) =>
        run(emailSchema, input, async (parsed): Promise<QrGenerateResponse> =>
          client.qrcodeEmail(parsed)
        ),
    },
    {
      name: "qrcode_phone",
      description: "Generate a QR code image for a phone number.",
      method: "GET",
      path: "/qrcode/phone",
      operationId: "qrcodePhone",
      inputSchema: numberSchema,
      handler: (input) =>
        run(numberSchema, input, async (parsed): Promise<QrGenerateResponse> =>
          client.qrcodePhone(parsed)
        ),
    },
    {
      name: "qrcode_raw",
      description: "Generate a QR code image for a block of raw data.",
      method: "GET",
      path: "/qrcode/raw",
      operationId: "qrcodeRaw",
      inputSchema: rawSchema,
      handler: (input) =>
        run(rawSchema, input, async (parsed): Promise<QrGenerateResponse> => client.qrcodeRaw(parsed)),
    },
    {
      name: "qrcode_skype",
      description: "Generate a QR code image for a Skype user name.",
      method: "GET",
      path: "/qrcode/skype",
      operationId: "qrcodeSkype",
      inputSchema: skypeSchema,
      handler: (input) =>
        run(skypeSchema, input, async (parsed): Promise<QrGenerateResponse> =>
          client.qrcodeSkype(parsed)
        ),
    },
    {
      name: "qrcode_sms",
      description: "Generate a QR code image for a phone number for SMS messaging.",
      method: "GET",
      path: "/qrcode/sms",
      operationId: "qrcodeSms",
      inputSchema: numberSchema,
      handler: (input) =>
        run(numberSchema, input, async (parsed): Promise<QrGenerateResponse> => client.qrcodeSms(parsed)),
    },
    {
      name: "qrcode_text",
      description: "Generate a QR code image for a block of text.",
      method: "GET",
      path: "/qrcode/text",
      operationId: "qrcodeText",
      inputSchema: textSchema,
      handler: (input) =>
        run(textSchema, input, async (parsed): Promise<QrGenerateResponse> =>
          client.qrcodeText(parsed)
        ),
    },
    {
      name: "qrcode_url",
      description: "Generate a QR code image for a URL.",
      method: "GET",
      path: "/qrcode/url",
      operationId: "qrcodeUrl",
      inputSchema: urlSchema,
      handler: (input) =>
        run(urlSchema, input, async (parsed): Promise<QrGenerateResponse> => client.qrcodeUrl(parsed)),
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
