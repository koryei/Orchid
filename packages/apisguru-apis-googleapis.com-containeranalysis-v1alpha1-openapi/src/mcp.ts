import { z } from "zod";
import {
  ApiError,
  ContainerAnalysisClient,
  type ClientOptions,
  type Note,
  type Occurrence,
  type Operation,
  type QueryParams,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-containeranalysis-v1alpha1-openapi";
const SERVER_VERSION = "v1alpha1";

/** A hierarchical Google resource name, e.g. `projects/p1/notes/n1`. */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(3)
    .max(512)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:@+-]*(?:\/[A-Za-z0-9._:@+-]+)*$/, `${label} must be a resource name`)
    .describe(`${label} (example: ${example})`);

const commonFields = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for server-side quota accounting."),
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
  upload_protocol: z.string().optional().describe("Upload protocol for media requests."),
};

const pageFields = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of items to return."),
  pageToken: z.string().optional().describe("Token to continue a previous listing."),
  filter: z.string().optional().describe("Filter expression applied to the listing."),
};

const noteBody = z
  .object({})
  .passthrough()
  .describe("A Note resource payload, e.g. { name, kind, shortDescription }.");

const occurrenceBody = z
  .object({})
  .passthrough()
  .describe("An Occurrence resource payload, e.g. { resourceUrl, noteName }.");

const operationBody = z
  .object({ operationId: z.string().optional() })
  .passthrough()
  .describe("CreateOperationRequest payload: { operationId, operation }.");

const iamPolicyBody = z
  .object({
    policy: z
      .object({
        version: z.number().int().min(0).max(3).optional(),
        bindings: z.array(z.object({}).passthrough()).optional(),
        etag: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("SetIamPolicyRequest payload: { policy }.");

const getIamPolicyBody = z
  .object({
    options: z.object({ requestedPolicyVersion: z.number().int().min(0).max(3).optional() }).optional(),
  })
  .passthrough()
  .describe("GetIamPolicyRequest payload: { options: { requestedPolicyVersion } }.");

const permissionsBody = z
  .object({ permissions: z.array(z.string().min(1)).min(1) })
  .strict()
  .describe("TestIamPermissionsRequest payload: { permissions: [...] }.");

const noteNameSchema = z
  .object({ name: resourceName("name", "providers/p1/notes/n1"), ...commonFields })
  .strict();

const patchNoteSchema = z
  .object({
    name: resourceName("name", "projects/p1/notes/n1"),
    updateMask: z.string().optional().describe("The fields to update."),
    note: noteBody,
    ...commonFields,
  })
  .strict();

const providerNotesSchema = z
  .object({ name: resourceName("name", "providers/p1"), ...pageFields, ...commonFields })
  .strict();

const createProviderNoteSchema = z
  .object({
    name: resourceName("name", "providers/p1"),
    noteId: z.string().optional().describe("The ID to use for this note."),
    parent: z.string().optional().describe("Project id, e.g. projects/p1."),
    note: noteBody,
    ...commonFields,
  })
  .strict();

const noteOccurrencesSchema = z
  .object({ name: resourceName("name", "providers/p1/notes/n1"), ...pageFields, ...commonFields })
  .strict();

const projectNotesSchema = z
  .object({
    parent: resourceName("parent", "projects/p1"),
    name: z.string().optional().describe("Deprecated project id form."),
    ...pageFields,
    ...commonFields,
  })
  .strict();

const createProjectNoteSchema = z
  .object({
    parent: resourceName("parent", "projects/p1"),
    name: z.string().optional().describe("Deprecated provider id form."),
    noteId: z.string().optional().describe("The ID to use for this note."),
    note: noteBody,
    ...commonFields,
  })
  .strict();

const projectOccurrencesSchema = z
  .object({
    parent: resourceName("parent", "projects/p1"),
    kind: z
      .enum([
        "KIND_UNSPECIFIED",
        "PACKAGE_VULNERABILITY",
        "BUILD_DETAILS",
        "IMAGE_BASIS",
        "PACKAGE_MANAGER",
        "DEPLOYABLE",
        "DISCOVERY",
        "ATTESTATION_AUTHORITY",
        "UPGRADE",
        "COMPLIANCE",
        "SBOM",
        "SPDX_PACKAGE",
        "SPDX_FILE",
        "SPDX_RELATIONSHIP",
        "DSSE_ATTESTATION",
        "VULNERABILITY_ASSESSMENT",
        "SBOM_REFERENCE",
      ])
      .optional()
      .describe("The kind of occurrences to filter on."),
    name: z.string().optional().describe("Deprecated project id form."),
    ...pageFields,
    ...commonFields,
  })
  .strict();

const createProjectOccurrenceSchema = z
  .object({
    parent: resourceName("parent", "projects/p1"),
    name: z.string().optional().describe("Deprecated project id form."),
    occurrence: occurrenceBody,
    ...commonFields,
  })
  .strict();

const vulnerabilitySummarySchema = z
  .object({
    parent: resourceName("parent", "projects/p1"),
    filter: z.string().optional().describe("Filter expression."),
    ...commonFields,
  })
  .strict();

const createOperationSchema = z
  .object({
    parent: resourceName("parent", "projects/p1"),
    operation: operationBody,
    ...commonFields,
  })
  .strict();

const scanConfigsSchema = z
  .object({ parent: resourceName("parent", "projects/p1"), ...pageFields, ...commonFields })
  .strict();

const iamResourceSchema = z.object({
  resource: resourceName("resource", "projects/p1/notes/n1"),
  ...commonFields,
});

const getIamPolicySchema = iamResourceSchema.extend({ body: getIamPolicyBody.optional() }).strict();
const setIamPolicySchema = iamResourceSchema.extend({ body: iamPolicyBody }).strict();
const testIamPermissionsSchema = iamResourceSchema.extend({ body: permissionsBody }).strict();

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

function queryOf(parsed: Record<string, unknown>): QueryParams {
  const query: QueryParams = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key === "name" || key === "parent" || key === "resource" || key === "note" || key === "body") {
      continue;
    }
    if (key === "occurrence" || key === "operation") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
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
export function createMcpTools(client: ContainerAnalysisClient): readonly McpTool[] {
  const tools: McpTool[] = [
    {
      name: "delete_note",
      description: "Delete a Note from the system (DELETE /v1alpha1/{name}).",
      method: "DELETE",
      path: "/v1alpha1/{name}",
      operationId: "containeranalysis.providers.notes.delete",
      inputSchema: noteNameSchema,
      handler: (input) =>
        run(noteNameSchema, input, async (p) => client.deleteNote(p.name, queryOf(p))),
    },
    {
      name: "get_note",
      description: "Return the requested Note (GET /v1alpha1/{name}).",
      method: "GET",
      path: "/v1alpha1/{name}",
      operationId: "containeranalysis.providers.notes.get",
      inputSchema: noteNameSchema,
      handler: (input) => run(noteNameSchema, input, async (p) => client.getNote(p.name, queryOf(p))),
    },
    {
      name: "patch_note",
      description: "Update an existing Note (PATCH /v1alpha1/{name}).",
      method: "PATCH",
      path: "/v1alpha1/{name}",
      operationId: "containeranalysis.providers.notes.patch",
      inputSchema: patchNoteSchema,
      handler: (input) =>
        run(patchNoteSchema, input, async (p) =>
          client.patchNote(p.name, p.note as Note, queryOf(p))
        ),
    },
    {
      name: "list_provider_notes",
      description: "List all Notes for a given provider (GET /v1alpha1/{name}/notes).",
      method: "GET",
      path: "/v1alpha1/{name}/notes",
      operationId: "containeranalysis.providers.notes.list",
      inputSchema: providerNotesSchema,
      handler: (input) =>
        run(providerNotesSchema, input, async (p) => client.listProviderNotes(p.name, queryOf(p))),
    },
    {
      name: "create_provider_note",
      description: "Create a new Note under a provider (POST /v1alpha1/{name}/notes).",
      method: "POST",
      path: "/v1alpha1/{name}/notes",
      operationId: "containeranalysis.providers.notes.create",
      inputSchema: createProviderNoteSchema,
      handler: (input) =>
        run(createProviderNoteSchema, input, async (p) =>
          client.createProviderNote(p.name, p.note as Note, queryOf(p))
        ),
    },
    {
      name: "list_note_occurrences",
      description:
        "List Occurrences referencing the specified Note (GET /v1alpha1/{name}/occurrences).",
      method: "GET",
      path: "/v1alpha1/{name}/occurrences",
      operationId: "containeranalysis.providers.notes.occurrences.list",
      inputSchema: noteOccurrencesSchema,
      handler: (input) =>
        run(noteOccurrencesSchema, input, async (p) => client.listNoteOccurrences(p.name, queryOf(p))),
    },
    {
      name: "list_project_notes",
      description: "List all Notes for a given project (GET /v1alpha1/{parent}/notes).",
      method: "GET",
      path: "/v1alpha1/{parent}/notes",
      operationId: "containeranalysis.projects.notes.list",
      inputSchema: projectNotesSchema,
      handler: (input) =>
        run(projectNotesSchema, input, async (p) => client.listProjectNotes(p.parent, queryOf(p))),
    },
    {
      name: "create_project_note",
      description: "Create a new Note under a project (POST /v1alpha1/{parent}/notes).",
      method: "POST",
      path: "/v1alpha1/{parent}/notes",
      operationId: "containeranalysis.projects.notes.create",
      inputSchema: createProjectNoteSchema,
      handler: (input) =>
        run(createProjectNoteSchema, input, async (p) =>
          client.createProjectNote(p.parent, p.note as Note, queryOf(p))
        ),
    },
    {
      name: "list_project_occurrences",
      description: "List active Occurrences for a project matching the filters (GET /v1alpha1/{parent}/occurrences).",
      method: "GET",
      path: "/v1alpha1/{parent}/occurrences",
      operationId: "containeranalysis.projects.occurrences.list",
      inputSchema: projectOccurrencesSchema,
      handler: (input) =>
        run(projectOccurrencesSchema, input, async (p) =>
          client.listProjectOccurrences(p.parent, queryOf(p))
        ),
    },
    {
      name: "create_project_occurrence",
      description: "Create a new Occurrence for a resource (POST /v1alpha1/{parent}/occurrences).",
      method: "POST",
      path: "/v1alpha1/{parent}/occurrences",
      operationId: "containeranalysis.projects.occurrences.create",
      inputSchema: createProjectOccurrenceSchema,
      handler: (input) =>
        run(createProjectOccurrenceSchema, input, async (p) =>
          client.createProjectOccurrence(p.parent, p.occurrence as Occurrence, queryOf(p))
        ),
    },
    {
      name: "get_vulnerability_summary",
      description:
        "Get a summary of the number and severity of occurrences (GET /v1alpha1/{parent}/occurrences:vulnerabilitySummary).",
      method: "GET",
      path: "/v1alpha1/{parent}/occurrences:vulnerabilitySummary",
      operationId: "containeranalysis.projects.occurrences.getVulnerabilitySummary",
      inputSchema: vulnerabilitySummarySchema,
      handler: (input) =>
        run(vulnerabilitySummarySchema, input, async (p) =>
          client.getVulnerabilitySummary(p.parent, queryOf(p))
        ),
    },
    {
      name: "create_operation",
      description: "Create a new Operation (POST /v1alpha1/{parent}/operations).",
      method: "POST",
      path: "/v1alpha1/{parent}/operations",
      operationId: "containeranalysis.projects.operations.create",
      inputSchema: createOperationSchema,
      handler: (input) =>
        run(createOperationSchema, input, async (p) =>
          client.createOperation(
            p.parent,
            { operation: p.operation.operation as Operation | undefined, operationId: p.operation.operationId },
            queryOf(p)
          )
        ),
    },
    {
      name: "list_scan_configs",
      description: "List scan configurations for a project (GET /v1alpha1/{parent}/scanConfigs).",
      method: "GET",
      path: "/v1alpha1/{parent}/scanConfigs",
      operationId: "containeranalysis.projects.scanConfigs.list",
      inputSchema: scanConfigsSchema,
      handler: (input) =>
        run(scanConfigsSchema, input, async (p) => client.listScanConfigs(p.parent, queryOf(p))),
    },
    {
      name: "get_iam_policy",
      description:
        "Get the access control policy for a note or occurrence (POST /v1alpha1/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v1alpha1/{resource}:getIamPolicy",
      operationId: "containeranalysis.providers.notes.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (p) =>
          client.getIamPolicy(p.resource, p.body ?? {}, queryOf(p))
        ),
    },
    {
      name: "set_iam_policy",
      description:
        "Set the access control policy on a Note or Occurrence (POST /v1alpha1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1alpha1/{resource}:setIamPolicy",
      operationId: "containeranalysis.providers.notes.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (p) => client.setIamPolicy(p.resource, p.body, queryOf(p))),
    },
    {
      name: "test_iam_permissions",
      description:
        "Return the permissions a caller has on a note or occurrence (POST /v1alpha1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1alpha1/{resource}:testIamPermissions",
      operationId: "containeranalysis.providers.notes.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (p) =>
          client.testIamPermissions(p.resource, p.body, queryOf(p))
        ),
    },
  ];
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContainerAnalysisClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContainerAnalysisClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContainerAnalysisClient());

export type { ClientOptions };
