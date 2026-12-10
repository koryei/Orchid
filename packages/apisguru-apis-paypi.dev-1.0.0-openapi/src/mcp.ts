import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckCodeParams,
  type Email,
  type SendCodeParams,
  type VerificationCode,
  type VerificationResult,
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

/** Semantic MCP server exposing every operation of the EmailVerify API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-paypi.dev-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const emailSchema = z
  .string()
  .min(3)
  .max(254)
  .email()
  .describe("Email address being verified, e.g. user@example.com");

const codeSchema = z
  .string()
  .min(1)
  .max(12)
  .describe("Verification code the user received by email");

const checkCodeInputSchema = z
  .object({
    email: emailSchema.optional(),
    code: codeSchema.optional(),
  })
  .strict()
  .describe("Payload for POST /checkCode");

const sendCodeInputSchema = z
  .object({
    email: emailSchema.optional(),
  })
  .strict()
  .describe("Payload for POST /sendCode");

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "check_verification_code",
      description:
        "Check that an emailed verification code is valid for an address; success=true means the caller owns the address (POST /checkCode).",
      method: "POST",
      path: "/checkCode",
      operationId: "checkCode",
      inputSchema: checkCodeInputSchema,
      handler: (input) =>
        run(checkCodeInputSchema, input, async (parsed): Promise<VerificationResult> => {
          const params: CheckCodeParams = { email: parsed.email, code: parsed.code };
          return client.checkCode(params);
        }),
    },
    {
      name: "send_verification_code",
      description:
        "Send a fresh verification code to an email address, resetting the per-address attempt counter (POST /sendCode).",
      method: "POST",
      path: "/sendCode",
      operationId: "sendCode",
      inputSchema: sendCodeInputSchema,
      handler: (input) =>
        run(sendCodeInputSchema, input, async (parsed): Promise<VerificationResult> => {
          const params: SendCodeParams = { email: parsed.email };
          return client.sendCode(params);
        }),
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

export type { Email, VerificationCode, VerificationResult };
