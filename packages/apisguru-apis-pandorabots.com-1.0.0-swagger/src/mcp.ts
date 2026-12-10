import { z } from "zod";
import { ApiError, PandorabotsClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Pandorabots AIaaS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-pandorabots.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const appId = z.string().min(1).describe("Your Application ID");
const botname = z
  .string()
  .min(3)
  .max(64)
  .regex(/^[0-9a-z]+$/)
  .describe("Bot name: 3-64 characters, only numbers or lower-case letters [0-9][a-z]");
const fileKind = z
  .string()
  .min(1)
  .describe("File kind in the path: file (AIML), set, map, substitution, pdefaults, properties");
const filename = z
  .string()
  .min(1)
  .describe("File name without extension for non-AIML kinds, e.g. foobot.aiml or colors");
const fileContent = z
  .string()
  .describe("Raw file contents uploaded as the request body (application/xml)");

const talkFields = {
  input: z.string().min(1).max(500).describe("Message sent to the bot, up to 500 characters"),
  clientName: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[0-9a-z]+$/)
    .optional()
    .describe("End-user identifier, 3-64 characters of [0-9][a-z]"),
  sessionid: z.string().min(1).optional().describe("Session ID grouping interactions together"),
  recent: z.string().optional().describe("If true, fall back to a previous bot version when uncompiled"),
};

const atalkSchema = z
  .object({
    appId,
    botname,
    ...talkFields,
  })
  .strict();

const debugSchema = z
  .object({
    appId,
    botname,
    ...talkFields,
    that: z.string().optional().describe("Debug override of the bot memory 'that'"),
    topic: z.string().optional().describe("Debug override of the bot memory 'topic'"),
    extra: z.string().optional().describe("If true, return matched pattern, filename and template"),
    reset: z.string().optional().describe("If true, discard all predicate values held by the bot"),
    trace: z.string().optional().describe("If true, include AIML trace data in the response"),
    reload: z.string().optional().describe("If true, force a reload of the bot into memory"),
  })
  .strict();

const appOnlySchema = z.object({ appId }).strict();

const botOnlySchema = z.object({ appId, botname }).strict();

const listBotFilesSchema = z
  .object({
    appId,
    botname,
    returnFormat: z
      .string()
      .optional()
      .describe("Sent as the 'return' query parameter; 'zip' returns every bot file zipped"),
  })
  .strict();

const fileKindSchema = z.object({ appId, botname, fileKind }).strict();

const uploadFile2Schema = z.object({ appId, botname, fileKind, content: fileContent }).strict();

const fileSchema = z.object({ appId, botname, fileKind, filename }).strict();

const uploadFile1Schema = z
  .object({ appId, botname, fileKind, filename, content: fileContent })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
export function createMcpTools(client: PandorabotsClient): readonly McpTool[] {
  return [
    {
      name: "atalk_bot",
      description:
        "Anonymous talk: start a conversation with a bot and optionally mint a persistent end-user client_name (POST /atalk/{app_id}/{botname}).",
      method: "POST",
      path: "/atalk/{app_id}/{botname}",
      operationId: "atalkBot",
      inputSchema: atalkSchema,
      handler: (input) =>
        run(atalkSchema, input, (parsed) =>
          client.atalkBot(parsed.appId, parsed.botname, {
            input: parsed.input,
            clientName: parsed.clientName,
            sessionid: parsed.sessionid,
            recent: parsed.recent,
          })
        ),
    },
    {
      name: "list_bots",
      description: "Retrieve every bot belonging to your application (GET /bot/{app_id}).",
      method: "GET",
      path: "/bot/{app_id}",
      operationId: "listBots",
      inputSchema: appOnlySchema,
      handler: (input) => run(appOnlySchema, input, (parsed) => client.listBots(parsed.appId)),
    },
    {
      name: "create_bot",
      description: "Create a new bot instance under your application (PUT /bot/{app_id}/{botname}).",
      method: "PUT",
      path: "/bot/{app_id}/{botname}",
      operationId: "createBot",
      inputSchema: botOnlySchema,
      handler: (input) =>
        run(botOnlySchema, input, (parsed) => client.createBot(parsed.appId, parsed.botname)),
    },
    {
      name: "list_bot_files",
      description:
        "Retrieve the files associated with a bot, optionally zipped via returnFormat='zip' (GET /bot/{app_id}/{botname}).",
      method: "GET",
      path: "/bot/{app_id}/{botname}",
      operationId: "listBotFiles",
      inputSchema: listBotFilesSchema,
      handler: (input) =>
        run(listBotFilesSchema, input, (parsed) =>
          client.listBotFiles(parsed.appId, parsed.botname, { returnFormat: parsed.returnFormat })
        ),
    },
    {
      name: "delete_bot",
      description: "Delete a bot from the Pandorabots server (DELETE /bot/{app_id}/{botname}).",
      method: "DELETE",
      path: "/bot/{app_id}/{botname}",
      operationId: "deleteBot",
      inputSchema: botOnlySchema,
      handler: (input) =>
        run(botOnlySchema, input, (parsed) => client.deleteBot(parsed.appId, parsed.botname)),
    },
    {
      name: "compile_bot",
      description:
        "Compile a bot so its most recent uploaded files become available for talk (GET /bot/{app_id}/{botname}/verify).",
      method: "GET",
      path: "/bot/{app_id}/{botname}/verify",
      operationId: "compileBot",
      inputSchema: botOnlySchema,
      handler: (input) =>
        run(botOnlySchema, input, (parsed) => client.compileBot(parsed.appId, parsed.botname)),
    },
    {
      name: "upload_bot_file_2",
      description:
        "Upload a pdefaults or properties file for a bot (PUT /bot/{app_id}/{botname}/{file-kind}).",
      method: "PUT",
      path: "/bot/{app_id}/{botname}/{file-kind}",
      operationId: "uploadFile2",
      inputSchema: uploadFile2Schema,
      handler: (input) =>
        run(uploadFile2Schema, input, (parsed) =>
          client.uploadFile2(parsed.appId, parsed.botname, parsed.fileKind, parsed.content)
        ),
    },
    {
      name: "get_bot_file_2",
      description:
        "Retrieve a pdefaults or properties file of a bot (GET /bot/{app_id}/{botname}/{file-kind}).",
      method: "GET",
      path: "/bot/{app_id}/{botname}/{file-kind}",
      operationId: "getBotFile2",
      inputSchema: fileKindSchema,
      handler: (input) =>
        run(fileKindSchema, input, (parsed) =>
          client.getBotFile2(parsed.appId, parsed.botname, parsed.fileKind)
        ),
    },
    {
      name: "delete_bot_file_2",
      description:
        "Delete a pdefaults or properties file of a bot (DELETE /bot/{app_id}/{botname}/{file-kind}).",
      method: "DELETE",
      path: "/bot/{app_id}/{botname}/{file-kind}",
      operationId: "deleteBotFile2",
      inputSchema: fileKindSchema,
      handler: (input) =>
        run(fileKindSchema, input, (parsed) =>
          client.deleteBotFile2(parsed.appId, parsed.botname, parsed.fileKind)
        ),
    },
    {
      name: "upload_bot_file_1",
      description:
        "Upload an AIML, set, map or substitution file for a bot (PUT /bot/{app_id}/{botname}/{file-kind}/{filename}).",
      method: "PUT",
      path: "/bot/{app_id}/{botname}/{file-kind}/{filename}",
      operationId: "uploadFile1",
      inputSchema: uploadFile1Schema,
      handler: (input) =>
        run(uploadFile1Schema, input, (parsed) =>
          client.uploadFile1(
            parsed.appId,
            parsed.botname,
            parsed.fileKind,
            parsed.filename,
            parsed.content
          )
        ),
    },
    {
      name: "get_bot_file_1",
      description:
        "Retrieve an AIML, set, map or substitution file of a bot (GET /bot/{app_id}/{botname}/{file-kind}/{filename}).",
      method: "GET",
      path: "/bot/{app_id}/{botname}/{file-kind}/{filename}",
      operationId: "getBotFile1",
      inputSchema: fileSchema,
      handler: (input) =>
        run(fileSchema, input, (parsed) =>
          client.getBotFile1(parsed.appId, parsed.botname, parsed.fileKind, parsed.filename)
        ),
    },
    {
      name: "delete_bot_file_1",
      description:
        "Delete an AIML, set, map or substitution file of a bot (DELETE /bot/{app_id}/{botname}/{file-kind}/{filename}).",
      method: "DELETE",
      path: "/bot/{app_id}/{botname}/{file-kind}/{filename}",
      operationId: "deleteBotFile1",
      inputSchema: fileSchema,
      handler: (input) =>
        run(fileSchema, input, (parsed) =>
          client.deleteBotFile1(parsed.appId, parsed.botname, parsed.fileKind, parsed.filename)
        ),
    },
    {
      name: "debug_bot",
      description:
        "Debug a bot conversation with overridable that/topic, extra data, trace, reset and reload flags (POST /talk/{app_id}/{botname}).",
      method: "POST",
      path: "/talk/{app_id}/{botname}",
      operationId: "debugBot",
      inputSchema: debugSchema,
      handler: (input) =>
        run(debugSchema, input, (parsed) =>
          client.debugBot(parsed.appId, parsed.botname, {
            input: parsed.input,
            clientName: parsed.clientName,
            sessionid: parsed.sessionid,
            that: parsed.that,
            topic: parsed.topic,
            extra: parsed.extra,
            reset: parsed.reset,
            trace: parsed.trace,
            reload: parsed.reload,
            recent: parsed.recent,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PandorabotsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PandorabotsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PandorabotsClient());

export type { ClientOptions };
