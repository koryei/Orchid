import { z } from "zod";
import {
  ApiError,
  ContainerAnalysisClient,
  type CommonParams,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Container Analysis API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-containeranalysis-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket string of at most 40 characters."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (media, multipart)."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media (raw, multipart)."),
};

const listShape = {
  filter: z.string().optional().describe("The filter expression."),
  pageSize: z.number().int().positive().optional().describe("Maximum number of items to return."),
  pageToken: z.string().optional().describe("Token to skip to a particular spot in the list."),
};

const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body.");

function opSchema<Extra extends z.ZodRawShape>(extra: Extra) {
  return z.object({ ...commonShape, ...extra }).strict();
}

function commonOf(parsed: z.infer<z.ZodObject<typeof commonShape>>): CommonParams {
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
    uploadType: parsed.uploadType,
    uploadProtocol: parsed.uploadProtocol,
  };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const deleteOccurrenceSchema = opSchema({
  name: z.string().min(1).describe("Required. Occurrence name: projects/[PROJECT_ID]/occurrences/[OCCURRENCE_ID]."),
});

const getOccurrenceSchema = deleteOccurrenceSchema;

const patchOccurrenceSchema = opSchema({
  name: z.string().min(1).describe("Required. Occurrence name: projects/[PROJECT_ID]/occurrences/[OCCURRENCE_ID]."),
  updateMask: z.string().optional().describe("The fields to update."),
  body: jsonBody.describe("The Occurrence to apply."),
});

const getOccurrenceNotesSchema = deleteOccurrenceSchema;

const listNoteOccurrencesSchema = opSchema({
  name: z.string().min(1).describe("Required. Note name: projects/[PROVIDER_ID]/notes/[NOTE_ID]."),
  ...listShape,
});

const exportSbomSchema = opSchema({
  name: z.string().min(1).describe("Required. Resource name: projects/[PROJECT_ID]/resources/[RESOURCE_URL]."),
  body: jsonBody.optional().describe("ExportSBOMRequest payload."),
});

const listNotesSchema = opSchema({
  parent: z.string().min(1).describe("Required. Project name: projects/[PROJECT_ID]."),
  ...listShape,
});

const createNoteSchema = opSchema({
  parent: z.string().min(1).describe("Required. Project name: projects/[PROJECT_ID]."),
  noteId: z.string().optional().describe("Required. The ID to use for this note."),
  body: jsonBody.describe("The Note to create."),
});

const batchCreateNotesSchema = opSchema({
  parent: z.string().min(1).describe("Required. Project name: projects/[PROJECT_ID]."),
  body: jsonBody.describe("BatchCreateNotesRequest payload."),
});

const listOccurrencesSchema = opSchema({
  parent: z.string().min(1).describe("Required. Project name: projects/[PROJECT_ID]."),
  ...listShape,
});

const createOccurrenceSchema = opSchema({
  parent: z.string().min(1).describe("Required. Project name: projects/[PROJECT_ID]."),
  body: jsonBody.describe("The Occurrence to create."),
});

const batchCreateOccurrencesSchema = opSchema({
  parent: z.string().min(1).describe("Required. Project name: projects/[PROJECT_ID]."),
  body: jsonBody.describe("BatchCreateOccurrencesRequest payload."),
});

const vulnerabilitySummarySchema = opSchema({
  parent: z.string().min(1).describe("Required. Project name: projects/[PROJECT_ID]."),
  filter: z.string().optional().describe("The filter expression."),
});

const iamResourceShape = {
  resource: z
    .string()
    .min(1)
    .describe("REQUIRED: projects/[PROJECT_ID]/notes/[NOTE_ID] or projects/[PROJECT_ID]/occurrences/[OCCURRENCE_ID]."),
  body: jsonBody.describe("IAM request payload."),
};

const getIamPolicySchema = opSchema({ ...iamResourceShape, body: jsonBody.optional() });
const setIamPolicySchema = opSchema(iamResourceShape);
const testIamPermissionsSchema = opSchema(iamResourceShape);

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ContainerAnalysisClient): readonly McpTool[] {
  return [
    {
      name: "delete_occurrence",
      description: "Deletes the specified occurrence (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "containeranalysis.projects.occurrences.delete",
      inputSchema: deleteOccurrenceSchema,
      handler: (input) =>
        run(deleteOccurrenceSchema, input, (parsed) => client.deleteOccurrence(parsed.name, commonOf(parsed))),
    },
    {
      name: "get_occurrence",
      description: "Gets the specified occurrence (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "containeranalysis.projects.occurrences.get",
      inputSchema: getOccurrenceSchema,
      handler: (input) => run(getOccurrenceSchema, input, (parsed) => client.getOccurrence(parsed.name, commonOf(parsed))),
    },
    {
      name: "patch_occurrence",
      description: "Updates the specified occurrence (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "containeranalysis.projects.occurrences.patch",
      inputSchema: patchOccurrenceSchema,
      handler: (input) =>
        run(patchOccurrenceSchema, input, (parsed) =>
          client.patchOccurrence(parsed.name, parsed.body as JsonObject, {
            ...commonOf(parsed),
            updateMask: parsed.updateMask,
          })
        ),
    },
    {
      name: "get_occurrence_notes",
      description: "Gets the note attached to the specified occurrence (GET /v1/{name}/notes).",
      method: "GET",
      path: "/v1/{name}/notes",
      operationId: "containeranalysis.projects.occurrences.getNotes",
      inputSchema: getOccurrenceNotesSchema,
      handler: (input) =>
        run(getOccurrenceNotesSchema, input, (parsed) => client.getOccurrenceNotes(parsed.name, commonOf(parsed))),
    },
    {
      name: "list_note_occurrences",
      description: "Lists occurrences referencing the specified note (GET /v1/{name}/occurrences).",
      method: "GET",
      path: "/v1/{name}/occurrences",
      operationId: "containeranalysis.projects.notes.occurrences.list",
      inputSchema: listNoteOccurrencesSchema,
      handler: (input) =>
        run(listNoteOccurrencesSchema, input, (parsed) =>
          client.listNoteOccurrences(parsed.name, {
            ...commonOf(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "export_sbom",
      description: "Generates an SBOM for the given resource (POST /v1/{name}:exportSBOM).",
      method: "POST",
      path: "/v1/{name}:exportSBOM",
      operationId: "containeranalysis.projects.resources.exportSBOM",
      inputSchema: exportSbomSchema,
      handler: (input) =>
        run(exportSbomSchema, input, (parsed) =>
          client.exportSbom(parsed.name, (parsed.body ?? {}) as JsonObject, commonOf(parsed))
        ),
    },
    {
      name: "list_notes",
      description: "Lists notes for the specified project (GET /v1/{parent}/notes).",
      method: "GET",
      path: "/v1/{parent}/notes",
      operationId: "containeranalysis.projects.notes.list",
      inputSchema: listNotesSchema,
      handler: (input) =>
        run(listNotesSchema, input, (parsed) =>
          client.listNotes(parsed.parent, {
            ...commonOf(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_note",
      description: "Creates a new note (POST /v1/{parent}/notes).",
      method: "POST",
      path: "/v1/{parent}/notes",
      operationId: "containeranalysis.projects.notes.create",
      inputSchema: createNoteSchema,
      handler: (input) =>
        run(createNoteSchema, input, (parsed) =>
          client.createNote(parsed.parent, parsed.body as JsonObject, { ...commonOf(parsed), noteId: parsed.noteId })
        ),
    },
    {
      name: "batch_create_notes",
      description: "Creates new notes in batch (POST /v1/{parent}/notes:batchCreate).",
      method: "POST",
      path: "/v1/{parent}/notes:batchCreate",
      operationId: "containeranalysis.projects.notes.batchCreate",
      inputSchema: batchCreateNotesSchema,
      handler: (input) =>
        run(batchCreateNotesSchema, input, (parsed) =>
          client.batchCreateNotes(parsed.parent, parsed.body as JsonObject, commonOf(parsed))
        ),
    },
    {
      name: "list_occurrences",
      description: "Lists occurrences for the specified project (GET /v1/{parent}/occurrences).",
      method: "GET",
      path: "/v1/{parent}/occurrences",
      operationId: "containeranalysis.projects.occurrences.list",
      inputSchema: listOccurrencesSchema,
      handler: (input) =>
        run(listOccurrencesSchema, input, (parsed) =>
          client.listOccurrences(parsed.parent, {
            ...commonOf(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_occurrence",
      description: "Creates a new occurrence (POST /v1/{parent}/occurrences).",
      method: "POST",
      path: "/v1/{parent}/occurrences",
      operationId: "containeranalysis.projects.occurrences.create",
      inputSchema: createOccurrenceSchema,
      handler: (input) =>
        run(createOccurrenceSchema, input, (parsed) =>
          client.createOccurrence(parsed.parent, parsed.body as JsonObject, commonOf(parsed))
        ),
    },
    {
      name: "batch_create_occurrences",
      description: "Creates new occurrences in batch (POST /v1/{parent}/occurrences:batchCreate).",
      method: "POST",
      path: "/v1/{parent}/occurrences:batchCreate",
      operationId: "containeranalysis.projects.occurrences.batchCreate",
      inputSchema: batchCreateOccurrencesSchema,
      handler: (input) =>
        run(batchCreateOccurrencesSchema, input, (parsed) =>
          client.batchCreateOccurrences(parsed.parent, parsed.body as JsonObject, commonOf(parsed))
        ),
    },
    {
      name: "get_vulnerability_summary",
      description:
        "Gets a summary of the number and severity of occurrences (GET /v1/{parent}/occurrences:vulnerabilitySummary).",
      method: "GET",
      path: "/v1/{parent}/occurrences:vulnerabilitySummary",
      operationId: "containeranalysis.projects.occurrences.getVulnerabilitySummary",
      inputSchema: vulnerabilitySummarySchema,
      handler: (input) =>
        run(vulnerabilitySummarySchema, input, (parsed) =>
          client.getVulnerabilitySummary(parsed.parent, { ...commonOf(parsed), filter: parsed.filter })
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the access control policy for a note or occurrence (POST /v1/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "containeranalysis.projects.occurrences.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, (parsed) =>
          client.getIamPolicy(parsed.resource, (parsed.body ?? {}) as JsonObject, commonOf(parsed))
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on a note or occurrence (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "containeranalysis.projects.occurrences.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, (parsed) =>
          client.setIamPolicy(parsed.resource, parsed.body as JsonObject, commonOf(parsed))
        ),
    },
    {
      name: "test_iam_permissions",
      description:
        "Returns the permissions the caller has on a note or occurrence (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "containeranalysis.projects.occurrences.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, (parsed) =>
          client.testIamPermissions(parsed.resource, parsed.body as JsonObject, commonOf(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContainerAnalysisClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContainerAnalysisClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContainerAnalysisClient());
