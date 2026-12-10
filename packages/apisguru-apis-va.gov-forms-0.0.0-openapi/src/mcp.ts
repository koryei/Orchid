import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FormShowResponse,
  type FormsIndexResponse,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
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

/** Semantic MCP server exposing every operation of the VA Forms API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-va.gov-forms-0.0.0-openapi";
const SERVER_VERSION = "0.0.0";

const findFormsSchema = z
  .object({
    query: z
      .string()
      .min(1)
      .optional()
      .describe("Filter forms by form number or title keyword, e.g. 10-10EZ"),
  })
  .strict();

const findFormByFormNameSchema = z
  .object({
    form_name: z
      .string()
      .min(1)
      .describe("Exact VA form name including prefixes and hyphens, e.g. 10-10EZ"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const body = error instanceof ApiError ? error.body : undefined;
  const detail = body === undefined ? message : `${message} ${JSON.stringify(body)}`;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${detail}` : detail }],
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
      name: "find_forms",
      description:
        "Return an index of all available VA forms, optionally filtered by form number or title keyword (GET /forms).",
      method: "GET",
      path: "/forms",
      operationId: "findForms",
      inputSchema: findFormsSchema,
      handler: (input) =>
        run(findFormsSchema, input, async (parsed): Promise<FormsIndexResponse> =>
          client.findForms({ query: parsed.query })
        ),
    },
    {
      name: "find_form_by_form_name",
      description:
        "Return a single VA form with full revision history by its exact form name (GET /forms/{form_name}).",
      method: "GET",
      path: "/forms/{form_name}",
      operationId: "findFormByFormName",
      inputSchema: findFormByFormNameSchema,
      handler: (input) =>
        run(findFormByFormNameSchema, input, async (parsed): Promise<FormShowResponse> =>
          client.findFormByFormName({ form_name: parsed.form_name })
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
