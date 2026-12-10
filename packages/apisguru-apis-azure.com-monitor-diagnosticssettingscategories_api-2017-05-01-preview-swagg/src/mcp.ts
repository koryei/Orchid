import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DiagnosticSettingsCategoryResource,
  type DiagnosticSettingsCategoryResourceCollection,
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

/** Semantic MCP server exposing every operation of the diagnostic settings categories API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-diagnosticssettingscategories_api-2017-05-01-preview-swagg";
const SERVER_VERSION = "0.0.1";

const CATEGORIES_PATH = "/{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories";
const CATEGORY_PATH = "/{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories/{name}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-05-01-preview");

const resourceUriSchema = z
  .string()
  .min(1)
  .describe("The identifier of the resource, e.g. subscriptions/{sub}/resourcegroups/{rg}/providers/{ns}/{type}/{name}");

const nameSchema = z.string().min(1).describe("The name of the diagnostic setting");

const categoriesListSchema = z
  .object({
    resourceUri: resourceUriSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const categoryGetSchema = z
  .object({
    resourceUri: resourceUriSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "diagnostic_settings_category_list",
      description:
        "Lists the diagnostic settings categories for the specified resource from GET " + `${CATEGORIES_PATH}.`,
      method: "GET",
      path: CATEGORIES_PATH,
      operationId: "DiagnosticSettingsCategory_List",
      inputSchema: categoriesListSchema,
      handler: (input) =>
        run(categoriesListSchema, input, async (parsed): Promise<DiagnosticSettingsCategoryResourceCollection> =>
          client.diagnosticSettingsCategoryList({
            resourceUri: parsed.resourceUri,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "diagnostic_settings_category_get",
      description:
        "Gets the diagnostic settings category for the specified resource from GET " + `${CATEGORY_PATH}.`,
      method: "GET",
      path: CATEGORY_PATH,
      operationId: "DiagnosticSettingsCategory_Get",
      inputSchema: categoryGetSchema,
      handler: (input) =>
        run(categoryGetSchema, input, async (parsed): Promise<DiagnosticSettingsCategoryResource> =>
          client.diagnosticSettingsCategoryGet({
            resourceUri: parsed.resourceUri,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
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
