import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TranslationResponse,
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

/** Semantic MCP server exposing every operation of the FunTranslations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-funtranslations.com-index-2.3-swagger";
const SERVER_VERSION = "0.0.1";

const textSchema = z
  .object({
    text: z.string().min(1).describe("Text to translate"),
  })
  .strict();

const morseAudioSchema = z
  .object({
    text: z.string().min(1).describe("Text to translate"),
    speed: z.number().int().min(1).describe("Audio speed (words per minute)"),
    tone: z.number().int().min(1).describe("Audio tone frequency (Hz)"),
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

type TextCall = (client: OrchidClient, text: string) => Promise<TranslationResponse>;

interface TextOperation {
  readonly name: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
  readonly call: TextCall;
}

const TEXT_OPERATIONS: readonly TextOperation[] = [
  {
    name: "translate_braille",
    path: "/translate/braille",
    operationId: "translateBraille",
    description: "Translate English text to Braille display characters from GET /translate/braille.",
    call: (client, text) => client.translateBraille(text),
  },
  {
    name: "translate_braille_dots",
    path: "/translate/braille/dots",
    operationId: "translateBrailleDots",
    description: "Show which Braille dots are enabled per letter from GET /translate/braille/dots.",
    call: (client, text) => client.translateBrailleDots(text),
  },
  {
    name: "translate_braille_html",
    path: "/translate/braille/html",
    operationId: "translateBrailleHtml",
    description: "Translate English text to Braille HTML entities from GET /translate/braille/html.",
    call: (client, text) => client.translateBrailleHtml(text),
  },
  {
    name: "translate_braille_image",
    path: "/translate/braille/image",
    operationId: "translateBrailleImage",
    description: "Translate English text to Braille image markup from GET /translate/braille/image.",
    call: (client, text) => client.translateBrailleImage(text),
  },
  {
    name: "translate_braille_unicode",
    path: "/translate/braille/unicode",
    operationId: "translateBrailleUnicode",
    description: "Translate English text to Braille Unicode characters from GET /translate/braille/unicode.",
    call: (client, text) => client.translateBrailleUnicode(text),
  },
  {
    name: "translate_brooklyn",
    path: "/translate/brooklyn",
    operationId: "translateBrooklyn",
    description: "Translate English to Brooklyn speak from GET /translate/brooklyn.",
    call: (client, text) => client.translateBrooklyn(text),
  },
  {
    name: "translate_chef",
    path: "/translate/chef",
    operationId: "translateChef",
    description: "Translate English to Swedish Chef speak from GET /translate/chef.",
    call: (client, text) => client.translateChef(text),
  },
  {
    name: "translate_cheunh",
    path: "/translate/cheunh",
    operationId: "translateCheunh",
    description: "Translate English to Star Wars Cheunh from GET /translate/cheunh.",
    call: (client, text) => client.translateCheunh(text),
  },
  {
    name: "translate_cockney",
    path: "/translate/cockney",
    operationId: "translateCockney",
    description: "Translate English to Cockney speak from GET /translate/cockney.",
    call: (client, text) => client.translateCockney(text),
  },
  {
    name: "translate_dolan",
    path: "/translate/dolan",
    operationId: "translateDolan",
    description: "Translate English to Dolan speak from GET /translate/dolan.",
    call: (client, text) => client.translateDolan(text),
  },
  {
    name: "translate_dothraki",
    path: "/translate/dothraki",
    operationId: "translateDothraki",
    description: "Translate English to Dothraki from GET /translate/dothraki.",
    call: (client, text) => client.translateDothraki(text),
  },
  {
    name: "translate_ermahgerd",
    path: "/translate/ermahgerd",
    operationId: "translateErmahgerd",
    description: "Translate English to ERMAHGERD from GET /translate/ermahgerd.",
    call: (client, text) => client.translateErmahgerd(text),
  },
  {
    name: "translate_ferb_latin",
    path: "/translate/ferblatin",
    operationId: "translateFerbLatin",
    description: "Translate English to Ferb Latin from GET /translate/ferblatin.",
    call: (client, text) => client.translateFerbLatin(text),
  },
  {
    name: "translate_fudd",
    path: "/translate/fudd",
    operationId: "translateFudd",
    description: "Translate English to Elmer Fudd speak from GET /translate/fudd.",
    call: (client, text) => client.translateFudd(text),
  },
  {
    name: "translate_gungan",
    path: "/translate/gungan",
    operationId: "translateGungan",
    description: "Translate English to Star Wars Gungan from GET /translate/gungan.",
    call: (client, text) => client.translateGungan(text),
  },
  {
    name: "translate_huttese",
    path: "/translate/huttese",
    operationId: "translateHuttese",
    description: "Translate English to Star Wars Huttese from GET /translate/huttese.",
    call: (client, text) => client.translateHuttese(text),
  },
  {
    name: "translate_jive",
    path: "/translate/jive",
    operationId: "translateJive",
    description: "Translate English to Jive speak from GET /translate/jive.",
    call: (client, text) => client.translateJive(text),
  },
  {
    name: "translate_klingon",
    path: "/translate/klingon",
    operationId: "translateKlingon",
    description: "Translate English to Star Trek Klingon from GET /translate/klingon.",
    call: (client, text) => client.translateKlingon(text),
  },
  {
    name: "translate_mandalorian",
    path: "/translate/mandalorian",
    operationId: "translateMandalorian",
    description: "Translate English to Star Wars Mandalorian from GET /translate/mandalorian.",
    call: (client, text) => client.translateMandalorian(text),
  },
  {
    name: "translate_minion",
    path: "/translate/minion",
    operationId: "translateMinion",
    description: "Translate English to Minion speak from GET /translate/minion.",
    call: (client, text) => client.translateMinion(text),
  },
  {
    name: "translate_morse",
    path: "/translate/morse",
    operationId: "translateMorse",
    description: "Translate English to Morse code from GET /translate/morse.",
    call: (client, text) => client.translateMorse(text),
  },
  {
    name: "translate_morse_to_english",
    path: "/translate/morse2english",
    operationId: "translateMorseToEnglish",
    description: "Translate Morse code to English from GET /translate/morse2english.",
    call: (client, text) => client.translateMorseToEnglish(text),
  },
  {
    name: "translate_old_english",
    path: "/translate/oldenglish",
    operationId: "translateOldEnglish",
    description: "Translate English to Old English from GET /translate/oldenglish.",
    call: (client, text) => client.translateOldEnglish(text),
  },
  {
    name: "translate_pig_latin",
    path: "/translate/piglatin",
    operationId: "translatePigLatin",
    description: "Translate English to Pig Latin from GET /translate/piglatin.",
    call: (client, text) => client.translatePigLatin(text),
  },
  {
    name: "translate_pirate",
    path: "/translate/pirate",
    operationId: "translatePirate",
    description: "Translate English to Pirate speak from GET /translate/pirate.",
    call: (client, text) => client.translatePirate(text),
  },
  {
    name: "translate_quenya",
    path: "/translate/quneya",
    operationId: "translateQuenya",
    description: "Translate English to Elvish Quenya from GET /translate/quneya.",
    call: (client, text) => client.translateQuenya(text),
  },
  {
    name: "translate_shakespeare",
    path: "/translate/shakespeare",
    operationId: "translateShakespeare",
    description: "Translate English to Shakespeare English from GET /translate/shakespeare.",
    call: (client, text) => client.translateShakespeare(text),
  },
  {
    name: "translate_sindarin",
    path: "/translate/sindarin",
    operationId: "translateSindarin",
    description: "Translate English to Elvish Sindarin from GET /translate/sindarin.",
    call: (client, text) => client.translateSindarin(text),
  },
  {
    name: "translate_sith",
    path: "/translate/sith",
    operationId: "translateSith",
    description: "Translate English to Sith speak from GET /translate/sith.",
    call: (client, text) => client.translateSith(text),
  },
  {
    name: "translate_uk_to_us",
    path: "/translate/uk2us",
    operationId: "translateUkToUs",
    description: "Translate UK English to US English from GET /translate/uk2us.",
    call: (client, text) => client.translateUkToUs(text),
  },
  {
    name: "translate_us_to_uk",
    path: "/translate/us2uk",
    operationId: "translateUsToUk",
    description: "Translate US English to UK English from GET /translate/us2uk.",
    call: (client, text) => client.translateUsToUk(text),
  },
  {
    name: "translate_valspeak",
    path: "/translate/valspeak",
    operationId: "translateValspeak",
    description: "Translate English to Valley speak from GET /translate/valspeak.",
    call: (client, text) => client.translateValspeak(text),
  },
  {
    name: "translate_valyrian",
    path: "/translate/valyrian",
    operationId: "translateValyrian",
    description: "Translate English to Valyrian from GET /translate/valyrian.",
    call: (client, text) => client.translateValyrian(text),
  },
  {
    name: "translate_vulcan",
    path: "/translate/vulcan",
    operationId: "translateVulcan",
    description: "Translate English to Star Trek Vulcan from GET /translate/vulcan.",
    call: (client, text) => client.translateVulcan(text),
  },
  {
    name: "translate_yoda",
    path: "/translate/yoda",
    operationId: "translateYoda",
    description: "Translate English to Yoda speak from GET /translate/yoda.",
    call: (client, text) => client.translateYoda(text),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const textTools: McpTool[] = TEXT_OPERATIONS.map((operation) => ({
    name: operation.name,
    description: operation.description,
    method: "GET",
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: textSchema,
    handler: (input) =>
      run(textSchema, input, async (parsed): Promise<TranslationResponse> =>
        operation.call(client, parsed.text)
      ),
  }));

  const morseAudioTool: McpTool = {
    name: "translate_morse_audio",
    description:
      "Translate English to Morse code audio at a given speed and tone from GET /translate/morse/audio.",
    method: "GET",
    path: "/translate/morse/audio",
    operationId: "translateMorseAudio",
    inputSchema: morseAudioSchema,
    handler: (input) =>
      run(morseAudioSchema, input, async (parsed): Promise<TranslationResponse> =>
        client.translateMorseAudio({ text: parsed.text, speed: parsed.speed, tone: parsed.tone })
      ),
  };

  return [...textTools, morseAudioTool];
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
