import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type VerificationResponse,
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

/** Semantic MCP server exposing every operation of the SMS Verification API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fraudlabspro.com-sms-verification-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Response encoding: json (default) or xml");

const resultSchema = z
  .object({
    tranId: z
      .string()
      .min(1)
      .describe("Unique transaction ID returned by the send verification SMS call"),
    otp: z.string().min(1).describe("The OTP that was sent to the recipient phone number"),
    key: z.string().min(1).optional().describe("FraudLabs Pro API key overriding the client key"),
    format: formatSchema,
  })
  .strict();

const sendSchema = z
  .object({
    tel: z
      .string()
      .min(1)
      .describe("Recipient mobile number in E164 format, e.g. +14155552671"),
    key: z.string().min(1).optional().describe("FraudLabs Pro API key overriding the client key"),
    countryCode: z
      .string()
      .min(2)
      .max(3)
      .optional()
      .describe("ISO 3166 country code enabling basic phone number validation"),
    mesg: z
      .string()
      .max(140)
      .optional()
      .describe("SMS template, use <otp> as placeholder for the generated code (max 140 chars)"),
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<VerificationResponse>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    const response = await execute(parsed);
    return textResult(response.fields);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_verification_result",
      description:
        "Verify that an OTP sent by the SMS Verification API is valid (GET /v1/verification/result).",
      method: "GET",
      path: "/v1/verification/result",
      operationId: "getVerificationResult",
      inputSchema: resultSchema,
      handler: (input) =>
        run(resultSchema, input, (parsed) =>
          client.getVerificationResult({
            tranId: parsed.tranId,
            otp: parsed.otp,
            key: parsed.key,
            format: parsed.format,
          })
        ),
    },
    {
      name: "send_verification_sms",
      description:
        "Send an SMS with a verification code and custom message for authentication (POST /v1/verification/send).",
      method: "POST",
      path: "/v1/verification/send",
      operationId: "sendVerificationSms",
      inputSchema: sendSchema,
      handler: (input) =>
        run(sendSchema, input, (parsed) =>
          client.sendVerificationSms({
            tel: parsed.tel,
            key: parsed.key,
            countryCode: parsed.countryCode,
            mesg: parsed.mesg,
            format: parsed.format,
          })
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
