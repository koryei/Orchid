import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DetectLanguageRequest,
  type RomanizeTextRequest,
  type TranslateDocumentRequest,
  type TranslateTextRequest,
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

/** Semantic MCP server exposing every operation of the Cloud Translation API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-translate-v3-openapi";
const SERVER_VERSION = "0.0.1";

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

const pageShape = {
  filter: z.string().min(1).optional().describe("Server-side filter expression"),
  pageSize: z.number().int().positive().optional().describe("Maximum results per page"),
  pageToken: z.string().min(1).optional().describe("Token from a previous page"),
};

const bodyShape = {
  body: z.record(z.unknown()).optional().describe("JSON request body"),
};

/** Definition used by {@link createMcpTools} to build one MCP tool. */
interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const make = <Schema extends z.ZodTypeAny>(def: ToolDef<Schema>): McpTool<Schema> => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, def.execute),
  });

  const tools: McpTool[] = [
    make({
      name: "export_dataset_data",
      description: "Exports a dataset's data to the provided output location (POST /v3/{dataset}:exportData).",
      method: "POST",
      path: "/v3/{dataset}:exportData",
      operationId: "translate.projects.locations.datasets.exportData",
      inputSchema: z
        .object({
          dataset: z.string().min(1).describe("Dataset resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ dataset, body }) => client.projectsLocationsDatasetsExportData(dataset, body),
    }),
    make({
      name: "import_dataset_data",
      description: "Imports sentence pairs into a translation dataset (POST /v3/{dataset}:importData).",
      method: "POST",
      path: "/v3/{dataset}:importData",
      operationId: "translate.projects.locations.datasets.importData",
      inputSchema: z
        .object({
          dataset: z.string().min(1).describe("Dataset resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ dataset, body }) => client.projectsLocationsDatasetsImportData(dataset, body),
    }),
    make({
      name: "delete_operation",
      description: "Deletes a long-running operation (DELETE /v3/{name}).",
      method: "DELETE",
      path: "/v3/{name}",
      operationId: "translate.projects.locations.operations.delete",
      inputSchema: z.object({ name: z.string().min(1).describe("Operation resource name") }).strict(),
      execute: ({ name }) => client.projectsLocationsOperationsDelete(name),
    }),
    make({
      name: "get_operation",
      description: "Gets the latest state of a long-running operation (GET /v3/{name}).",
      method: "GET",
      path: "/v3/{name}",
      operationId: "translate.projects.locations.operations.get",
      inputSchema: z.object({ name: z.string().min(1).describe("Operation resource name") }).strict(),
      execute: ({ name }) => client.projectsLocationsOperationsGet(name),
    }),
    make({
      name: "patch_glossary_entry",
      description: "Updates a glossary entry (PATCH /v3/{name}).",
      method: "PATCH",
      path: "/v3/{name}",
      operationId: "translate.projects.locations.glossaries.glossaryEntries.patch",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Glossary entry resource name"),
          updateMask: z.string().min(1).optional().describe("Fields to update"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ name, updateMask, body }) =>
        client.projectsLocationsGlossariesGlossaryEntriesPatch(name, body, { updateMask }),
    }),
    make({
      name: "list_locations",
      description: "Lists information about the supported locations for this service (GET /v3/{name}/locations).",
      method: "GET",
      path: "/v3/{name}/locations",
      operationId: "translate.projects.locations.list",
      inputSchema: z
        .object({ name: z.string().min(1).describe("Resource that owns the locations collection"), ...pageShape })
        .strict(),
      execute: ({ name, filter, pageSize, pageToken }) =>
        client.projectsLocationsList(name, { filter, pageSize, pageToken }),
    }),
    make({
      name: "list_operations",
      description: "Lists operations that match the specified filter (GET /v3/{name}/operations).",
      method: "GET",
      path: "/v3/{name}/operations",
      operationId: "translate.projects.locations.operations.list",
      inputSchema: z
        .object({ name: z.string().min(1).describe("Parent operation resource name"), ...pageShape })
        .strict(),
      execute: ({ name, filter, pageSize, pageToken }) =>
        client.projectsLocationsOperationsList(name, { filter, pageSize, pageToken }),
    }),
    make({
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v3/{name}:cancel).",
      method: "POST",
      path: "/v3/{name}:cancel",
      operationId: "translate.projects.locations.operations.cancel",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Operation resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ name, body }) => client.projectsLocationsOperationsCancel(name, body),
    }),
    make({
      name: "wait_operation",
      description: "Waits until a long-running operation is done or a timeout is reached (POST /v3/{name}:wait).",
      method: "POST",
      path: "/v3/{name}:wait",
      operationId: "translate.projects.locations.operations.wait",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Operation resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ name, body }) => client.projectsLocationsOperationsWait(name, body),
    }),
    make({
      name: "list_adaptive_mt_datasets",
      description: "Lists Adaptive MT datasets readable by the caller (GET /v3/{parent}/adaptiveMtDatasets).",
      method: "GET",
      path: "/v3/{parent}/adaptiveMtDatasets",
      operationId: "translate.projects.locations.adaptiveMtDatasets.list",
      inputSchema: z
        .object({ parent: z.string().min(1).describe("Project and location resource name"), ...pageShape })
        .strict(),
      execute: ({ parent, filter, pageSize, pageToken }) =>
        client.projectsLocationsAdaptiveMtDatasetsList(parent, { filter, pageSize, pageToken }),
    }),
    make({
      name: "create_adaptive_mt_dataset",
      description: "Creates an Adaptive MT dataset (POST /v3/{parent}/adaptiveMtDatasets).",
      method: "POST",
      path: "/v3/{parent}/adaptiveMtDatasets",
      operationId: "translate.projects.locations.adaptiveMtDatasets.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Parent project and location"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsAdaptiveMtDatasetsCreate(parent, body),
    }),
    make({
      name: "list_adaptive_mt_files",
      description: "Lists Adaptive MT files of a dataset (GET /v3/{parent}/adaptiveMtFiles).",
      method: "GET",
      path: "/v3/{parent}/adaptiveMtFiles",
      operationId: "translate.projects.locations.adaptiveMtDatasets.adaptiveMtFiles.list",
      inputSchema: z
        .object({ parent: z.string().min(1).describe("Adaptive MT dataset resource name"), ...pageShape })
        .strict(),
      execute: ({ parent, pageSize, pageToken }) =>
        client.projectsLocationsAdaptiveMtDatasetsAdaptiveMtFilesList(parent, { pageSize, pageToken }),
    }),
    make({
      name: "list_adaptive_mt_sentences",
      description: "Lists Adaptive MT sentences under a dataset or file (GET /v3/{parent}/adaptiveMtSentences).",
      method: "GET",
      path: "/v3/{parent}/adaptiveMtSentences",
      operationId: "translate.projects.locations.adaptiveMtDatasets.adaptiveMtSentences.list",
      inputSchema: z
        .object({ parent: z.string().min(1).describe("Adaptive MT dataset or file resource name"), ...pageShape })
        .strict(),
      execute: ({ parent, pageSize, pageToken }) =>
        client.projectsLocationsAdaptiveMtDatasetsAdaptiveMtSentencesList(parent, { pageSize, pageToken }),
    }),
    make({
      name: "list_datasets",
      description: "Lists translation datasets (GET /v3/{parent}/datasets).",
      method: "GET",
      path: "/v3/{parent}/datasets",
      operationId: "translate.projects.locations.datasets.list",
      inputSchema: z.object({ parent: z.string().min(1).describe("Parent project and location"), ...pageShape }).strict(),
      execute: ({ parent, pageSize, pageToken }) => client.projectsLocationsDatasetsList(parent, { pageSize, pageToken }),
    }),
    make({
      name: "create_dataset",
      description: "Creates a translation dataset (POST /v3/{parent}/datasets).",
      method: "POST",
      path: "/v3/{parent}/datasets",
      operationId: "translate.projects.locations.datasets.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Parent project and location"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsDatasetsCreate(parent, body),
    }),
    make({
      name: "list_dataset_examples",
      description: "Lists sentence pairs in a dataset (GET /v3/{parent}/examples).",
      method: "GET",
      path: "/v3/{parent}/examples",
      operationId: "translate.projects.locations.datasets.examples.list",
      inputSchema: z.object({ parent: z.string().min(1).describe("Parent dataset resource name"), ...pageShape }).strict(),
      execute: ({ parent, filter, pageSize, pageToken }) =>
        client.projectsLocationsDatasetsExamplesList(parent, { filter, pageSize, pageToken }),
    }),
    make({
      name: "list_glossaries",
      description: "Lists glossaries in a project (GET /v3/{parent}/glossaries).",
      method: "GET",
      path: "/v3/{parent}/glossaries",
      operationId: "translate.projects.locations.glossaries.list",
      inputSchema: z.object({ parent: z.string().min(1).describe("Project resource name"), ...pageShape }).strict(),
      execute: ({ parent, filter, pageSize, pageToken }) =>
        client.projectsLocationsGlossariesList(parent, { filter, pageSize, pageToken }),
    }),
    make({
      name: "create_glossary",
      description: "Creates a glossary and returns a long-running operation (POST /v3/{parent}/glossaries).",
      method: "POST",
      path: "/v3/{parent}/glossaries",
      operationId: "translate.projects.locations.glossaries.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsGlossariesCreate(parent, body),
    }),
    make({
      name: "list_glossary_entries",
      description: "Lists the entries of a glossary (GET /v3/{parent}/glossaryEntries).",
      method: "GET",
      path: "/v3/{parent}/glossaryEntries",
      operationId: "translate.projects.locations.glossaries.glossaryEntries.list",
      inputSchema: z.object({ parent: z.string().min(1).describe("Parent glossary resource name"), ...pageShape }).strict(),
      execute: ({ parent, pageSize, pageToken }) =>
        client.projectsLocationsGlossariesGlossaryEntriesList(parent, { pageSize, pageToken }),
    }),
    make({
      name: "create_glossary_entry",
      description: "Creates a glossary entry (POST /v3/{parent}/glossaryEntries).",
      method: "POST",
      path: "/v3/{parent}/glossaryEntries",
      operationId: "translate.projects.locations.glossaries.glossaryEntries.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Glossary resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsGlossariesGlossaryEntriesCreate(parent, body),
    }),
    make({
      name: "list_models",
      description: "Lists translation models (GET /v3/{parent}/models).",
      method: "GET",
      path: "/v3/{parent}/models",
      operationId: "translate.projects.locations.models.list",
      inputSchema: z.object({ parent: z.string().min(1).describe("Parent project and location"), ...pageShape }).strict(),
      execute: ({ parent, filter, pageSize, pageToken }) =>
        client.projectsLocationsModelsList(parent, { filter, pageSize, pageToken }),
    }),
    make({
      name: "create_model",
      description: "Creates a translation model (POST /v3/{parent}/models).",
      method: "POST",
      path: "/v3/{parent}/models",
      operationId: "translate.projects.locations.models.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Parent project and location"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsModelsCreate(parent, body),
    }),
    make({
      name: "get_supported_languages",
      description: "Returns a list of supported languages for translation (GET /v3/{parent}/supportedLanguages).",
      method: "GET",
      path: "/v3/{parent}/supportedLanguages",
      operationId: "translate.projects.locations.getSupportedLanguages",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project or location resource name"),
          displayLanguageCode: z.string().min(1).optional().describe("Language for localized names"),
          model: z.string().min(1).optional().describe("Model whose languages are returned"),
        })
        .strict(),
      execute: ({ parent, displayLanguageCode, model }) =>
        client.projectsLocationsSupportedLanguages(parent, { displayLanguageCode, model }),
    }),
    make({
      name: "adaptive_mt_translate",
      description: "Translates text using Adaptive MT (POST /v3/{parent}:adaptiveMtTranslate).",
      method: "POST",
      path: "/v3/{parent}:adaptiveMtTranslate",
      operationId: "translate.projects.locations.adaptiveMtTranslate",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project and location resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsAdaptiveMtTranslate(parent, body),
    }),
    make({
      name: "batch_translate_document",
      description: "Translates a large volume of documents asynchronously (POST /v3/{parent}:batchTranslateDocument).",
      method: "POST",
      path: "/v3/{parent}:batchTranslateDocument",
      operationId: "translate.projects.locations.batchTranslateDocument",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project and location resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsBatchTranslateDocument(parent, body),
    }),
    make({
      name: "batch_translate_text",
      description: "Translates a large volume of text asynchronously (POST /v3/{parent}:batchTranslateText).",
      method: "POST",
      path: "/v3/{parent}:batchTranslateText",
      operationId: "translate.projects.locations.batchTranslateText",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project and location resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsBatchTranslateText(parent, body),
    }),
    make({
      name: "detect_language",
      description: "Detects the language of text within a request (POST /v3/{parent}:detectLanguage).",
      method: "POST",
      path: "/v3/{parent}:detectLanguage",
      operationId: "translate.projects.locations.detectLanguage",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project or location resource name"),
          content: z.string().optional().describe("Input text"),
          mimeType: z.string().min(1).optional().describe("MIME type of the input"),
          model: z.string().min(1).optional().describe("Language detection model"),
          labels: z.record(z.string()).optional().describe("User-defined metadata labels"),
        })
        .strict(),
      execute: ({ parent, content, mimeType, model, labels }) => {
        const request: DetectLanguageRequest = { content, mimeType, model, labels };
        return client.projectsLocationsDetectLanguage(parent, request);
      },
    }),
    make({
      name: "import_adaptive_mt_file",
      description: "Imports an Adaptive MT file and its sentences into a dataset (POST /v3/{parent}:importAdaptiveMtFile).",
      method: "POST",
      path: "/v3/{parent}:importAdaptiveMtFile",
      operationId: "translate.projects.locations.adaptiveMtDatasets.importAdaptiveMtFile",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Adaptive MT dataset resource name"),
          ...bodyShape,
        })
        .strict(),
      execute: ({ parent, body }) => client.projectsLocationsAdaptiveMtDatasetsImportAdaptiveMtFile(parent, body),
    }),
    make({
      name: "romanize_text",
      description: "Romanizes non-Latin script text to Latin text (POST /v3/{parent}:romanizeText).",
      method: "POST",
      path: "/v3/{parent}:romanizeText",
      operationId: "translate.projects.locations.romanizeText",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project or location resource name"),
          contents: z.array(z.string()).min(1).describe("Input strings to romanize"),
          sourceLanguageCode: z.string().min(1).optional().describe("ISO-639 source language code"),
        })
        .strict(),
      execute: ({ parent, contents, sourceLanguageCode }) => {
        const request: RomanizeTextRequest = { contents, sourceLanguageCode };
        return client.projectsLocationsRomanizeText(parent, request);
      },
    }),
    make({
      name: "translate_document",
      description: "Translates documents in synchronous mode (POST /v3/{parent}:translateDocument).",
      method: "POST",
      path: "/v3/{parent}:translateDocument",
      operationId: "translate.projects.locations.translateDocument",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project and location resource name"),
          targetLanguageCode: z.string().min(1).describe("Target language code"),
          sourceLanguageCode: z.string().min(1).optional().describe("Source language code"),
          model: z.string().min(1).optional().describe("Translation model"),
          mimeType: z.string().min(1).optional().describe("Input document MIME type"),
          content: z.string().optional().describe("Base64 document bytes"),
          gcsSource: z.string().min(1).optional().describe("Cloud Storage input URI"),
          outputUriPrefix: z.string().min(1).optional().describe("Cloud Storage output prefix"),
        })
        .strict(),
      execute: ({ parent, targetLanguageCode, sourceLanguageCode, model, mimeType, content, gcsSource, outputUriPrefix }) => {
        const request: TranslateDocumentRequest = {
          targetLanguageCode,
          sourceLanguageCode,
          model,
          documentInputConfig: { mimeType, content, gcsSource: gcsSource ? { inputUri: gcsSource } : undefined },
          documentOutputConfig: outputUriPrefix ? { gcsDestination: { outputUriPrefix } } : undefined,
        };
        return client.projectsLocationsTranslateDocument(parent, request);
      },
    }),
    make({
      name: "translate_text",
      description: "Translates input text and returns translated text (POST /v3/{parent}:translateText).",
      method: "POST",
      path: "/v3/{parent}:translateText",
      operationId: "translate.projects.locations.translateText",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Project or location resource name"),
          contents: z.array(z.string()).min(1).describe("Strings to translate"),
          targetLanguageCode: z.string().min(1).describe("Target language code"),
          sourceLanguageCode: z.string().min(1).optional().describe("Source language code"),
          mimeType: z.string().min(1).optional().describe("MIME type of the input"),
          model: z.string().min(1).optional().describe("Translation model"),
          glossary: z.string().min(1).optional().describe("Glossary resource name"),
        })
        .strict(),
      execute: ({ parent, contents, targetLanguageCode, sourceLanguageCode, mimeType, model, glossary }) => {
        const request: TranslateTextRequest = {
          contents,
          targetLanguageCode,
          sourceLanguageCode,
          mimeType,
          model,
          glossaryConfig: glossary ? { glossary } : undefined,
        };
        return client.projectsLocationsTranslateText(parent, request);
      },
    }),
  ];

  return tools;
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
