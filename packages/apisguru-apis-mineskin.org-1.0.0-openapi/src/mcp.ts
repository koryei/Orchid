import { z } from "zod";
import {
  MineSkinClient,
  MineSkinError,
  type ClientOptions,
  type GeneratedSkin,
  type SkinInfo,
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

/** Semantic MCP server exposing every operation of the MineSkin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mineskin.org-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const emptySchema = z.object({}).strict();

const generateOptionsShape = {
  model: z.enum(["steve", "slim"]).optional().describe("Deprecated legacy model selector"),
  name: z.string().max(20).optional().describe("Skin name (max 20 characters)"),
  variant: z.enum(["classic", "slim"]).optional().describe("Skin variant, auto-detected when omitted"),
  visibility: z
    .union([z.literal(0), z.literal(1)])
    .optional()
    .describe("0 for public (default), 1 for private"),
};

const uploadSchema = z
  .object({
    file: z.string().min(1).describe("Base64 or data-URL encoded PNG skin payload"),
    ...generateOptionsShape,
  })
  .strict();

const urlSchema = z
  .object({
    url: z.string().url().describe("Publicly reachable image URL of the skin"),
    ...generateOptionsShape,
  })
  .strict();

const userSchema = z
  .object({
    uuid: z.string().min(32).max(36).describe("Minecraft account UUID (32 or 36 characters)"),
    ...generateOptionsShape,
  })
  .strict();

const idSchema = z.object({ id: z.number().int().nonnegative().describe("Numeric skin id") }).strict();

const pageSchema = z
  .object({
    page: z
      .number()
      .int()
      .positive()
      .describe("Page number, or the uuid of the last skin of the previous page"),
  })
  .strict();

const uuidSchema = z
  .object({ uuid: z.string().min(1).max(64).describe("Skin or account UUID") })
  .strict();

const nameSchema = z
  .object({ name: z.string().min(1).max(32).describe("Minecraft user name") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof MineSkinError ? error.status : 0;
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
export function createMcpTools(client: MineSkinClient): readonly McpTool[] {
  return [
    {
      name: "generate_from_upload",
      description:
        "Generate a skin from an uploaded image file (POST /generate/upload). Accepts the file as a base64 or data-URL string plus optional name, variant, visibility and model.",
      method: "POST",
      path: "/generate/upload",
      operationId: "generateFromUpload",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed): Promise<GeneratedSkin> =>
          client.generateFromUpload(parsed.file, parsed)
        ),
    },
    {
      name: "generate_from_url",
      description:
        "Generate a skin from a publicly reachable image URL (POST /generate/url) with optional name, variant, visibility and model.",
      method: "POST",
      path: "/generate/url",
      operationId: "generateFromUrl",
      inputSchema: urlSchema,
      handler: (input) =>
        run(urlSchema, input, async (parsed): Promise<GeneratedSkin> =>
          client.generateFromUrl(parsed.url, parsed)
        ),
    },
    {
      name: "generate_from_user",
      description:
        "Generate a skin from a Minecraft account UUID (POST /generate/user) with optional name, variant, visibility and model.",
      method: "POST",
      path: "/generate/user",
      operationId: "generateFromUser",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<GeneratedSkin> =>
          client.generateFromUser(parsed.uuid, parsed)
        ),
    },
    {
      name: "get_delay",
      description:
        "Get the current rate-limit delay for the requesting client, including the next allowed request timestamp (GET /get/delay).",
      method: "GET",
      path: "/get/delay",
      operationId: "getDelay",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getDelay()),
    },
    {
      name: "get_skin_by_id",
      description: "Look up a skin by its numeric id (GET /get/id/{id}). Deprecated: prefer get_skin_by_uuid.",
      method: "GET",
      path: "/get/id/{id}",
      operationId: "getSkinById",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<SkinInfo> => client.getSkinById(parsed.id)),
    },
    {
      name: "list_skins",
      description:
        "List generated skins page by page (GET /get/list/{page}); pass a page number or the uuid of the last skin of the previous page.",
      method: "GET",
      path: "/get/list/{page}",
      operationId: "listSkins",
      inputSchema: pageSchema,
      handler: (input) => run(pageSchema, input, async (parsed) => client.listSkins(parsed.page)),
    },
    {
      name: "get_skin_by_uuid",
      description: "Look up a skin by UUID (GET /get/uuid/{uuid}).",
      method: "GET",
      path: "/get/uuid/{uuid}",
      operationId: "getSkinByUuid",
      inputSchema: uuidSchema,
      handler: (input) =>
        run(uuidSchema, input, async (parsed): Promise<SkinInfo> =>
          client.getSkinByUuid(parsed.uuid)
        ),
    },
    {
      name: "validate_name",
      description: "Validate a Minecraft user name and resolve its UUID (GET /validate/name/{name}).",
      method: "GET",
      path: "/validate/name/{name}",
      operationId: "validateName",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.validateName(parsed.name)),
    },
    {
      name: "validate_uuid",
      description: "Validate a Minecraft account UUID and resolve its name (GET /validate/uuid/{uuid}).",
      method: "GET",
      path: "/validate/uuid/{uuid}",
      operationId: "validateUuid",
      inputSchema: uuidSchema,
      handler: (input) =>
        run(uuidSchema, input, async (parsed) => client.validateUuid(parsed.uuid)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MineSkinClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MineSkinClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MineSkinClient());

export type { ClientOptions };
