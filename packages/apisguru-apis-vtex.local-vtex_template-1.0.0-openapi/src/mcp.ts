import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Pet,
  type Pets,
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

/** Semantic MCP server exposing every operation of the VTEX Pets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-vtex_template-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const listPetsSchema = z
  .object({
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("How many items to return at one time (max 100)"),
  })
  .strict();

const createPetsSchema = z
  .object({
    id: z.number().int().optional().describe("Numeric pet identifier"),
    name: z.string().min(1).optional().describe("Pet name"),
    tag: z.string().optional().describe("Free-form pet tag"),
  })
  .strict();

const showPetByIdSchema = z
  .object({
    petId: z.string().min(1).describe("The id of the pet to retrieve"),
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
      name: "list_pets",
      description: "List all pets, optionally limited to a page size from GET /pets.",
      method: "GET",
      path: "/pets",
      operationId: "listPets",
      inputSchema: listPetsSchema,
      handler: (input) =>
        run(listPetsSchema, input, async (parsed): Promise<Pets> =>
          client.listPets(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
    {
      name: "create_pets",
      description: "Create a pet from POST /pets and return the raw response body.",
      method: "POST",
      path: "/pets",
      operationId: "createPets",
      inputSchema: createPetsSchema,
      handler: (input) =>
        run(createPetsSchema, input, async (parsed): Promise<unknown> => {
          const body: Partial<Pet> = {};
          if (parsed.id !== undefined) {
            (body as { id?: number }).id = parsed.id;
          }
          if (parsed.name !== undefined) {
            (body as { name?: string }).name = parsed.name;
          }
          if (parsed.tag !== undefined) {
            (body as { tag?: string }).tag = parsed.tag;
          }
          return client.createPets(body);
        }),
    },
    {
      name: "show_pet_by_id",
      description: "Retrieve info for a specific pet from GET /pets/{petId}.",
      method: "GET",
      path: "/pets/{petId}",
      operationId: "showPetById",
      inputSchema: showPetByIdSchema,
      handler: (input) =>
        run(showPetByIdSchema, input, async (parsed): Promise<Pets> =>
          client.showPetById(parsed.petId)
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
