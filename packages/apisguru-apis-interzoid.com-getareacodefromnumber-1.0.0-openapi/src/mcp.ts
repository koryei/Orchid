import { z } from "zod";
import {
  ApiError,
  AreaCodeClient,
  type AreaCodeInfo,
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

/** Semantic MCP server exposing every operation of the Interzoid area code API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-interzoid.com-getareacodefromnumber-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Telephone number accepted by the Interzoid area code endpoint. */
const numberSchema = z
  .string()
  .trim()
  .min(3)
  .max(25)
  .regex(
    /^\+?[0-9][0-9 ().-]{2,24}$/,
    "number must contain digits, optionally with spaces, dashes, dots, parentheses or a leading +"
  )
  .describe("Telephone number to retrieve area code information for, for example 9256859794");

/** Interzoid license API key, optional when the client already holds one. */
const licenseSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .describe("Your Interzoid license API key (register at www.interzoid.com/register)");

const getAreaCodeSchema = z
  .object({ number: numberSchema, license: licenseSchema.optional() })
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
export function createMcpTools(client: AreaCodeClient): readonly McpTool[] {
  return [
    {
      name: "get_area_code_from_number",
      description:
        "Parse the area code out of a telephone number and return information about that area code: primary city, locale, state abbreviation and Interzoid credits remaining (GET /getareacodefromnumber).",
      method: "GET",
      path: "/getareacodefromnumber",
      operationId: "getareacodefromnumber",
      inputSchema: getAreaCodeSchema,
      handler: (input) =>
        run(
          getAreaCodeSchema,
          input,
          async (parsed): Promise<AreaCodeInfo> =>
            client.getAreaCodeFromNumber({
              number: parsed.number,
              ...(parsed.license ? { license: parsed.license } : {}),
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AreaCodeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AreaCodeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AreaCodeClient());

export type { ClientOptions };
