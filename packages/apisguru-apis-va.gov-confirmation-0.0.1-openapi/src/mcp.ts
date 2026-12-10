import { z } from "zod";
import {
  ApiError,
  VeteranConfirmationClient,
  type ClientOptions,
  type VeteranStatusConfirmation,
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

/** Semantic MCP server exposing every operation of the Veteran Confirmation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-va.gov-confirmation-0.0.1-openapi";
const SERVER_VERSION = "0.0.1";

/** Strict schema for `VeteranStatusRequest`. */
export const veteranStatusRequestSchema = z
  .object({
    ssn: z
      .string()
      .min(1)
      .describe("Social Security Number for the person of interest with or without dashes"),
    first_name: z.string().min(1).describe("First name for the person of interest"),
    last_name: z.string().min(1).describe("Last name for the person of interest"),
    birth_date: z.string().min(1).describe("Birth date for the person of interest in ISO8601 format"),
    middle_name: z.string().min(1).optional().describe("Optional middle name for the person of interest"),
    gender: z.enum(["M", "F"]).optional().describe("Optional gender of M or F for the person of interest"),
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
export function createMcpTools(client: VeteranConfirmationClient): readonly McpTool[] {
  return [
    {
      name: "get_veteran_status",
      description:
        "Confirm whether an individual is a Veteran using first name, last name, birth date and SSN via POST /status.",
      method: "POST",
      path: "/status",
      operationId: "getVeteranStatus",
      inputSchema: veteranStatusRequestSchema,
      handler: (input) =>
        run(
          veteranStatusRequestSchema,
          input,
          async (parsed): Promise<VeteranStatusConfirmation> => client.getVeteranStatus(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VeteranConfirmationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VeteranConfirmationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VeteranConfirmationClient());

export type { ClientOptions };
