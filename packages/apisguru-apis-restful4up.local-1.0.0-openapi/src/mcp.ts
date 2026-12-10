import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplyYaraRuleResult,
  type ClientOptions,
  type EmulationOutputResponse,
  type YaraRuleResponse,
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

/** Semantic MCP server exposing every operation of the RESTful4Up API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-restful4up.local-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const fileSchema = z.string().min(1).describe("Base64 encoded file content to analyse");
const filenameSchema = z.string().min(1).optional().describe("Optional file name for the upload");
const flagSchema = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .optional()
  .describe("Whether the executable must be unpacked before analysis");

const applyYaraRulesSchema = z
  .object({
    file: fileSchema,
    filename: filenameSchema,
    rules: z
      .array(z.string().min(1))
      .min(1)
      .max(10)
      .describe("YARA rules as BASE-64 encoded strings (1 to 10 rules)"),
    isUnpackingRequired: flagSchema,
  })
  .strict();

const cleanSchema = z.object({}).strict();

const emulationOutputSchema = z
  .object({
    file: fileSchema,
    filename: filenameSchema,
  })
  .strict();

const generatePartialYaraRuleSchema = z
  .object({
    file: fileSchema,
    filename: filenameSchema,
    isUnpackingRequired: flagSchema,
    minimumStringLength: z
      .union([z.string(), z.number()])
      .optional()
      .describe("Minimum length of the extracted strings"),
    stringsToIgnore: z
      .array(z.string())
      .max(1000)
      .optional()
      .describe("Strings that must be excluded from the generated rule"),
  })
  .strict();

const unpackSchema = z
  .object({
    file: fileSchema,
    filename: filenameSchema,
  })
  .strict();

function decodeFile(content: string): Uint8Array {
  const binary = atob(content);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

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

function toBase64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = "";
  for (const byte of view) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "apply_yara_rules",
      description:
        "Apply up to 10 BASE-64 encoded YARA rules to an executable and return the matched rules (POST /apply-yara-rules).",
      method: "POST",
      path: "/apply-yara-rules",
      operationId: "applyYaraRules",
      inputSchema: applyYaraRulesSchema,
      handler: (input) =>
        run(applyYaraRulesSchema, input, async (parsed): Promise<ApplyYaraRuleResult> =>
          client.applyYaraRules({
            file: decodeFile(parsed.file),
            filename: parsed.filename,
            rules: parsed.rules,
            isUnpackingRequired: parsed.isUnpackingRequired,
          })
        ),
    },
    {
      name: "clean_uploads",
      description: "Delete every previously uploaded file from the server (HEAD /clean, 204 No Content).",
      method: "HEAD",
      path: "/clean",
      operationId: "clean",
      inputSchema: cleanSchema,
      handler: (input) =>
        run(cleanSchema, input, async (): Promise<{ cleaned: boolean }> => {
          await client.clean();
          return { cleaned: true };
        }),
    },
    {
      name: "emulation_output",
      description:
        "Return the emulation output captured while unpacking an executable (POST /emulation-output).",
      method: "POST",
      path: "/emulation-output",
      operationId: "emulationOutput",
      inputSchema: emulationOutputSchema,
      handler: (input) =>
        run(emulationOutputSchema, input, async (parsed): Promise<EmulationOutputResponse> =>
          client.emulationOutput({ file: decodeFile(parsed.file), filename: parsed.filename })
        ),
    },
    {
      name: "generate_partial_yara_rule",
      description:
        "Generate a partial YARA rule (without the condition section) for an executable (POST /generate-partial-yara-rules).",
      method: "POST",
      path: "/generate-partial-yara-rules",
      operationId: "generatePartialYaraRule",
      inputSchema: generatePartialYaraRuleSchema,
      handler: (input) =>
        run(generatePartialYaraRuleSchema, input, async (parsed): Promise<YaraRuleResponse> =>
          client.generatePartialYaraRule({
            file: decodeFile(parsed.file),
            filename: parsed.filename,
            isUnpackingRequired: parsed.isUnpackingRequired,
            minimumStringLength: parsed.minimumStringLength,
            stringsToIgnore: parsed.stringsToIgnore,
          })
        ),
    },
    {
      name: "unpack_file",
      description:
        "Unpack an executable and return the unpacked binary as BASE-64 (POST /unpack).",
      method: "POST",
      path: "/unpack",
      operationId: "unpack",
      inputSchema: unpackSchema,
      handler: (input) =>
        run(unpackSchema, input, async (parsed): Promise<{ data: string }> => {
          const bytes = await client.unpack({
            file: decodeFile(parsed.file),
            filename: parsed.filename,
          });
          return { data: toBase64(bytes) };
        }),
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
