import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PipelineTemplateResourceListResult,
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

/** Semantic MCP server exposing every operation of the pipeline templates provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-visualstudio-pipelinetemplates-2018-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const PIPELINE_TEMPLATES_PATH = "/providers/microsoft.visualstudio/pipelineTemplates";

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-08-01-preview)");

const pipelineTemplatesSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
    .join("; ");
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function runTool<Input, Out>(
  schema: z.ZodType<Input>,
  input: unknown,
  execute: (parsed: Input) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(describeIssues(parsed.error)));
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
      name: "pipeline_templates_list",
      description:
        "Gets all pipeline templates which can be used to configure a CI/CD pipeline in a new or an existing Team Services project (GET /providers/microsoft.visualstudio/pipelineTemplates).",
      method: "GET",
      path: PIPELINE_TEMPLATES_PATH,
      operationId: "PipelineTemplates_List",
      inputSchema: pipelineTemplatesSchema,
      handler: (input) =>
        runTool(
          pipelineTemplatesSchema,
          input,
          async (parsed): Promise<PipelineTemplateResourceListResult> =>
            client.pipelineTemplatesList({ apiVersion: parsed.apiVersion })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
