import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Dialect,
  type TranslationContents,
  type TranslationResult,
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

/** Semantic MCP server exposing every operation of the Starwars Translations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-funtranslations.com-starwars-2.3-swagger";
const SERVER_VERSION = "2.3.0";

const textSchema = z
  .string()
  .min(1)
  .max(10_000)
  .describe("English text to translate into the selected Starwars language");

const translateInputSchema = z.object({ text: textSchema }).strict();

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

interface DialectToolSpec {
  readonly name: string;
  readonly dialect: Dialect;
  readonly operationId: string;
  readonly description: string;
  readonly language: string;
}

const DIALECT_TOOLS: readonly DialectToolSpec[] = [
  {
    name: "translate_cheunh",
    dialect: "cheunh",
    operationId: "translateCheunh",
    description:
      "Translate English text into Cheunh, the Chiss language of the Starwars universe (GET /translate/cheunh).",
    language: "Cheunh",
  },
  {
    name: "translate_gungan",
    dialect: "gungan",
    operationId: "translateGungan",
    description: "Translate English text into the Gungan language spoken on Naboo (GET /translate/gungan).",
    language: "Gungan",
  },
  {
    name: "translate_huttese",
    dialect: "huttese",
    operationId: "translateHuttese",
    description: "Translate English text into Huttese, the language of the Hutts (GET /translate/huttese).",
    language: "Huttese",
  },
  {
    name: "translate_mandalorian",
    dialect: "mandalorian",
    operationId: "translateMandalorian",
    description:
      "Translate English text into Mando'a, the Mandalorian language (GET /translate/mandalorian).",
    language: "Mandalorian",
  },
  {
    name: "translate_sith",
    dialect: "sith",
    operationId: "translateSith",
    description: "Translate English text into Sith Speak, the language of the Sith order (GET /translate/sith).",
    language: "Sith",
  },
  {
    name: "translate_yoda",
    dialect: "yoda",
    operationId: "translateYoda",
    description: "Translate English text into Yoda Speak, the inverted syntax of Master Yoda (GET /translate/yoda).",
    language: "Yoda",
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DIALECT_TOOLS.map((spec) => {
    const inputSchema = translateInputSchema;
    return {
      name: spec.name,
      description: spec.description,
      method: "GET",
      path: `/translate/${spec.dialect}`,
      operationId: spec.operationId,
      inputSchema,
      handler: (input) =>
        run(inputSchema, input, async (parsed): Promise<TranslationResult> => {
          const result = await client.translate(spec.dialect, { text: parsed.text });
          const contents: TranslationContents = result.contents ?? {};
          if (contents.translated === undefined) {
            throw new Error(`No ${spec.language} translation returned by the API`);
          }
          return result;
        }),
    };
  });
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

export type { Dialect, TranslationContents, TranslationResult };
