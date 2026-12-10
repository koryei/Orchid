import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type VerifyResponse,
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

/** Semantic MCP server exposing every operation of the Verify API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-verify-1.2.4-openapi";
const SERVER_VERSION = "1.2.4";

const formatSchema = z
  .enum(["json", "xml"])
  .default("json")
  .describe("Response format: json or xml");

const apiKeySchema = z
  .string()
  .min(1)
  .describe("Vonage API key from the account dashboard");

const apiSecretSchema = z
  .string()
  .min(1)
  .describe("Vonage API secret from the account dashboard");

const requestSchema = z
  .object({
    format: formatSchema,
    api_key: apiKeySchema,
    api_secret: apiSecretSchema,
    number: z.string().min(1).describe("The mobile or landline number to verify (E.164)"),
    brand: z
      .string()
      .min(1)
      .max(18)
      .describe("18-character alphanumeric brand shown in the verification message"),
    country: z.string().length(2).optional().describe("Two-character country code"),
    sender_id: z.string().max(11).optional().describe("11-character sender identity"),
    code_length: z.union([z.literal(4), z.literal(6)]).optional().describe("Length of the verification code"),
    lg: z.string().min(2).optional().describe("Language locale, e.g. en-us"),
    pin_code: z.string().min(4).max(10).optional().describe("Custom PIN to send to the user"),
    pin_expiry: z.number().int().min(60).max(3600).optional().describe("PIN validity in seconds"),
    next_event_wait: z
      .number()
      .int()
      .min(60)
      .max(900)
      .optional()
      .describe("Seconds between delivery attempts"),
    workflow_id: z.number().int().min(1).max(7).optional().describe("Workflow id 1-7"),
  })
  .strict();

const checkSchema = z
  .object({
    format: formatSchema,
    api_key: apiKeySchema,
    api_secret: apiSecretSchema,
    request_id: z.string().min(1).max(32).describe("request_id returned by the Verify request"),
    code: z.string().min(4).max(6).describe("Verification code entered by the user"),
    ip_address: z.string().optional().describe("Deprecated: no longer used"),
  })
  .strict();

const controlSchema = z
  .object({
    format: formatSchema,
    api_key: apiKeySchema,
    api_secret: apiSecretSchema,
    request_id: z.string().min(1).describe("request_id returned by the Verify request"),
    cmd: z.enum(["cancel", "trigger_next_event"]).describe("Control command"),
  })
  .strict();

const searchSchema = z
  .object({
    format: formatSchema,
    api_key: apiKeySchema,
    api_secret: apiSecretSchema,
    request_id: z.string().min(1).optional().describe("A single request_id to look up"),
    request_ids: z
      .array(z.string().min(1))
      .max(10)
      .optional()
      .describe("Up to 10 request_ids to look up"),
  })
  .strict()
  .refine((value) => value.request_id !== undefined || value.request_ids !== undefined, {
    message: "request_id or request_ids is required",
    path: ["request_id"],
  });

const psd2Schema = z
  .object({
    format: formatSchema,
    api_key: apiKeySchema,
    api_secret: apiSecretSchema,
    number: z.string().min(1).describe("The mobile or landline number to verify (E.164)"),
    payee: z.string().min(1).max(18).describe("Recipient name shown to the user"),
    amount: z.number().describe("Decimal payment amount in Euros"),
    country: z.string().length(2).optional().describe("Two-character country code"),
    code_length: z.union([z.literal(4), z.literal(6)]).optional().describe("Length of the verification code"),
    lg: z.string().min(2).optional().describe("Language locale, e.g. en-gb"),
    pin_expiry: z.number().int().min(60).max(3600).optional().describe("PIN validity in seconds"),
    next_event_wait: z
      .number()
      .int()
      .min(60)
      .max(900)
      .optional()
      .describe("Seconds between delivery attempts"),
    workflow_id: z.number().int().min(1).max(7).optional().describe("Workflow id 1-7"),
  })
  .strict();

const networkUnblockSchema = z
  .object({
    network: z.string().min(1).describe("The Network code to unblock"),
    unblock_duration: z
      .number()
      .int()
      .min(0)
      .max(86400)
      .optional()
      .describe("Duration of the unblock in seconds (default 3600)"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "verify_request",
      description:
        "Start a Vonage Verify request, sending a PIN to the user's number (POST /{format}).",
      method: "POST",
      path: "/{format}",
      operationId: "verifyRequest",
      inputSchema: requestSchema,
      handler: (input) =>
        run(requestSchema, input, async (parsed): Promise<VerifyResponse> => {
          const { format, ...params } = parsed;
          return client.verifyRequest(format, params);
        }),
    },
    {
      name: "verify_check",
      description:
        "Check the PIN supplied by the user against an existing Verify request (POST /check/{format}).",
      method: "POST",
      path: "/check/{format}",
      operationId: "verifyCheck",
      inputSchema: checkSchema,
      handler: (input) =>
        run(checkSchema, input, async (parsed): Promise<VerifyResponse> => {
          const { format, ...params } = parsed;
          return client.verifyCheck(format, params);
        }),
    },
    {
      name: "verify_control",
      description:
        "Cancel a Verify request or trigger the next verification event (POST /control/{format}).",
      method: "POST",
      path: "/control/{format}",
      operationId: "verifyControl",
      inputSchema: controlSchema,
      handler: (input) =>
        run(controlSchema, input, async (parsed): Promise<VerifyResponse> => {
          const { format, ...params } = parsed;
          return client.verifyControl(format, params);
        }),
    },
    {
      name: "verify_search",
      description:
        "Look up the status of past or in-flight Verify requests (GET /search/{format}).",
      method: "GET",
      path: "/search/{format}",
      operationId: "verifySearch",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<VerifyResponse> => {
          const { format, ...params } = parsed;
          return client.verifySearch(format, params);
        }),
    },
    {
      name: "verify_request_psd2",
      description:
        "Start a PSD2 payment-authorisation Verify request (POST /psd2/{format}).",
      method: "POST",
      path: "/psd2/{format}",
      operationId: "verifyRequestWithPSD2",
      inputSchema: psd2Schema,
      handler: (input) =>
        run(psd2Schema, input, async (parsed): Promise<VerifyResponse> => {
          const { format, ...params } = parsed;
          return client.verifyRequestWithPSD2(format, params);
        }),
    },
    {
      name: "network_unblock",
      description:
        "Request an unblock for a network blocked by fraud detection (POST /network-unblock).",
      method: "POST",
      path: "/network-unblock",
      operationId: "networkUnblock",
      inputSchema: networkUnblockSchema,
      handler: (input) =>
        run(networkUnblockSchema, input, async (parsed): Promise<VerifyResponse> =>
          client.networkUnblock(parsed)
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
