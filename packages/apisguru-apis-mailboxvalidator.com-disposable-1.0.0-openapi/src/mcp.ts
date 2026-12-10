/**
 * Semantic MCP server for the MailboxValidator Disposable Email Checker API.
 *
 * The single OpenAPI operation (GET /v1/email/disposable) is exposed as an MCP
 * tool with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MailboxValidatorClient,
  type ClientOptions,
  type DisposableEmailResult,
} from "./client.js";

/** Strict query schema for GET /v1/email/disposable. */
export const disposableEmailInput = z
  .object({
    email: z
      .string()
      .min(3)
      .max(320)
      .regex(/^[^\s@]+@[^\s@]+$/, "must be a single email address")
      .describe("The email address to check for disposable-provider origin."),
    key: z
      .string()
      .min(1)
      .optional()
      .describe("API key for the query string; falls back to the client apiKey option."),
    format: z
      .enum(["json", "xml"])
      .optional()
      .describe("Return the result in json (default) or xml format."),
  })
  .strict();

export type DisposableEmailInput = z.infer<typeof disposableEmailInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Description of GET /v1/email/disposable from the OpenAPI document. */
export const DISPOSABLE_EMAIL_DESCRIPTION =
  "Check a single email address and return whether it belongs to a disposable email provider, in JSON or XML.";

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: MailboxValidatorClient): readonly McpTool[] {
  return [
    {
      name: "check_disposable_email",
      description: DISPOSABLE_EMAIL_DESCRIPTION,
      method: "GET",
      path: "/v1/email/disposable",
      operationId: "checkDisposableEmail",
      inputSchema: disposableEmailInput,
      handler: async (input: unknown): Promise<DisposableEmailResult> =>
        client.checkDisposableEmail(disposableEmailInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new MailboxValidatorClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new MailboxValidatorClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
