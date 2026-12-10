import { z } from "zod";
import {
  ApiError,
  MailboxValidatorClient,
  type ClientOptions,
  type SingleValidationResponse,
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

/** Semantic MCP server exposing every operation of the Email Validation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mailboxvalidator.com-validation-0.1-openapi";
const SERVER_VERSION = "0.1";

/** Email address accepted by the Single Validation API. */
const emailSchema = z
  .string()
  .min(3)
  .max(320)
  .regex(
    /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/,
    "email must look like user@example.com"
  )
  .describe("The email address to validate, for example user@example.com");

/** API key credential. */
const keySchema = z.string().min(1).max(512).describe("MailboxValidator API key");

/** Output format of the response. */
const formatSchema = z
  .enum(["json", "xml"])
  .describe("Return the result in json (default) or xml format");

const singleValidationSchema = z
  .object({
    email: emailSchema,
    key: keySchema,
    format: formatSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: MailboxValidatorClient): readonly McpTool[] {
  return [
    {
      name: "single_validation",
      description:
        "Validate a single email address: syntax, DNS/MX, SMTP mailbox existence, disposable, free, role, greylisted, suppressed, high-risk and catch-all flags plus a MailboxValidator score and remaining credits (GET /v1/validation/single).",
      method: "GET",
      path: "/v1/validation/single",
      operationId: "singleValidation",
      inputSchema: singleValidationSchema,
      handler: (input) =>
        run(
          singleValidationSchema,
          input,
          async (parsed): Promise<SingleValidationResponse> =>
            client.singleValidation({
              email: parsed.email,
              key: parsed.key,
              ...(parsed.format ? { format: parsed.format } : {}),
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MailboxValidatorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MailboxValidatorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MailboxValidatorClient());

export type { ClientOptions };
