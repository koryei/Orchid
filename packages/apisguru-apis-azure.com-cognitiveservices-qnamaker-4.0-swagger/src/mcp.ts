import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CreateKbDTO,
  type EndpointKeysDTO,
  type EndpointSettingsDTO,
  type EnvironmentType,
  type KeyType,
  type KnowledgebaseDTO,
  type KnowledgebasesDTO,
  type Operation,
  type QnADocumentsDTO,
  type ReplaceKbDTO,
  type UpdateKbOperationDTO,
  type WordAlterationsDTO,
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

/** Semantic MCP server exposing every operation of the QnAMaker API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-qnamaker-4.0-swagger";
const SERVER_VERSION = "0.0.1";

const KB_ID_PATH = "/knowledgebases/{kbId}";
const OPERATION_PATH = "/operations/{operationId}";
const KEY_TYPE_PATH = "/endpointkeys/{keyType}";
const DOWNLOAD_PATH = "/knowledgebases/{kbId}/{environment}/qna";

const metadataSchema = z
  .object({ name: z.string().min(1).max(100), value: z.string().min(1).max(500) })
  .strict();

const qnaSchema: z.ZodType<
  {
    answer: string;
    questions: readonly string[];
    id?: number;
    source?: string;
    metadata?: readonly { readonly name: string; readonly value: string }[];
  },
  z.ZodTypeDef,
  unknown
> = z
  .object({
    answer: z.string().min(1).max(25000).describe("Answer text"),
    questions: z
      .array(z.string())
      .min(1)
      .max(100)
      .describe("List of questions associated with the answer"),
    id: z.number().int().optional().describe("Unique id for the Q-A"),
    source: z.string().max(300).optional().describe("Source from which the Q-A was indexed"),
    metadata: z.array(metadataSchema).max(10).optional(),
  })
  .strict();

const wordAlterationsSchema = z
  .object({
    wordAlterations: z
      .array(z.object({ alterations: z.array(z.string()).min(1).max(20) }).strict())
      .max(10000)
      .describe("Collection of word alterations"),
  })
  .strict();

const endpointSettingsSchema = z
  .object({
    activeLearning: z
      .object({ enable: z.string().optional().describe("True/False string providing Active Learning") })
      .strict()
      .optional(),
  })
  .strict();

const createKbSchema = z
  .object({
    name: z.string().min(1).max(100).describe("Friendly name for the knowledgebase"),
    language: z.string().min(1).max(100).optional(),
    urls: z.array(z.string()).max(10).optional(),
    files: z
      .array(z.object({ fileName: z.string().min(1).max(200), fileUri: z.string() }).strict())
      .max(10)
      .optional(),
    qnaList: z.array(qnaSchema).max(1000).optional(),
    enableHierarchicalExtraction: z.boolean().optional(),
    defaultAnswerUsedForExtraction: z.string().min(1).max(300).optional(),
  })
  .strict();

const updateKbSchema = z
  .object({
    add: z
      .object({
        urls: z.array(z.string()).max(10).optional(),
        files: z
          .array(z.object({ fileName: z.string().min(1).max(200), fileUri: z.string() }).strict())
          .max(10)
          .optional(),
        qnaList: z.array(qnaSchema).optional(),
      })
      .strict()
      .optional(),
    delete: z
      .object({
        ids: z.array(z.number().int()).optional(),
        sources: z.array(z.string().min(1).max(300)).optional(),
      })
      .strict()
      .optional(),
    update: z
      .object({
        name: z.string().optional(),
        urls: z.array(z.string()).max(10).optional(),
        qnaList: z
          .array(
            z
              .object({
                id: z.number().int().min(0).max(2147483647).optional(),
                answer: z.string().optional(),
                source: z.string().max(300).optional(),
                questions: z
                  .object({ add: z.array(z.string()).max(100).optional(), delete: z.array(z.string()).max(100).optional() })
                  .strict()
                  .optional(),
                metadata: z
                  .object({ add: z.array(metadataSchema).max(100).optional(), delete: z.array(metadataSchema).max(100).optional() })
                  .strict()
                  .optional(),
                context: z
                  .object({
                    isContextOnly: z.boolean().optional(),
                    promptsToAdd: z
                      .array(
                        z
                          .object({
                            displayOrder: z.number().int().optional(),
                            displayText: z.string().max(200).optional(),
                            qnaId: z.number().int().optional(),
                          })
                          .strict()
                      )
                      .optional(),
                    promptsToDelete: z.array(z.number().int()).optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
    enableHierarchicalExtraction: z.boolean().optional(),
    defaultAnswerUsedForExtraction: z.string().min(1).max(300).optional(),
  })
  .strict();

const replaceKbSchema = z
  .object({ qnAList: z.array(qnaSchema).describe("List of Q-A to be uploaded") })
  .strict();

const kbIdSchema = z.object({ kbId: z.string().min(1).describe("Knowledgebase id") }).strict();

const downloadSchema = z
  .object({
    kbId: z.string().min(1).describe("Knowledgebase id"),
    environment: z.enum(["Prod", "Test"]).describe("Specifies whether environment is Test or Prod"),
  })
  .strict();

const refreshKeysSchema = z
  .object({ keyType: z.enum(["PrimaryKey", "SecondaryKey"]).describe("Type of key") })
  .strict();

const operationSchema = z
  .object({ operationId: z.string().min(1).describe("Operation id") })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "alterations_get",
      description: "Downloads alterations from runtime (GET /alterations).",
      method: "GET",
      path: "/alterations",
      operationId: "Alterations_Get",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(
          z.object({}).strict(),
          input,
          async (): Promise<WordAlterationsDTO> => client.alterationsGet()
        ),
    },
    {
      name: "alterations_replace",
      description: "Replaces alterations data (PUT /alterations).",
      method: "PUT",
      path: "/alterations",
      operationId: "Alterations_Replace",
      inputSchema: wordAlterationsSchema,
      handler: (input) =>
        run(wordAlterationsSchema, input, async (parsed): Promise<void> =>
          client.alterationsReplace(parsed as WordAlterationsDTO)
        ),
    },
    {
      name: "endpoint_settings_get_settings",
      description: "Gets endpoint settings for an endpoint (GET /endpointSettings).",
      method: "GET",
      path: "/endpointSettings",
      operationId: "EndpointSettings_GetSettings",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(
          z.object({}).strict(),
          input,
          async (): Promise<EndpointSettingsDTO> => client.endpointSettingsGetSettings()
        ),
    },
    {
      name: "endpoint_settings_update_settings",
      description: "Updates endpoint settings for an endpoint (PATCH /endpointSettings).",
      method: "PATCH",
      path: "/endpointSettings",
      operationId: "EndpointSettings_UpdateSettings",
      inputSchema: endpointSettingsSchema,
      handler: (input) =>
        run(endpointSettingsSchema, input, async (parsed): Promise<string> =>
          client.endpointSettingsUpdateSettings(parsed as EndpointSettingsDTO)
        ),
    },
    {
      name: "endpoint_keys_get_keys",
      description: "Gets endpoint keys for an endpoint (GET /endpointkeys).",
      method: "GET",
      path: "/endpointkeys",
      operationId: "EndpointKeys_GetKeys",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(
          z.object({}).strict(),
          input,
          async (): Promise<EndpointKeysDTO> => client.endpointKeysGetKeys()
        ),
    },
    {
      name: "endpoint_keys_refresh_keys",
      description: `Re-generates an endpoint key (PATCH ${KEY_TYPE_PATH}).`,
      method: "PATCH",
      path: KEY_TYPE_PATH,
      operationId: "EndpointKeys_RefreshKeys",
      inputSchema: refreshKeysSchema,
      handler: (input) =>
        run(refreshKeysSchema, input, async (parsed): Promise<EndpointKeysDTO> =>
          client.endpointKeysRefreshKeys({ keyType: parsed.keyType as KeyType })
        ),
    },
    {
      name: "knowledgebase_list_all",
      description: "Gets all knowledgebases for a user (GET /knowledgebases).",
      method: "GET",
      path: "/knowledgebases",
      operationId: "Knowledgebase_ListAll",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(
          z.object({}).strict(),
          input,
          async (): Promise<KnowledgebasesDTO> => client.knowledgebaseListAll()
        ),
    },
    {
      name: "knowledgebase_create",
      description: "Asynchronous operation to create a new knowledgebase (POST /knowledgebases/create).",
      method: "POST",
      path: "/knowledgebases/create",
      operationId: "Knowledgebase_Create",
      inputSchema: createKbSchema,
      handler: (input) =>
        run(createKbSchema, input, async (parsed): Promise<Operation> =>
          client.knowledgebaseCreate(parsed as unknown as CreateKbDTO)
        ),
    },
    {
      name: "knowledgebase_get_details",
      description: `Gets details of a specific knowledgebase (GET ${KB_ID_PATH}).`,
      method: "GET",
      path: KB_ID_PATH,
      operationId: "Knowledgebase_GetDetails",
      inputSchema: kbIdSchema,
      handler: (input) =>
        run(kbIdSchema, input, async (parsed): Promise<KnowledgebaseDTO> =>
          client.knowledgebaseGetDetails({ kbId: parsed.kbId })
        ),
    },
    {
      name: "knowledgebase_update",
      description: `Asynchronous operation to modify a knowledgebase (PATCH ${KB_ID_PATH}).`,
      method: "PATCH",
      path: KB_ID_PATH,
      operationId: "Knowledgebase_Update",
      inputSchema: z.object({ kbId: z.string().min(1), body: updateKbSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ kbId: z.string().min(1), body: updateKbSchema }).strict(),
          input,
          async (parsed): Promise<Operation> =>
            client.knowledgebaseUpdate(
              { kbId: parsed.kbId },
              parsed.body as unknown as UpdateKbOperationDTO
            )
        ),
    },
    {
      name: "knowledgebase_publish",
      description: `Publishes all changes in the test index to the production index (POST ${KB_ID_PATH}).`,
      method: "POST",
      path: KB_ID_PATH,
      operationId: "Knowledgebase_Publish",
      inputSchema: kbIdSchema,
      handler: (input) =>
        run(kbIdSchema, input, async (parsed): Promise<void> =>
          client.knowledgebasePublish({ kbId: parsed.kbId })
        ),
    },
    {
      name: "knowledgebase_replace",
      description: `Replaces knowledgebase contents (PUT ${KB_ID_PATH}).`,
      method: "PUT",
      path: KB_ID_PATH,
      operationId: "Knowledgebase_Replace",
      inputSchema: z.object({ kbId: z.string().min(1), body: replaceKbSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ kbId: z.string().min(1), body: replaceKbSchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.knowledgebaseReplace(
              { kbId: parsed.kbId },
              parsed.body as unknown as ReplaceKbDTO
            )
        ),
    },
    {
      name: "knowledgebase_delete",
      description: `Deletes the knowledgebase and all its data (DELETE ${KB_ID_PATH}).`,
      method: "DELETE",
      path: KB_ID_PATH,
      operationId: "Knowledgebase_Delete",
      inputSchema: kbIdSchema,
      handler: (input) =>
        run(kbIdSchema, input, async (parsed): Promise<void> =>
          client.knowledgebaseDelete({ kbId: parsed.kbId })
        ),
    },
    {
      name: "knowledgebase_download",
      description: `Downloads the knowledgebase for a given environment (GET ${DOWNLOAD_PATH}).`,
      method: "GET",
      path: DOWNLOAD_PATH,
      operationId: "Knowledgebase_Download",
      inputSchema: downloadSchema,
      handler: (input) =>
        run(downloadSchema, input, async (parsed): Promise<QnADocumentsDTO> =>
          client.knowledgebaseDownload({
            kbId: parsed.kbId,
            environment: parsed.environment as EnvironmentType,
          })
        ),
    },
    {
      name: "operations_get_details",
      description: `Gets details of a specific long running operation (GET ${OPERATION_PATH}).`,
      method: "GET",
      path: OPERATION_PATH,
      operationId: "Operations_GetDetails",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<Operation> =>
          client.operationsGetDetails({ operationId: parsed.operationId })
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
