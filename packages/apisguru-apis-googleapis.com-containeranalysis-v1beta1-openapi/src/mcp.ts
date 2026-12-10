import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonBody, type JsonObject, type RequestOptions, type SystemParams } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-containeranalysis-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValueSchema), z.record(jsonValueSchema)])
);

const bodyField = z.record(jsonValueSchema).describe("Request body payload");

const systemSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector"),
    accessToken: z.string().optional().describe("OAuth access token query parameter"),
    alt: z.string().optional().describe("Data format for response: json, media or proto"),
    callback: z.string().optional().describe("JSONP callback name"),
    fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
    key: z.string().optional().describe("API key identifying the project for quota and billing"),
    oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
    quotaUser: z.string().optional().describe("Quota bucket for server-side applications"),
    uploadProtocol: z.string().optional().describe("Upload protocol for media requests"),
    uploadType: z.string().optional().describe("Legacy upload protocol for media requests"),
  })
  .strict();

const nameSchema = systemSchema.extend({
  name: z.string().min(1).describe("Resource name, e.g. projects/[PROJECT_ID]/occurrences/[OCCURRENCE_ID]"),
});

const parentSchema = systemSchema.extend({
  parent: z.string().min(1).describe("Project name in the form projects/[PROJECT_ID]"),
});

const resourceSchema = systemSchema.extend({
  resource: z.string().min(1).describe("Note or occurrence resource name used for IAM operations"),
});

const filterField = z.string().optional().describe("The filter expression");
const pageSizeField = z.number().int().optional().describe("Maximum number of results to return");
const pageTokenField = z.string().optional().describe("Token to skip to a particular spot in the list");

function toSystem(input: z.infer<typeof systemSchema>): SystemParams {
  return {
    xgafv: input.xgafv,
    accessToken: input.accessToken,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadProtocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
}

function toOptions(input: z.infer<typeof systemSchema>): RequestOptions {
  return { system: toSystem(input) };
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function listFields() {
  return { filter: filterField, pageSize: pageSizeField, pageToken: pageTokenField };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listSchema = nameSchema.extend(listFields());
  const noteListSchema = parentSchema.extend(listFields());
  const occurrenceListSchema = parentSchema.extend(listFields());

  return [
    {
      name: "projects_occurrences_delete",
      description: "Deletes the specified occurrence. DELETE /v1beta1/{name}.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "containeranalysis.projects.occurrences.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.projectsOccurrencesDelete(parsed.name, toOptions(parsed))),
    },
    {
      name: "projects_occurrences_get",
      description: "Gets the specified occurrence. GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "containeranalysis.projects.occurrences.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.projectsOccurrencesGet(parsed.name, toOptions(parsed))),
    },
    {
      name: "projects_occurrences_patch",
      description: "Updates the specified occurrence. PATCH /v1beta1/{name}.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "containeranalysis.projects.occurrences.patch",
      inputSchema: nameSchema.extend({
        updateMask: z.string().optional().describe("The fields to update"),
        body: bodyField,
      }),
      handler: (input) =>
        run(
          nameSchema.extend({ updateMask: z.string().optional(), body: bodyField }),
          input,
          async (parsed) =>
            client.projectsOccurrencesPatch(
              parsed.name,
              parsed.body as JsonBody,
              { updateMask: parsed.updateMask },
              toOptions(parsed)
            )
        ),
    },
    {
      name: "projects_occurrences_get_notes",
      description: "Gets the note attached to the specified occurrence. GET /v1beta1/{name}/notes.",
      method: "GET",
      path: "/v1beta1/{name}/notes",
      operationId: "containeranalysis.projects.occurrences.getNotes",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.projectsOccurrencesGetNotes(parsed.name, toOptions(parsed))),
    },
    {
      name: "projects_notes_occurrences_list",
      description: "Lists occurrences referencing the specified note. GET /v1beta1/{name}/occurrences.",
      method: "GET",
      path: "/v1beta1/{name}/occurrences",
      operationId: "containeranalysis.projects.notes.occurrences.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.projectsNotesOccurrencesList(
            parsed.name,
            { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            toOptions(parsed)
          )
        ),
    },
    {
      name: "projects_resources_export_sbom",
      description: "Generates an SBOM and dependency information for a resource. POST /v1beta1/{name}:exportSBOM.",
      method: "POST",
      path: "/v1beta1/{name}:exportSBOM",
      operationId: "containeranalysis.projects.resources.exportSBOM",
      inputSchema: nameSchema.extend({ body: bodyField.optional().describe("ExportSBOMRequest payload") }),
      handler: (input) =>
        run(
          nameSchema.extend({ body: bodyField.optional() }),
          input,
          async (parsed) =>
            client.projectsResourcesExportSBOM(parsed.name, (parsed.body ?? {}) as JsonBody, toOptions(parsed))
        ),
    },
    {
      name: "projects_resources_generate_packages_summary",
      description: "Gets a summary of the packages within a resource. POST /v1beta1/{name}:generatePackagesSummary.",
      method: "POST",
      path: "/v1beta1/{name}:generatePackagesSummary",
      operationId: "containeranalysis.projects.resources.generatePackagesSummary",
      inputSchema: nameSchema.extend({ body: bodyField.optional().describe("GeneratePackagesSummaryRequest payload") }),
      handler: (input) =>
        run(
          nameSchema.extend({ body: bodyField.optional() }),
          input,
          async (parsed) =>
            client.projectsResourcesGeneratePackagesSummary(
              parsed.name,
              (parsed.body ?? {}) as JsonBody,
              toOptions(parsed)
            )
        ),
    },
    {
      name: "projects_notes_list",
      description: "Lists notes for the specified project. GET /v1beta1/{parent}/notes.",
      method: "GET",
      path: "/v1beta1/{parent}/notes",
      operationId: "containeranalysis.projects.notes.list",
      inputSchema: noteListSchema,
      handler: (input) =>
        run(noteListSchema, input, async (parsed) =>
          client.projectsNotesList(
            parsed.parent,
            { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            toOptions(parsed)
          )
        ),
    },
    {
      name: "projects_notes_create",
      description: "Creates a new note. POST /v1beta1/{parent}/notes.",
      method: "POST",
      path: "/v1beta1/{parent}/notes",
      operationId: "containeranalysis.projects.notes.create",
      inputSchema: parentSchema.extend({
        noteId: z.string().optional().describe("The ID to use for this note"),
        body: bodyField,
      }),
      handler: (input) =>
        run(
          parentSchema.extend({ noteId: z.string().optional(), body: bodyField }),
          input,
          async (parsed) =>
            client.projectsNotesCreate(parsed.parent, parsed.body as JsonBody, { noteId: parsed.noteId }, toOptions(parsed))
        ),
    },
    {
      name: "projects_notes_batch_create",
      description: "Creates new notes in batch. POST /v1beta1/{parent}/notes:batchCreate.",
      method: "POST",
      path: "/v1beta1/{parent}/notes:batchCreate",
      operationId: "containeranalysis.projects.notes.batchCreate",
      inputSchema: parentSchema.extend({ body: bodyField.describe("BatchCreateNotesRequest payload") }),
      handler: (input) =>
        run(parentSchema.extend({ body: bodyField }), input, async (parsed) =>
          client.projectsNotesBatchCreate(parsed.parent, parsed.body as JsonBody, toOptions(parsed))
        ),
    },
    {
      name: "projects_occurrences_list",
      description: "Lists occurrences for the specified project. GET /v1beta1/{parent}/occurrences.",
      method: "GET",
      path: "/v1beta1/{parent}/occurrences",
      operationId: "containeranalysis.projects.occurrences.list",
      inputSchema: occurrenceListSchema,
      handler: (input) =>
        run(occurrenceListSchema, input, async (parsed) =>
          client.projectsOccurrencesList(
            parsed.parent,
            { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            toOptions(parsed)
          )
        ),
    },
    {
      name: "projects_occurrences_create",
      description: "Creates a new occurrence. POST /v1beta1/{parent}/occurrences.",
      method: "POST",
      path: "/v1beta1/{parent}/occurrences",
      operationId: "containeranalysis.projects.occurrences.create",
      inputSchema: parentSchema.extend({ body: bodyField.describe("Occurrence resource to create") }),
      handler: (input) =>
        run(parentSchema.extend({ body: bodyField }), input, async (parsed) =>
          client.projectsOccurrencesCreate(parsed.parent, parsed.body as JsonBody, toOptions(parsed))
        ),
    },
    {
      name: "projects_occurrences_batch_create",
      description: "Creates new occurrences in batch. POST /v1beta1/{parent}/occurrences:batchCreate.",
      method: "POST",
      path: "/v1beta1/{parent}/occurrences:batchCreate",
      operationId: "containeranalysis.projects.occurrences.batchCreate",
      inputSchema: parentSchema.extend({ body: bodyField.describe("BatchCreateOccurrencesRequest payload") }),
      handler: (input) =>
        run(parentSchema.extend({ body: bodyField }), input, async (parsed) =>
          client.projectsOccurrencesBatchCreate(parsed.parent, parsed.body as JsonBody, toOptions(parsed))
        ),
    },
    {
      name: "projects_occurrences_get_vulnerability_summary",
      description:
        "Gets a summary of the number and severity of occurrences. GET /v1beta1/{parent}/occurrences:vulnerabilitySummary.",
      method: "GET",
      path: "/v1beta1/{parent}/occurrences:vulnerabilitySummary",
      operationId: "containeranalysis.projects.occurrences.getVulnerabilitySummary",
      inputSchema: parentSchema.extend({ filter: filterField }),
      handler: (input) =>
        run(parentSchema.extend({ filter: filterField }), input, async (parsed) =>
          client.projectsOccurrencesGetVulnerabilitySummary(parsed.parent, { filter: parsed.filter }, toOptions(parsed))
        ),
    },
    {
      name: "projects_occurrences_get_iam_policy",
      description: "Gets the access control policy for a note or occurrence. POST /v1beta1/{resource}:getIamPolicy.",
      method: "POST",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "containeranalysis.projects.occurrences.getIamPolicy",
      inputSchema: resourceSchema.extend({ body: bodyField.optional().describe("GetIamPolicyRequest payload") }),
      handler: (input) =>
        run(
          resourceSchema.extend({ body: bodyField.optional() }),
          input,
          async (parsed) =>
            client.projectsOccurrencesGetIamPolicy(parsed.resource, (parsed.body ?? {}) as JsonBody, toOptions(parsed))
        ),
    },
    {
      name: "projects_occurrences_set_iam_policy",
      description: "Sets the access control policy on a note or occurrence. POST /v1beta1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "containeranalysis.projects.occurrences.setIamPolicy",
      inputSchema: resourceSchema.extend({ body: bodyField.optional().describe("SetIamPolicyRequest payload") }),
      handler: (input) =>
        run(
          resourceSchema.extend({ body: bodyField.optional() }),
          input,
          async (parsed) =>
            client.projectsOccurrencesSetIamPolicy(parsed.resource, (parsed.body ?? {}) as JsonBody, toOptions(parsed))
        ),
    },
    {
      name: "projects_occurrences_test_iam_permissions",
      description:
        "Returns the permissions a caller has on a note or occurrence. POST /v1beta1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "containeranalysis.projects.occurrences.testIamPermissions",
      inputSchema: resourceSchema.extend({ body: bodyField.optional().describe("TestIamPermissionsRequest payload") }),
      handler: (input) =>
        run(
          resourceSchema.extend({ body: bodyField.optional() }),
          input,
          async (parsed) =>
            client.projectsOccurrencesTestIamPermissions(
              parsed.resource,
              (parsed.body ?? {}) as JsonBody,
              toOptions(parsed)
            )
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

export type { ClientOptions, JsonObject };
