import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Element,
  type Comparison,
  type Screenshot,
  type Target,
  type SingleComparisonTest,
  type FullComparisonTest,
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

/** Semantic MCP server exposing every operation of the Screenshot Comparisons API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-crossbrowsertesting.com-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const idSchema = z.number().int().describe("Numeric CrossBrowserTesting identifier");

const commonQuery = {
  format: z
    .enum(["json", "jsonp"])
    .optional()
    .describe('The format of the returned data. Possible values are "json" or "jsonp".'),
  callback: z.string().min(1).optional().describe("Name of callback method for JSONP requests."),
  tolerance: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .describe(
      "Used as the basis for detecting box model differences in element positioning and dimensions that should be flagged and reported back to the comparison results. The default is 30px."
    ),
};

const testVersionsSchema = z
  .object({
    target_screenshot_test_id: idSchema.describe("test id of the target Screenshot Test"),
    target_version_id: idSchema.describe("version id of the target Screenshot Test"),
    base_version_id: idSchema.describe("version id of the base Screenshot Test"),
    ...commonQuery,
  })
  .strict();

const fullTestSchema = z
  .object({
    target_screenshot_test_id: idSchema.describe("test id of the target Screenshot Test"),
    target_version_id: idSchema.describe("version id of the target Screenshot Test"),
    base_result_id: idSchema.describe("result id of the base Screenshot Test"),
    ...commonQuery,
  })
  .strict();

const singleScreenshotSchema = z
  .object({
    target_screenshot_test_id: idSchema.describe("test id of the target Screenshot Test"),
    target_version_id: idSchema.describe("version id of the target Screenshot Test"),
    target_result_id: idSchema.describe("result id of the target Screenshot Test"),
    base_result_id: idSchema.describe("result id of the base Screenshot Test"),
    ...commonQuery,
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
      name: "compare_screenshot_test_versions",
      description:
        "Compare every browser of a target screenshot test version against the same browser in a base test version (many-to-many regression comparison).",
      method: "GET",
      path: "/screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/parallel/{base_version_id}",
      operationId: "compareScreenshotTestVersions",
      inputSchema: testVersionsSchema,
      handler: (input) =>
        run(testVersionsSchema, input, async (parsed): Promise<SingleComparisonTest[]> =>
          client.compareScreenshotTestVersions({
            target_screenshot_test_id: parsed.target_screenshot_test_id,
            target_version_id: parsed.target_version_id,
            base_version_id: parsed.base_version_id,
            format: parsed.format,
            callback: parsed.callback,
            tolerance: parsed.tolerance,
          })
        ),
    },
    {
      name: "compare_full_screenshot_test",
      description:
        "Compare all browsers of a target screenshot test version against a single base screenshot result (one-to-many comparison).",
      method: "GET",
      path: "/screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/{base_result_id}",
      operationId: "compareFullScreenshotTest",
      inputSchema: fullTestSchema,
      handler: (input) =>
        run(fullTestSchema, input, async (parsed): Promise<FullComparisonTest> =>
          client.compareFullScreenshotTest({
            target_screenshot_test_id: parsed.target_screenshot_test_id,
            target_version_id: parsed.target_version_id,
            base_result_id: parsed.base_result_id,
            format: parsed.format,
            callback: parsed.callback,
            tolerance: parsed.tolerance,
          })
        ),
    },
    {
      name: "compare_single_screenshot",
      description:
        "Compare one target screenshot result against one base screenshot result (one-to-one comparison).",
      method: "GET",
      path: "/screenshots/{target_screenshot_test_id}/{target_version_id}/{target_result_id}/comparison/{base_result_id}",
      operationId: "compareSingleScreenshot",
      inputSchema: singleScreenshotSchema,
      handler: (input) =>
        run(singleScreenshotSchema, input, async (parsed): Promise<SingleComparisonTest> =>
          client.compareSingleScreenshot({
            target_screenshot_test_id: parsed.target_screenshot_test_id,
            target_version_id: parsed.target_version_id,
            target_result_id: parsed.target_result_id,
            base_result_id: parsed.base_result_id,
            format: parsed.format,
            callback: parsed.callback,
            tolerance: parsed.tolerance,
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

export type {
  ClientOptions,
  Comparison,
  Element,
  Screenshot,
  Target,
  SingleComparisonTest,
  FullComparisonTest,
};
