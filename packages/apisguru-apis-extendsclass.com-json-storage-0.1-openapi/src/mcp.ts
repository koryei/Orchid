import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CreateStatus,
  type DeleteStatus,
  type JsonObject,
  type JsonValue,
  type UpdateStatus,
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

/** Semantic MCP server exposing every operation of the JSON storage API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-extendsclass.com-json-storage-0.1-openapi";
const SERVER_VERSION = "0.1.0";

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const binIdSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9._~-]+$/, "Bin id may only contain letters, digits, '.', '_', '~' and '-'")
  .describe("Identifier of the bin, as returned by the create operation");

const securityKeySchema = z
  .string()
  .min(1)
  .max(4096)
  .optional()
  .describe("Security key of a private bin");

const dataSchema = jsonValueSchema.describe("JSON document stored in the bin");

const createInputSchema = z
  .object({
    data: dataSchema,
    key: securityKeySchema,
  })
  .strict();

const readInputSchema = z
  .object({
    id: binIdSchema,
    key: securityKeySchema,
  })
  .strict();

const writeInputSchema = z
  .object({
    id: binIdSchema,
    data: dataSchema,
    key: securityKeySchema,
  })
  .strict();

const deleteInputSchema = z
  .object({
    id: binIdSchema,
    key: securityKeySchema,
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
      name: "create_json_bin",
      description:
        "Store a JSON document and receive the new bin id and URI; pass a security key to make the bin private (POST /bin).",
      method: "POST",
      path: "/bin",
      operationId: "createBin",
      inputSchema: createInputSchema,
      handler: (input) =>
        run(createInputSchema, input, async (parsed): Promise<CreateStatus> =>
          client.createBin({ data: parsed.data, key: parsed.key })
        ),
    },
    {
      name: "get_json_bin",
      description: "Read back the JSON document stored in a bin by id (GET /bin/{id}).",
      method: "GET",
      path: "/bin/{id}",
      operationId: "getBin",
      inputSchema: readInputSchema,
      handler: (input) =>
        run(readInputSchema, input, async (parsed): Promise<JsonObject> =>
          client.getBin(parsed.id, { key: parsed.key })
        ),
    },
    {
      name: "update_json_bin",
      description: "Replace the JSON document stored in a bin by id (PUT /bin/{id}).",
      method: "PUT",
      path: "/bin/{id}",
      operationId: "updateBin",
      inputSchema: writeInputSchema,
      handler: (input) =>
        run(writeInputSchema, input, async (parsed): Promise<UpdateStatus> =>
          client.updateBin(parsed.id, { data: parsed.data, key: parsed.key })
        ),
    },
    {
      name: "patch_json_bin",
      description:
        "Partially update the JSON document stored in a bin using JSON Merge Patch semantics (PATCH /bin/{id}).",
      method: "PATCH",
      path: "/bin/{id}",
      operationId: "patchBin",
      inputSchema: writeInputSchema,
      handler: (input) =>
        run(writeInputSchema, input, async (parsed): Promise<UpdateStatus> =>
          client.patchBin(parsed.id, { data: parsed.data, key: parsed.key })
        ),
    },
    {
      name: "delete_json_bin",
      description: "Delete a bin by id, optionally presenting its security key (DELETE /bin/{id}).",
      method: "DELETE",
      path: "/bin/{id}",
      operationId: "deleteBin",
      inputSchema: deleteInputSchema,
      handler: (input) =>
        run(deleteInputSchema, input, async (parsed): Promise<DeleteStatus> =>
          client.deleteBin(parsed.id, { key: parsed.key })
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

export type { CreateStatus, DeleteStatus, JsonObject, JsonValue, UpdateStatus };
