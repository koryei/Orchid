import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Folder,
  type GetIamPolicyRequest,
  type Lien,
  type MoveProjectRequest,
  type SetIamPolicyRequest,
  type TagBinding,
  type TagHold,
  type TagKey,
  type TagValue,
  type TestIamPermissionsRequest,
  type UndeleteProjectRequest,
} from "./client";
import { assertSafeInput, redactCredentials } from "./security";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Cloud Resource Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudresourcemanager-v3-openapi";
const SERVER_VERSION = "0.0.1";

/** Upper bounds that keep hostile input from exhausting memory or the stack. */
const MAX_ID = 1_024;
const MAX_TEXT = 8_192;
const MAX_ITEMS = 256;
const MAX_INPUT_CHARS = 1_000_000;

/** A resource identifier such as `tagValues/456`. */
const id = (description: string): z.ZodString =>
  z.string().min(1).max(MAX_ID).describe(description);

/** Free-form but bounded text parameter. */
const text = (description: string): z.ZodString =>
  z.string().min(1).max(MAX_TEXT).describe(description);

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: text("OAuth access token query parameter").optional(),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: text("JSONP callback").optional(),
  fields: text("Partial response field selector").optional(),
  key: text("API key").optional(),
  oauthToken: text("OAuth 2.0 token for the current user").optional(),
  prettyPrint: z.boolean().optional().describe("Indent the response"),
  quotaUser: text("Quota user identifier").optional(),
  uploadType: text("Legacy upload protocol").optional(),
  uploadProtocol: text("Upload protocol").optional(),
};

const pagingShape = {
  pageSize: z.number().int().min(0).max(1_000).optional().describe("Maximum number of items to return"),
  pageToken: text("Token from a previous list call").optional(),
};

const validateOnlyShape = {
  validateOnly: z.boolean().optional().describe("Validate the request without performing it"),
};

const folderBody = z
  .object({
    displayName: text("Folder display name").optional(),
    parent: id("Resource name of the folder's parent").optional(),
  })
  .strict();

const lienBody = z
  .object({
    name: id("Identifier of the Lien, e.g. liens/1234abcd").optional(),
    origin: text("Origin of the Lien").optional(),
    parent: id("Resource the Lien is attached to").optional(),
    reason: text("Why the action cannot be performed").optional(),
    restrictions: z.array(id("IAM permission blocked")).max(MAX_ITEMS).optional(),
  })
  .strict();

const projectBody = z
  .object({
    projectId: id("User-assigned project id").optional(),
    displayName: text("User-assigned display name").optional(),
    parent: id("Parent resource, e.g. folders/876").optional(),
    labels: z.record(id("Label key"), text("Label value")).optional(),
  })
  .strict();

const tagBindingBody = z
  .object({
    name: id("TagBinding resource name").optional(),
    parent: id("Full resource name of the bound resource").optional(),
    tagValue: id("TagValue, e.g. tagValues/456").optional(),
    tagValueNamespacedName: id("Namespaced TagValue name {parent_id}/{key}/{value}").optional(),
  })
  .strict();

const tagKeyBody = z
  .object({
    name: id("Resource name tagKeys/{id}").optional(),
    parent: id("Parent organization or project").optional(),
    shortName: text("User friendly short name").optional(),
    description: text("Description of the TagKey").optional(),
    etag: text("Entity tag for optimistic concurrency").optional(),
    purpose: z
      .enum(["PURPOSE_UNSPECIFIED", "GCE_FIREWALL", "DATA_GOVERNANCE"])
      .optional()
      .describe("Purpose of the TagKey"),
    purposeData: z.record(id("Purpose data key"), text("Purpose data value")).optional(),
  })
  .strict();

const tagValueBody = z
  .object({
    name: id("Resource name tagValues/{id}").optional(),
    parent: id("Parent TagKey, e.g. tagKeys/123").optional(),
    shortName: text("User assigned short name").optional(),
    description: text("Description of the TagValue").optional(),
    etag: text("Entity tag for optimistic concurrency").optional(),
  })
  .strict();

const tagHoldBody = z
  .object({
    holder: id("Resource where the TagValue is used").optional(),
    origin: text("Human readable origin of the request").optional(),
    helpLink: text("URL explaining how to remove the hold").optional(),
  })
  .strict();

const moveProjectBody = z
  .object({
    destinationParent: id("New parent of the project").optional(),
  })
  .strict();

const undeleteProjectBody = z
  .object({
    name: id("Resource name of the project").optional(),
  })
  .strict();

const getIamPolicyBody = z
  .object({
    options: z
      .object({
        requestedPolicyVersion: z.number().int().min(0).max(100).optional(),
      })
      .strict()
      .optional()
      .describe("Options for GetIamPolicy"),
  })
  .strict();

const policyBody = z
  .object({
    auditConfigs: z.array(z.unknown()).max(MAX_ITEMS).optional(),
    bindings: z.array(z.unknown()).max(MAX_ITEMS).optional(),
    etag: text("Optimistic concurrency token").optional(),
    version: z.number().int().min(0).max(100).optional(),
  })
  .strict();

const setIamPolicyBody = z
  .object({
    policy: policyBody.optional().describe("Complete policy to be applied"),
    updateMask: text("Fields of the policy to modify").optional(),
  })
  .strict();

const testIamPermissionsBody = z
  .object({
    permissions: z.array(id("Permission to check")).max(MAX_ITEMS).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactCredentials(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Refuse oversized input before a schema ever inspects it. */
function assertBounded(input: unknown): void {
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("Input is not serializable");
  }
  if (serialized.length > MAX_INPUT_CHARS) {
    throw new Error("Input too large");
  }
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    const candidate: unknown = input ?? {};
    assertSafeInput(candidate);
    assertBounded(candidate);
    parsed = schema.parse(candidate);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

const effectiveTagsListSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: id("Full resource name, e.g. //cloudresourcemanager.googleapis.com/projects/123").optional(),
  })
  .strict();

const foldersListSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: id("Parent resource, e.g. organizations/123").optional(),
    showDeleted: z.boolean().optional().describe("Include DELETE_REQUESTED folders"),
  })
  .strict();

const foldersCreateSchema = z.object({ ...commonShape, body: folderBody }).strict();

const foldersSearchSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    query: text("Search expression, e.g. displayName=Test*").optional(),
  })
  .strict();

const liensListSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: id("Resource the Liens are attached to, e.g. projects/1234").optional(),
  })
  .strict();

const liensCreateSchema = z.object({ ...commonShape, body: lienBody }).strict();

const organizationsSearchSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    query: text("Search expression, e.g. domain:google.com").optional(),
  })
  .strict();

const projectsListSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: id("Parent resource, e.g. folders/123").optional(),
    showDeleted: z.boolean().optional().describe("Include DELETE_REQUESTED projects"),
  })
  .strict();

const projectsCreateSchema = z.object({ ...commonShape, body: projectBody }).strict();

const projectsSearchSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    query: text("Search expression, e.g. name:how*").optional(),
  })
  .strict();

const tagBindingsListSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: id("Full resource name of the resource").optional(),
  })
  .strict();

const tagBindingsCreateSchema = z
  .object({ ...commonShape, ...validateOnlyShape, body: tagBindingBody })
  .strict();

const tagKeysListSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: id("Parent of the TagKeys, e.g. organizations/123").optional(),
  })
  .strict();

const tagKeysCreateSchema = z
  .object({ ...commonShape, ...validateOnlyShape, body: tagKeyBody })
  .strict();

const tagKeysGetNamespacedSchema = z
  .object({
    ...commonShape,
    name: id("Namespaced key name {parentId}/{keyShort}").optional(),
  })
  .strict();

const tagValuesListSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: id("Parent TagKey or TagValue, e.g. tagKeys/123").optional(),
  })
  .strict();

const tagValuesCreateSchema = z
  .object({ ...commonShape, ...validateOnlyShape, body: tagValueBody })
  .strict();

const tagValuesGetNamespacedSchema = z
  .object({
    ...commonShape,
    name: id("Namespaced value name {parentId}/{key}/{value}").optional(),
  })
  .strict();

const tagHoldsDeleteSchema = z
  .object({
    ...commonShape,
    ...validateOnlyShape,
    name: id("TagHold name tagValues/{id}/tagHolds/{id}"),
  })
  .strict();

const tagValuesGetSchema = z
  .object({
    ...commonShape,
    name: id("TagValue name, e.g. tagValues/456"),
  })
  .strict();

const tagValuesPatchSchema = z
  .object({
    ...commonShape,
    ...validateOnlyShape,
    name: id("TagValue name, e.g. tagValues/456"),
    updateMask: text("Fields to update").optional(),
    body: tagValueBody,
  })
  .strict();

const projectsMoveSchema = z
  .object({
    ...commonShape,
    name: id("Project name, e.g. projects/415104041262"),
    body: moveProjectBody,
  })
  .strict();

const projectsUndeleteSchema = z
  .object({
    ...commonShape,
    name: id("Project name, e.g. projects/415104041262"),
    body: undeleteProjectBody.optional(),
  })
  .strict();

const tagHoldsListSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: id("Parent TagValue, e.g. tagValues/123"),
    filter: text("AIP-160 filter expression").optional(),
  })
  .strict();

const tagHoldsCreateSchema = z
  .object({
    ...commonShape,
    ...validateOnlyShape,
    parent: id("Parent TagValue, e.g. tagValues/123"),
    body: tagHoldBody,
  })
  .strict();

const tagValuesGetIamPolicySchema = z
  .object({
    ...commonShape,
    resource: id("Resource name, e.g. tagValues/1234"),
    body: getIamPolicyBody.optional(),
  })
  .strict();

const tagValuesSetIamPolicySchema = z
  .object({
    ...commonShape,
    resource: id("Resource name, e.g. tagValues/1234"),
    body: setIamPolicyBody,
  })
  .strict();

const tagValuesTestIamPermissionsSchema = z
  .object({
    ...commonShape,
    resource: id("Resource name, e.g. tagValues/1234"),
    body: testIamPermissionsBody,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "effectiveTags_list",
      description: "List the effective tags that apply to a Google Cloud resource.",
      method: "GET",
      path: "/v3/effectiveTags",
      operationId: "cloudresourcemanager.effectiveTags.list",
      inputSchema: effectiveTagsListSchema,
      handler: (input) => run(effectiveTagsListSchema, input, (p) => client.effectiveTagsList(p)),
    },
    {
      name: "folders_list",
      description: "List the folders that are direct descendants of a parent resource.",
      method: "GET",
      path: "/v3/folders",
      operationId: "cloudresourcemanager.folders.list",
      inputSchema: foldersListSchema,
      handler: (input) => run(foldersListSchema, input, (p) => client.foldersList(p)),
    },
    {
      name: "folders_create",
      description: "Create a folder in the resource hierarchy and return the tracking operation.",
      method: "POST",
      path: "/v3/folders",
      operationId: "cloudresourcemanager.folders.create",
      inputSchema: foldersCreateSchema,
      handler: (input) =>
        run(foldersCreateSchema, input, (p) => client.foldersCreate(p.body as Folder, p)),
    },
    {
      name: "folders_search",
      description: "Search folders that match specific filter criteria.",
      method: "GET",
      path: "/v3/folders:search",
      operationId: "cloudresourcemanager.folders.search",
      inputSchema: foldersSearchSchema,
      handler: (input) => run(foldersSearchSchema, input, (p) => client.foldersSearch(p)),
    },
    {
      name: "liens_list",
      description: "List all Liens applied to a parent resource.",
      method: "GET",
      path: "/v3/liens",
      operationId: "cloudresourcemanager.liens.list",
      inputSchema: liensListSchema,
      handler: (input) => run(liensListSchema, input, (p) => client.liensList(p)),
    },
    {
      name: "liens_create",
      description: "Create a Lien on the resource denoted by the parent field.",
      method: "POST",
      path: "/v3/liens",
      operationId: "cloudresourcemanager.liens.create",
      inputSchema: liensCreateSchema,
      handler: (input) => run(liensCreateSchema, input, (p) => client.liensCreate(p.body as Lien, p)),
    },
    {
      name: "organizations_search",
      description: "Search organization resources visible to the caller.",
      method: "GET",
      path: "/v3/organizations:search",
      operationId: "cloudresourcemanager.organizations.search",
      inputSchema: organizationsSearchSchema,
      handler: (input) =>
        run(organizationsSearchSchema, input, (p) => client.organizationsSearch(p)),
    },
    {
      name: "projects_list",
      description: "List projects that are direct children of a folder or organization.",
      method: "GET",
      path: "/v3/projects",
      operationId: "cloudresourcemanager.projects.list",
      inputSchema: projectsListSchema,
      handler: (input) => run(projectsListSchema, input, (p) => client.projectsList(p)),
    },
    {
      name: "projects_create",
      description: "Request that a new project be created.",
      method: "POST",
      path: "/v3/projects",
      operationId: "cloudresourcemanager.projects.create",
      inputSchema: projectsCreateSchema,
      handler: (input) =>
        run(projectsCreateSchema, input, (p) => client.projectsCreate(p.body, p)),
    },
    {
      name: "projects_search",
      description: "Search projects the caller can get and that match the query.",
      method: "GET",
      path: "/v3/projects:search",
      operationId: "cloudresourcemanager.projects.search",
      inputSchema: projectsSearchSchema,
      handler: (input) => run(projectsSearchSchema, input, (p) => client.projectsSearch(p)),
    },
    {
      name: "tagBindings_list",
      description: "List the TagBindings for a Google Cloud resource.",
      method: "GET",
      path: "/v3/tagBindings",
      operationId: "cloudresourcemanager.tagBindings.list",
      inputSchema: tagBindingsListSchema,
      handler: (input) => run(tagBindingsListSchema, input, (p) => client.tagBindingsList(p)),
    },
    {
      name: "tagBindings_create",
      description: "Create a TagBinding between a TagValue and a Google Cloud resource.",
      method: "POST",
      path: "/v3/tagBindings",
      operationId: "cloudresourcemanager.tagBindings.create",
      inputSchema: tagBindingsCreateSchema,
      handler: (input) =>
        run(tagBindingsCreateSchema, input, (p) =>
          client.tagBindingsCreate(p.body as TagBinding, p)
        ),
    },
    {
      name: "tagKeys_list",
      description: "List all TagKeys for a parent resource.",
      method: "GET",
      path: "/v3/tagKeys",
      operationId: "cloudresourcemanager.tagKeys.list",
      inputSchema: tagKeysListSchema,
      handler: (input) => run(tagKeysListSchema, input, (p) => client.tagKeysList(p)),
    },
    {
      name: "tagKeys_create",
      description: "Create a new TagKey under a parent resource.",
      method: "POST",
      path: "/v3/tagKeys",
      operationId: "cloudresourcemanager.tagKeys.create",
      inputSchema: tagKeysCreateSchema,
      handler: (input) =>
        run(tagKeysCreateSchema, input, (p) => client.tagKeysCreate(p.body as TagKey, p)),
    },
    {
      name: "tagKeys_getNamespaced",
      description: "Retrieve a TagKey by its namespaced name.",
      method: "GET",
      path: "/v3/tagKeys/namespaced",
      operationId: "cloudresourcemanager.tagKeys.getNamespaced",
      inputSchema: tagKeysGetNamespacedSchema,
      handler: (input) =>
        run(tagKeysGetNamespacedSchema, input, (p) => client.tagKeysGetNamespaced(p)),
    },
    {
      name: "tagValues_list",
      description: "List all TagValues for a specific TagKey.",
      method: "GET",
      path: "/v3/tagValues",
      operationId: "cloudresourcemanager.tagValues.list",
      inputSchema: tagValuesListSchema,
      handler: (input) => run(tagValuesListSchema, input, (p) => client.tagValuesList(p)),
    },
    {
      name: "tagValues_create",
      description: "Create a TagValue as a child of the specified TagKey.",
      method: "POST",
      path: "/v3/tagValues",
      operationId: "cloudresourcemanager.tagValues.create",
      inputSchema: tagValuesCreateSchema,
      handler: (input) =>
        run(tagValuesCreateSchema, input, (p) => client.tagValuesCreate(p.body as TagValue, p)),
    },
    {
      name: "tagValues_getNamespaced",
      description: "Retrieve a TagValue by its namespaced name.",
      method: "GET",
      path: "/v3/tagValues/namespaced",
      operationId: "cloudresourcemanager.tagValues.getNamespaced",
      inputSchema: tagValuesGetNamespacedSchema,
      handler: (input) =>
        run(tagValuesGetNamespacedSchema, input, (p) => client.tagValuesGetNamespaced(p)),
    },
    {
      name: "tagHolds_delete",
      description: "Delete a TagHold.",
      method: "DELETE",
      path: "/v3/{name}",
      operationId: "cloudresourcemanager.tagValues.tagHolds.delete",
      inputSchema: tagHoldsDeleteSchema,
      handler: (input) => run(tagHoldsDeleteSchema, input, (p) => client.tagHoldsDelete(p)),
    },
    {
      name: "tagValues_get",
      description: "Retrieve a TagValue by resource name.",
      method: "GET",
      path: "/v3/{name}",
      operationId: "cloudresourcemanager.tagValues.get",
      inputSchema: tagValuesGetSchema,
      handler: (input) => run(tagValuesGetSchema, input, (p) => client.tagValuesGet(p)),
    },
    {
      name: "tagValues_patch",
      description: "Update the attributes of a TagValue resource.",
      method: "PATCH",
      path: "/v3/{name}",
      operationId: "cloudresourcemanager.tagValues.patch",
      inputSchema: tagValuesPatchSchema,
      handler: (input) =>
        run(tagValuesPatchSchema, input, (p) =>
          client.tagValuesPatch(p, p.body as TagValue)
        ),
    },
    {
      name: "projects_move",
      description: "Move a project under a new resource parent.",
      method: "POST",
      path: "/v3/{name}:move",
      operationId: "cloudresourcemanager.projects.move",
      inputSchema: projectsMoveSchema,
      handler: (input) =>
        run(projectsMoveSchema, input, (p) =>
          client.projectsMove(p, p.body as MoveProjectRequest)
        ),
    },
    {
      name: "projects_undelete",
      description: "Restore a project that has a DELETE_REQUESTED lifecycle state.",
      method: "POST",
      path: "/v3/{name}:undelete",
      operationId: "cloudresourcemanager.projects.undelete",
      inputSchema: projectsUndeleteSchema,
      handler: (input) =>
        run(projectsUndeleteSchema, input, (p) =>
          client.projectsUndelete(p, (p.body ?? {}) as UndeleteProjectRequest)
        ),
    },
    {
      name: "tagHolds_list",
      description: "List TagHolds under a TagValue.",
      method: "GET",
      path: "/v3/{parent}/tagHolds",
      operationId: "cloudresourcemanager.tagValues.tagHolds.list",
      inputSchema: tagHoldsListSchema,
      handler: (input) => run(tagHoldsListSchema, input, (p) => client.tagHoldsList(p)),
    },
    {
      name: "tagHolds_create",
      description: "Create a TagHold under a TagValue.",
      method: "POST",
      path: "/v3/{parent}/tagHolds",
      operationId: "cloudresourcemanager.tagValues.tagHolds.create",
      inputSchema: tagHoldsCreateSchema,
      handler: (input) =>
        run(tagHoldsCreateSchema, input, (p) => client.tagHoldsCreate(p, p.body as TagHold)),
    },
    {
      name: "tagValues_getIamPolicy",
      description: "Get the IAM access control policy for a TagValue.",
      method: "POST",
      path: "/v3/{resource}:getIamPolicy",
      operationId: "cloudresourcemanager.tagValues.getIamPolicy",
      inputSchema: tagValuesGetIamPolicySchema,
      handler: (input) =>
        run(tagValuesGetIamPolicySchema, input, (p) =>
          client.tagValuesGetIamPolicy(p, (p.body ?? {}) as GetIamPolicyRequest)
        ),
    },
    {
      name: "tagValues_setIamPolicy",
      description: "Set the IAM access control policy on a TagValue.",
      method: "POST",
      path: "/v3/{resource}:setIamPolicy",
      operationId: "cloudresourcemanager.tagValues.setIamPolicy",
      inputSchema: tagValuesSetIamPolicySchema,
      handler: (input) =>
        run(tagValuesSetIamPolicySchema, input, (p) =>
          client.tagValuesSetIamPolicy(p, p.body as SetIamPolicyRequest)
        ),
    },
    {
      name: "tagValues_testIamPermissions",
      description: "Return the permissions the caller has on a TagValue.",
      method: "POST",
      path: "/v3/{resource}:testIamPermissions",
      operationId: "cloudresourcemanager.tagValues.testIamPermissions",
      inputSchema: tagValuesTestIamPermissionsSchema,
      handler: (input) =>
        run(tagValuesTestIamPermissionsSchema, input, (p) =>
          client.tagValuesTestIamPermissions(p, p.body as TestIamPermissionsRequest)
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
