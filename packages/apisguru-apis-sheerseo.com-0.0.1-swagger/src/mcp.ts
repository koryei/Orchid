import { z } from "zod";
import {
  ApiError,
  LOCALIZATION_CODES,
  OrchidClient,
  type ClientOptions,
  type CollectRequest,
  type LocalizationCode,
  type RankCollectResponse,
  type RankSubmitRequest,
  type RankSubmitResponse,
  type SerpCollectResponse,
  type SerpSubmitRequest,
  type SerpSubmitResponse,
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

/** Semantic MCP server exposing every operation of the SheerSEO API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sheerseo.com-0.0.1-swagger";
const SERVER_VERSION = "0.0.1";

function isLocalizationCode(value: string): value is LocalizationCode {
  return LOCALIZATION_CODES.some((code) => code === value);
}

const localizationCodeSchema = z
  .string()
  .min(1)
  .refine(isLocalizationCode, { message: "unsupported localization_code" })
  .describe("Country/language combination, e.g. us, uk or de");

const searchEngineSchema = z
  .enum(["google", "bing", "google_mobile"])
  .describe("Search engine to query");

const prioritySchema = z
  .enum(["low", "high"])
  .describe("Job priority; high costs double credits");

const taskIdsSchema = z
  .array(z.string().min(1))
  .min(1)
  .max(10)
  .describe("Task ids returned by the matching submit endpoint (1-10)");

const rankJobSchema = z
  .object({
    keyword: z.string().min(1).describe("keyword (search term)"),
    localization_code: localizationCodeSchema,
    domain: z.string().min(1).optional().describe("Domain whose rank should be checked"),
    localization_zip: z.string().optional().describe("Zip code used to localize results"),
    search_engine: searchEngineSchema.optional(),
  })
  .strict();

const serpJobSchema = z
  .object({
    keyword: z.string().min(1).describe("keyword (search term)"),
    localization_code: localizationCodeSchema,
    localization_zip: z.string().optional().describe("Zip code used to localize results"),
    search_engine: searchEngineSchema.optional(),
  })
  .strict();

const collectSchema = z.object({ task_ids: taskIdsSchema }).strict();

const rankSubmitSchema = z
  .object({
    tasks: z.array(rankJobSchema).min(1).max(1000).describe("Keyword RANK jobs (max 1000)"),
    priority: prioritySchema.optional(),
  })
  .strict();

const serpSubmitSchema = z
  .object({
    tasks: z.array(serpJobSchema).min(1).max(1000).describe("Keyword SERP jobs (max 1000)"),
    priority: prioritySchema.optional(),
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
      name: "rank_collect",
      description:
        "Collect finished keyword rank results for up to 10 task ids returned by rank_submit (POST /rank-collect).",
      method: "POST",
      path: "/rank-collect",
      operationId: "rankCollect",
      inputSchema: collectSchema,
      handler: (input) =>
        run(collectSchema, input, async (parsed): Promise<RankCollectResponse> =>
          client.rankCollect({ task_ids: parsed.task_ids } as CollectRequest)
        ),
    },
    {
      name: "rank_submit",
      description:
        "Submit up to 1000 keyword rank jobs and receive their task ids (POST /rank-submit).",
      method: "POST",
      path: "/rank-submit",
      operationId: "rankSubmit",
      inputSchema: rankSubmitSchema,
      handler: (input) =>
        run(rankSubmitSchema, input, async (parsed): Promise<RankSubmitResponse> =>
          client.rankSubmit(parsed as RankSubmitRequest)
        ),
    },
    {
      name: "serp_collect",
      description:
        "Collect finished SERP results for up to 10 task ids returned by serp_submit (POST /serp-collect).",
      method: "POST",
      path: "/serp-collect",
      operationId: "serpCollect",
      inputSchema: collectSchema,
      handler: (input) =>
        run(collectSchema, input, async (parsed): Promise<SerpCollectResponse> =>
          client.serpCollect({ task_ids: parsed.task_ids } as CollectRequest)
        ),
    },
    {
      name: "serp_submit",
      description:
        "Submit up to 1000 keyword SERP jobs and receive their task ids (POST /serp-submit).",
      method: "POST",
      path: "/serp-submit",
      operationId: "serpSubmit",
      inputSchema: serpSubmitSchema,
      handler: (input) =>
        run(serpSubmitSchema, input, async (parsed): Promise<SerpSubmitResponse> =>
          client.serpSubmit(parsed as SerpSubmitRequest)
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
