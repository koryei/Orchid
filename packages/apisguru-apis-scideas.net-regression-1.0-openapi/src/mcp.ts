import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiErrorBody,
  type RegressionRequestBody,
  type RegressionResponse,
  type Result,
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

/** Semantic MCP server exposing every operation of the Regression Analysis API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-scideas.net-regression-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const regressionInputSchema = z
  .object({
    data: z
      .array(z.string().min(1))
      .min(1)
      .describe(
        "Array of comma separated variable strings, one element per line of the CSV file, e.g. \"25,female,30.2,0,yes,southwest,33900.65\""
      ),
    key: z.string().min(1).describe("Account API key"),
    outcome_variable: z
      .string()
      .min(1)
      .describe("Name of the desired outcome variable, e.g. sales"),
    convert_date_to: z
      .enum(["month", "week"])
      .optional()
      .describe("Convert dates to either month (1-12) or week (1-52)"),
    ignore_variables: z
      .array(z.string().min(1))
      .optional()
      .describe("Array of variable names to ignore when processing"),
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
      name: "run_regression_analysis",
      description:
        "Run a regression analysis over CSV variable rows to find which contributing variables most affect an outcome variable, returning standardized coefficients, per-variable summaries, model accuracy and a PDF report URL (POST /regression/api).",
      method: "POST",
      path: "/regression/api",
      operationId: "post_regression_api",
      inputSchema: regressionInputSchema,
      handler: (input) =>
        run(
          regressionInputSchema,
          input,
          async (parsed): Promise<RegressionResponse> => {
            const body: RegressionRequestBody = {
              data: parsed.data,
              key: parsed.key,
              outcome_variable: parsed.outcome_variable,
              convert_date_to: parsed.convert_date_to,
              ignore_variables: parsed.ignore_variables,
            };
            return client.regression(body);
          }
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

export type { ApiErrorBody, Result };
