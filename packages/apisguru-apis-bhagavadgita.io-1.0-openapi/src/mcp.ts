import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Chapter,
  type ChapterResponse,
  type ChaptersResponse,
  type TokenResponse,
  type Verse,
  type VerseResponse,
  type VersesResponse,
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

/** Semantic MCP server exposing every operation of the Bhagavad Gita API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bhagavadgita.io-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const accessTokenSchema = z
  .string()
  .min(1)
  .describe("Your app's access token obtained from POST /auth/oauth/token");

const languageSchema = z
  .enum(["hi"])
  .optional()
  .describe("Language to query; leave blank for English");

const chapterNumberSchema = z
  .number()
  .int()
  .min(1)
  .max(18)
  .describe("Chapter number of the Bhagavad Gita (1-18)");

const verseNumberSchema = z
  .union([z.string().min(1), z.number().int().min(1)])
  .describe("Verse number inside the chapter");

const authInputSchema = z
  .object({ accessToken: accessTokenSchema, language: languageSchema })
  .strict();

const chapterInputSchema = z
  .object({ accessToken: accessTokenSchema, chapterNumber: chapterNumberSchema, language: languageSchema })
  .strict();

const chapterVerseInputSchema = z
  .object({
    accessToken: accessTokenSchema,
    chapterNumber: chapterNumberSchema,
    verseNumber: verseNumberSchema,
    language: languageSchema,
  })
  .strict();

const tokenInputSchema = z
  .object({
    clientId: z.string().min(1).describe("Your app's client id from the API dashboard"),
    clientSecret: z.string().min(1).describe("Your app's client secret from the API dashboard"),
    grantType: z
      .string()
      .min(1)
      .optional()
      .describe("OAuth grant type, defaults to client_credentials"),
    scope: z.string().min(1).optional().describe("Requested resources, defaults to 'verse chapter'"),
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
      name: "get_chapters",
      description:
        "List all 18 chapters of the Bhagavad Gita with their names, meanings and verse counts (GET /api/v1/chapters).",
      method: "GET",
      path: "/api/v1/chapters",
      operationId: "getChapters",
      inputSchema: authInputSchema,
      handler: (input) =>
        run(authInputSchema, input, async (parsed): Promise<ChaptersResponse> =>
          client.getChapters({ accessToken: parsed.accessToken, language: parsed.language })
        ),
    },
    {
      name: "get_chapter",
      description:
        "Fetch metadata for a single chapter of the Bhagavad Gita by chapter number (GET /api/v1/chapters/{chapter_number}).",
      method: "GET",
      path: "/api/v1/chapters/{chapter_number}",
      operationId: "getChapter",
      inputSchema: chapterInputSchema,
      handler: (input) =>
        run(chapterInputSchema, input, async (parsed): Promise<ChapterResponse> =>
          client.getChapter({
            accessToken: parsed.accessToken,
            chapterNumber: parsed.chapterNumber,
            language: parsed.language,
          })
        ),
    },
    {
      name: "get_chapter_verses",
      description:
        "List every verse of a chapter, with Sanskrit text, transliteration, meaning and word-by-word gloss (GET /api/v1/chapters/{chapter_number}/verses).",
      method: "GET",
      path: "/api/v1/chapters/{chapter_number}/verses",
      operationId: "getChapterVerses",
      inputSchema: chapterInputSchema,
      handler: (input) =>
        run(chapterInputSchema, input, async (parsed): Promise<VersesResponse> =>
          client.getChapterVerses({
            accessToken: parsed.accessToken,
            chapterNumber: parsed.chapterNumber,
            language: parsed.language,
          })
        ),
    },
    {
      name: "get_chapter_verse",
      description:
        "Fetch one specific verse from a chapter by chapter and verse number (GET /api/v1/chapters/{chapter_number}/verses/{verse_number}).",
      method: "GET",
      path: "/api/v1/chapters/{chapter_number}/verses/{verse_number}",
      operationId: "getChapterVerse",
      inputSchema: chapterVerseInputSchema,
      handler: (input) =>
        run(chapterVerseInputSchema, input, async (parsed): Promise<VerseResponse> =>
          client.getChapterVerse({
            accessToken: parsed.accessToken,
            chapterNumber: parsed.chapterNumber,
            verseNumber: parsed.verseNumber,
            language: parsed.language,
          })
        ),
    },
    {
      name: "get_verses",
      description:
        "List all 700 verses of the Bhagavad Gita with text, transliteration, meaning and word-by-word gloss (GET /api/v1/verses).",
      method: "GET",
      path: "/api/v1/verses",
      operationId: "getVerses",
      inputSchema: authInputSchema,
      handler: (input) =>
        run(authInputSchema, input, async (parsed): Promise<VersesResponse> =>
          client.getVerses({ accessToken: parsed.accessToken, language: parsed.language })
        ),
    },
    {
      name: "create_access_token",
      description:
        "Exchange OAuth client credentials for a bearer access token usable as access_token on the read endpoints (POST /auth/oauth/token).",
      method: "POST",
      path: "/auth/oauth/token",
      operationId: "createAccessToken",
      inputSchema: tokenInputSchema,
      handler: (input) =>
        run(tokenInputSchema, input, async (parsed): Promise<TokenResponse> =>
          client.createAccessToken({
            clientId: parsed.clientId,
            clientSecret: parsed.clientSecret,
            grantType: parsed.grantType,
            scope: parsed.scope,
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

export type { Chapter, Verse };
