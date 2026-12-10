import { z } from "zod";
import {
  ApiError,
  TsapiClient,
  type ClientOptions,
  type Interview,
  type SurveyDetail,
  type SurveyMetadata,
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

/** Semantic MCP server exposing every operation of the TSAPI survey API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-tsapi.net-v1-openapi";
const SERVER_VERSION = "0.0.1";

const surveyIdSchema = z
  .string()
  .uuid()
  .describe("Survey identifier (UUID), e.g. 3f0b8a1c-9d2e-4c7f-8a51-6b1e2d4c9f08");

const listSurveysSchema = z.object({}).strict();

const listInterviewsSchema = z
  .object({
    surveyId: surveyIdSchema,
    start: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Zero-based offset of the first interview to return"),
    maxLength: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Maximum number of interview records to return"),
  })
  .strict();

const surveyMetadataSchema = z.object({ surveyId: surveyIdSchema }).strict();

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
export function createMcpTools(client: TsapiClient): readonly McpTool[] {
  return [
    {
      name: "list_surveys",
      description: "Returns a list of available surveys from GET /Surveys.",
      method: "GET",
      path: "/Surveys",
      operationId: "listSurveys",
      inputSchema: listSurveysSchema,
      handler: (input) =>
        run(listSurveysSchema, input, async (): Promise<SurveyDetail[]> => client.listSurveys()),
    },
    {
      name: "list_interviews",
      description:
        "Fetches some interview records for a specific survey from GET /Surveys/{surveyId}/Interviews with optional start/maxLength paging.",
      method: "GET",
      path: "/Surveys/{surveyId}/Interviews",
      operationId: "listInterviews",
      inputSchema: listInterviewsSchema,
      handler: (input) =>
        run(
          listInterviewsSchema,
          input,
          async (parsed): Promise<Interview[]> =>
            client.listInterviews(parsed.surveyId, { start: parsed.start, maxLength: parsed.maxLength })
        ),
    },
    {
      name: "get_survey_metadata",
      description:
        "Fetches the metadata (variables, languages, hierarchies) for a specific survey from GET /Surveys/{surveyId}/Metadata.",
      method: "GET",
      path: "/Surveys/{surveyId}/Metadata",
      operationId: "getSurveyMetadata",
      inputSchema: surveyMetadataSchema,
      handler: (input) =>
        run(
          surveyMetadataSchema,
          input,
          async (parsed): Promise<SurveyMetadata> => client.getSurveyMetadata(parsed.surveyId)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TsapiClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TsapiClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TsapiClient());

export type { ClientOptions };
