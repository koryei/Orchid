import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CommonParams } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Translation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-translate-v3beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return an indented response"),
  quotaUser: z.string().min(1).optional().describe("Opaque quota identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const listShape = {
  filter: z.string().min(1).optional().describe("AIP-160 filter expression"),
  pageSize: z.number().int().positive().optional().describe("Maximum number of results per page"),
  pageToken: z.string().min(1).optional().describe("Token for the next page of results"),
};

const nameSchema = z
  .object({
    name: z.string().min(1).describe("Resource name, e.g. projects/demo/locations/global/operations/abc"),
    ...commonShape,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("Resource that owns the locations collection"),
    ...listShape,
    ...commonShape,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("Name of the operation's parent resource"),
    ...listShape,
    ...commonShape,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("Name of the operation resource to cancel"),
    body: z.record(z.never()).optional().describe("The CancelOperationRequest payload"),
    ...commonShape,
  })
  .strict();

const waitOperationSchema = z
  .object({
    name: z.string().min(1).describe("Name of the operation resource to wait on"),
    body: z
      .object({ timeout: z.string().min(1).optional().describe("Maximum duration to wait") })
      .strict()
      .optional()
      .describe("The WaitOperationRequest payload"),
    ...commonShape,
  })
  .strict();

const listGlossariesSchema = z
  .object({
    parent: z.string().min(1).describe("Project from which to list glossaries"),
    ...listShape,
    ...commonShape,
  })
  .strict();

const glossaryConfigSchema = z
  .object({
    glossary: z.string().min(1).optional().describe("Glossary resource name"),
    ignoreCase: z.boolean().optional().describe("Match glossary terms case-insensitively"),
  })
  .strict();

const glossariesMap = z.record(glossaryConfigSchema).optional().describe("Glossaries keyed by target language code");
const modelsMap = z.record(z.string().min(1)).optional().describe("Models keyed by target language code");

const createGlossarySchema = z
  .object({
    parent: z.string().min(1).describe("The project name"),
    glossary: z
      .object({
        name: z.string().min(1).optional().describe("Resource name of the glossary"),
        languagePair: z
          .object({
            sourceLanguageCode: z.string().min(1).optional().describe("Source BCP-47 language code"),
            targetLanguageCode: z.string().min(1).optional().describe("Target BCP-47 language code"),
          })
          .strict()
          .optional(),
        languageCodesSet: z
          .object({ languageCodes: z.array(z.string().min(1)).min(2).optional() })
          .strict()
          .optional(),
        inputConfig: z
          .object({ gcsSource: z.object({ inputUri: z.string().min(1).optional() }).strict().optional() })
          .strict()
          .optional()
          .describe("Where the glossary terms are read from"),
      })
      .strict()
      .describe("The Glossary resource to create"),
    ...commonShape,
  })
  .strict();

const supportedLanguagesSchema = z
  .object({
    parent: z.string().min(1).describe("Project or location to query"),
    displayLanguageCode: z.string().min(1).optional().describe("Language for human readable names"),
    model: z.string().min(1).optional().describe("Model whose supported languages are returned"),
    ...commonShape,
  })
  .strict();

const gcsSourceSchema = z.object({ inputUri: z.string().min(1).optional() }).strict();
const gcsDestinationSchema = z.object({ outputUriPrefix: z.string().min(1).optional() }).strict();

const batchTranslateDocumentSchema = z
  .object({
    parent: z.string().min(1).describe("Location to make a regional call"),
    body: z
      .object({
        sourceLanguageCode: z.string().min(1).optional(),
        targetLanguageCodes: z.array(z.string().min(1)).min(1).max(10).optional(),
        inputConfigs: z.array(z.object({ gcsSource: gcsSourceSchema.optional() }).strict()).min(1).optional(),
        outputConfig: z.object({ gcsDestination: gcsDestinationSchema.optional() }).strict().optional(),
        glossaries: glossariesMap,
        models: modelsMap,
        formatConversions: z.record(z.string().min(1)).optional(),
        customizedAttribution: z.string().min(1).optional(),
        enableRotationCorrection: z.boolean().optional(),
        enableShadowRemovalNativePdf: z.boolean().optional(),
      })
      .strict()
      .describe("The BatchTranslateDocumentRequest payload"),
    ...commonShape,
  })
  .strict();

const batchTranslateTextSchema = z
  .object({
    parent: z.string().min(1).describe("Location to make a call"),
    body: z
      .object({
        sourceLanguageCode: z.string().min(1).optional(),
        targetLanguageCodes: z.array(z.string().min(1)).min(1).max(10).optional(),
        inputConfigs: z
          .array(z.object({ gcsSource: gcsSourceSchema.optional(), mimeType: z.string().min(1).optional() }).strict())
          .min(1)
          .optional(),
        outputConfig: z.object({ gcsDestination: gcsDestinationSchema.optional() }).strict().optional(),
        glossaries: glossariesMap,
        models: modelsMap,
        labels: z.record(z.string()).optional(),
      })
      .strict()
      .describe("The BatchTranslateTextRequest payload"),
    ...commonShape,
  })
  .strict();

const detectLanguageSchema = z
  .object({
    parent: z.string().min(1).describe("Project or location to make a call"),
    body: z
      .object({
        content: z.string().optional().describe("Text whose language is detected"),
        mimeType: z.string().min(1).optional(),
        model: z.string().min(1).optional(),
        labels: z.record(z.string()).optional(),
      })
      .strict()
      .describe("The DetectLanguageRequest payload"),
    ...commonShape,
  })
  .strict();

const translateDocumentSchema = z
  .object({
    parent: z.string().min(1).describe("Location to make a regional call"),
    body: z
      .object({
        documentInputConfig: z
          .object({
            content: z.string().optional(),
            mimeType: z.string().min(1).optional(),
            gcsSource: gcsSourceSchema.optional(),
          })
          .strict()
          .optional(),
        targetLanguageCode: z.string().min(1).optional(),
        sourceLanguageCode: z.string().min(1).optional(),
        documentOutputConfig: z
          .object({ gcsDestination: gcsDestinationSchema.optional(), mimeType: z.string().min(1).optional() })
          .strict()
          .optional(),
        glossaryConfig: glossaryConfigSchema.optional(),
        model: z.string().min(1).optional(),
        labels: z.record(z.string()).optional(),
        customizedAttribution: z.string().min(1).optional(),
        enableRotationCorrection: z.boolean().optional(),
        enableShadowRemovalNativePdf: z.boolean().optional(),
        isTranslateNativePdfOnly: z.boolean().optional(),
      })
      .strict()
      .describe("The TranslateDocumentRequest payload"),
    ...commonShape,
  })
  .strict();

const translateTextSchema = z
  .object({
    parent: z.string().min(1).describe("Project or location to make a call"),
    body: z
      .object({
        contents: z.array(z.string()).min(1).max(1024).optional().describe("Text to translate"),
        targetLanguageCode: z.string().min(1).optional(),
        sourceLanguageCode: z.string().min(1).optional(),
        mimeType: z.string().min(1).optional(),
        model: z.string().min(1).optional(),
        labels: z.record(z.string()).optional(),
        glossaryConfig: glossaryConfigSchema.optional(),
      })
      .strict()
      .describe("The TranslateTextRequest payload"),
    ...commonShape,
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

/** Project the shared Google API query parameters out of any tool input. */
function commonOf(parsed: CommonParams): CommonParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_operation",
      description: "Deletes a long-running operation at DELETE /v3beta1/{name}.",
      method: "DELETE",
      path: "/v3beta1/{name}",
      operationId: "translate.projects.locations.operations.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.deleteOperation(parsed.name, commonOf(parsed))),
    },
    {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation at GET /v3beta1/{name}.",
      method: "GET",
      path: "/v3beta1/{name}",
      operationId: "translate.projects.locations.operations.get",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, async (parsed) => client.getOperation(parsed.name, commonOf(parsed))),
    },
    {
      name: "list_locations",
      description: "Lists the supported locations for the service at GET /v3beta1/{name}/locations.",
      method: "GET",
      path: "/v3beta1/{name}/locations",
      operationId: "translate.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "list_operations",
      description: "Lists operations matching a filter at GET /v3beta1/{name}/operations.",
      method: "GET",
      path: "/v3beta1/{name}/operations",
      operationId: "translate.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of an operation at POST /v3beta1/{name}:cancel.",
      method: "POST",
      path: "/v3beta1/{name}:cancel",
      operationId: "translate.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, {}, commonOf(parsed))
        ),
    },
    {
      name: "wait_operation",
      description: "Waits until an operation is done at POST /v3beta1/{name}:wait.",
      method: "POST",
      path: "/v3beta1/{name}:wait",
      operationId: "translate.projects.locations.operations.wait",
      inputSchema: waitOperationSchema,
      handler: (input) =>
        run(waitOperationSchema, input, async (parsed) =>
          client.waitOperation(parsed.name, { timeout: parsed.body?.timeout }, commonOf(parsed))
        ),
    },
    {
      name: "list_glossaries",
      description: "Lists glossaries in a project at GET /v3beta1/{parent}/glossaries.",
      method: "GET",
      path: "/v3beta1/{parent}/glossaries",
      operationId: "translate.projects.locations.glossaries.list",
      inputSchema: listGlossariesSchema,
      handler: (input) =>
        run(listGlossariesSchema, input, async (parsed) =>
          client.listGlossaries(parsed.parent, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "create_glossary",
      description: "Creates a glossary and returns a long-running operation at POST /v3beta1/{parent}/glossaries.",
      method: "POST",
      path: "/v3beta1/{parent}/glossaries",
      operationId: "translate.projects.locations.glossaries.create",
      inputSchema: createGlossarySchema,
      handler: (input) =>
        run(createGlossarySchema, input, async (parsed) =>
          client.createGlossary(parsed.parent, parsed.glossary, commonOf(parsed))
        ),
    },
    {
      name: "get_supported_languages",
      description: "Returns the supported languages for translation at GET /v3beta1/{parent}/supportedLanguages.",
      method: "GET",
      path: "/v3beta1/{parent}/supportedLanguages",
      operationId: "translate.projects.locations.getSupportedLanguages",
      inputSchema: supportedLanguagesSchema,
      handler: (input) =>
        run(supportedLanguagesSchema, input, async (parsed) =>
          client.getSupportedLanguages(parsed.parent, {
            displayLanguageCode: parsed.displayLanguageCode,
            model: parsed.model,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "batch_translate_document",
      description: "Translates a large volume of documents asynchronously at POST /v3beta1/{parent}:batchTranslateDocument.",
      method: "POST",
      path: "/v3beta1/{parent}:batchTranslateDocument",
      operationId: "translate.projects.locations.batchTranslateDocument",
      inputSchema: batchTranslateDocumentSchema,
      handler: (input) =>
        run(batchTranslateDocumentSchema, input, async (parsed) =>
          client.batchTranslateDocument(parsed.parent, parsed.body, commonOf(parsed))
        ),
    },
    {
      name: "batch_translate_text",
      description: "Translates a large volume of text asynchronously at POST /v3beta1/{parent}:batchTranslateText.",
      method: "POST",
      path: "/v3beta1/{parent}:batchTranslateText",
      operationId: "translate.projects.locations.batchTranslateText",
      inputSchema: batchTranslateTextSchema,
      handler: (input) =>
        run(batchTranslateTextSchema, input, async (parsed) =>
          client.batchTranslateText(parsed.parent, parsed.body, commonOf(parsed))
        ),
    },
    {
      name: "detect_language",
      description: "Detects the language of text within a request at POST /v3beta1/{parent}:detectLanguage.",
      method: "POST",
      path: "/v3beta1/{parent}:detectLanguage",
      operationId: "translate.projects.locations.detectLanguage",
      inputSchema: detectLanguageSchema,
      handler: (input) =>
        run(detectLanguageSchema, input, async (parsed) =>
          client.detectLanguage(parsed.parent, parsed.body, commonOf(parsed))
        ),
    },
    {
      name: "translate_document",
      description: "Translates documents synchronously at POST /v3beta1/{parent}:translateDocument.",
      method: "POST",
      path: "/v3beta1/{parent}:translateDocument",
      operationId: "translate.projects.locations.translateDocument",
      inputSchema: translateDocumentSchema,
      handler: (input) =>
        run(translateDocumentSchema, input, async (parsed) =>
          client.translateDocument(parsed.parent, parsed.body, commonOf(parsed))
        ),
    },
    {
      name: "translate_text",
      description: "Translates input text and returns translated text at POST /v3beta1/{parent}:translateText.",
      method: "POST",
      path: "/v3beta1/{parent}:translateText",
      operationId: "translate.projects.locations.translateText",
      inputSchema: translateTextSchema,
      handler: (input) =>
        run(translateTextSchema, input, async (parsed) =>
          client.translateText(parsed.parent, parsed.body, commonOf(parsed))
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
