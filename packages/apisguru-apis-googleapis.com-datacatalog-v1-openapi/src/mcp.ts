import { z } from "zod";
import { ApiError, OrchidClient, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Data Catalog API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-datacatalog-v1-openapi";
const SERVER_VERSION = "1.0.0";

/** Query parameters shared by every Data Catalog operation. */
const commonQueryShape = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key identifying the caller project"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier for the caller"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  access_token: z.string().optional().describe("OAuth access token"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  callback: z.string().optional().describe("JSONP callback name"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const bodySchema = z
  .record(z.string(), z.unknown())
  .optional()
  .describe("Request body as a JSON object, matching the operation's request schema");

const namePath = z.string().min(1).describe("Resource name in the form projects/{project}/locations/{location}/...");
const parentPath = z
  .string()
  .min(1)
  .describe("Parent resource name, for example projects/{project}/locations/{location}");
const resourcePath = z.string().min(1).describe("Resource name of the policy tag, taxonomy, or other IAM target");

function toQuery(input: unknown): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (typeof input !== "object" || input === null) {
    return out;
  }
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.filter((item): item is string => typeof item === "string");
    }
  }
  return out;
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
    return errorResult(new Error(parsed.error.message));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function defineTool<Schema extends z.ZodTypeAny>(
  meta: ToolMeta,
  inputSchema: Schema,
  execute: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>
): (client: OrchidClient) => McpTool {
  return (client: OrchidClient): McpTool => ({
    ...meta,
    inputSchema,
    handler: (input: unknown): Promise<McpToolResult> =>
      run(inputSchema, input, (parsed) => execute(client, parsed)),
  });
}

const searchCatalog = defineTool(
  {
    name: "search_catalog",
    description:
      "Search Data Catalog for multiple resources like entries and tags that match a query (POST /v1/catalog:search).",
    method: "POST",
    path: "/v1/catalog:search",
    operationId: "datacatalog.catalog.search",
  },
  z.object({ body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { body, ...query } = input;
    return client.searchCatalog(body ?? {}, { query: toQuery(query) });
  }
);

const lookupEntry = defineTool(
  {
    name: "lookup_entry",
    description:
      "Get an entry by its target resource name, using a fully qualified name, linked resource, SQL name, or project/location scope (GET /v1/entries:lookup).",
    method: "GET",
    path: "/v1/entries:lookup",
    operationId: "datacatalog.entries.lookup",
  },
  z
    .object({
      fullyQualifiedName: z.string().optional().describe("Fully Qualified Name of the resource"),
      linkedResource: z.string().optional().describe("Full resource name the entry represents"),
      location: z.string().optional().describe("Location where the lookup is performed"),
      project: z.string().optional().describe("Project where the lookup is performed"),
      sqlResource: z.string().optional().describe("SQL name of the entry, case-sensitive"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { fullyQualifiedName, linkedResource, location, project, sqlResource, ...query } = input;
    return client.lookupEntry(
      { fullyQualifiedName, linkedResource, location, project, sqlResource },
      { query: toQuery(query) }
    );
  }
);

const deletePolicyTag = defineTool(
  {
    name: "delete_policy_tag",
    description:
      "Delete a policy tag together with its descendants, their policies and tag references (DELETE /v1/{name}).",
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.delete",
  },
  z.object({ name: namePath, force: z.boolean().optional().describe("Delete the field from tags that use it"), ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, force, ...query } = input;
    return client.deletePolicyTag(name, { force }, { query: toQuery(query) });
  }
);

const getPolicyTag = defineTool(
  {
    name: "get_policy_tag",
    description: "Get a single policy tag by resource name (GET /v1/{name}).",
    method: "GET",
    path: "/v1/{name}",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.get",
  },
  z.object({ name: namePath, readMask: z.string().optional().describe("Fields to return; empty returns all"), ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, readMask, ...query } = input;
    return client.getPolicyTag(name, { readMask }, { query: toQuery(query) });
  }
);

const patchPolicyTag = defineTool(
  {
    name: "patch_policy_tag",
    description:
      "Update a policy tag's display name, description, or parent policy tag (PATCH /v1/{name}).",
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.patch",
  },
  z
    .object({
      name: namePath,
      body: bodySchema,
      updateMask: z.string().optional().describe("Comma separated field mask of updated fields"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { name, body, updateMask, ...query } = input;
    return client.patchPolicyTag(name, body ?? {}, { updateMask }, { query: toQuery(query) });
  }
);

const listOperations = defineTool(
  {
    name: "list_operations",
    description: "List long-running operations under a resource (GET /v1/{name}/operations).",
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "datacatalog.projects.locations.operations.list",
  },
  z
    .object({
      name: namePath,
      filter: z.string().optional().describe("Standard list filter"),
      pageSize: z.number().int().min(0).optional().describe("Maximum number of results"),
      pageToken: z.string().optional().describe("Pagination token from a previous call"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { name, filter, pageSize, pageToken, ...query } = input;
    return client.listOperations(name, { filter, pageSize, pageToken }, { query: toQuery(query) });
  }
);

const cancelOperation = defineTool(
  {
    name: "cancel_operation",
    description: "Start asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "datacatalog.projects.locations.operations.cancel",
  },
  z.object({ name: namePath, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, ...query } = input;
    return client.cancelOperation(name, { query: toQuery(query) });
  }
);

const modifyEntryContacts = defineTool(
  {
    name: "modify_entry_contacts",
    description: "Replace the contacts of an entry, part of its business context (POST /v1/{name}:modifyEntryContacts).",
    method: "POST",
    path: "/v1/{name}:modifyEntryContacts",
    operationId: "datacatalog.projects.locations.entryGroups.entries.modifyEntryContacts",
  },
  z.object({ name: namePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, body, ...query } = input;
    return client.modifyEntryContacts(name, body ?? {}, { query: toQuery(query) });
  }
);

const modifyEntryOverview = defineTool(
  {
    name: "modify_entry_overview",
    description: "Replace the overview of an entry, part of its business context (POST /v1/{name}:modifyEntryOverview).",
    method: "POST",
    path: "/v1/{name}:modifyEntryOverview",
    operationId: "datacatalog.projects.locations.entryGroups.entries.modifyEntryOverview",
  },
  z.object({ name: namePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, body, ...query } = input;
    return client.modifyEntryOverview(name, body ?? {}, { query: toQuery(query) });
  }
);

const renameEnumValue = defineTool(
  {
    name: "rename_enum_value",
    description: "Rename an enum value of a tag template field, keeping it unique (POST /v1/{name}:rename).",
    method: "POST",
    path: "/v1/{name}:rename",
    operationId: "datacatalog.projects.locations.tagTemplates.fields.enumValues.rename",
  },
  z.object({ name: namePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, body, ...query } = input;
    return client.renameEnumValue(name, body ?? {}, { query: toQuery(query) });
  }
);

const replaceTaxonomy = defineTool(
  {
    name: "replace_taxonomy",
    description:
      "Replace a taxonomy and its whole policy tag hierarchy from a serialized taxonomy (POST /v1/{name}:replace).",
    method: "POST",
    path: "/v1/{name}:replace",
    operationId: "datacatalog.projects.locations.taxonomies.replace",
  },
  z.object({ name: namePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, body, ...query } = input;
    return client.replaceTaxonomy(name, body ?? {}, { query: toQuery(query) });
  }
);

const starEntry = defineTool(
  {
    name: "star_entry",
    description: "Mark an entry as starred for the current user (POST /v1/{name}:star).",
    method: "POST",
    path: "/v1/{name}:star",
    operationId: "datacatalog.projects.locations.entryGroups.entries.star",
  },
  z.object({ name: namePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, body, ...query } = input;
    return client.starEntry(name, body ?? {}, { query: toQuery(query) });
  }
);

const unstarEntry = defineTool(
  {
    name: "unstar_entry",
    description: "Remove the star from an entry for the current user (POST /v1/{name}:unstar).",
    method: "POST",
    path: "/v1/{name}:unstar",
    operationId: "datacatalog.projects.locations.entryGroups.entries.unstar",
  },
  z.object({ name: namePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { name, body, ...query } = input;
    return client.unstarEntry(name, body ?? {}, { query: toQuery(query) });
  }
);

const listEntries = defineTool(
  {
    name: "list_entries",
    description: "List entries of an entry group (GET /v1/{parent}/entries).",
    method: "GET",
    path: "/v1/{parent}/entries",
    operationId: "datacatalog.projects.locations.entryGroups.entries.list",
  },
  z
    .object({
      parent: parentPath,
      pageSize: z.number().int().min(0).max(1000).optional().describe("Maximum number of items to return"),
      pageToken: z.string().optional().describe("Pagination token of the next page"),
      readMask: z.string().optional().describe("Fields to return for each entry"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, pageSize, pageToken, readMask, ...query } = input;
    return client.listEntries(parent, { pageSize, pageToken, readMask }, { query: toQuery(query) });
  }
);

const createEntry = defineTool(
  {
    name: "create_entry",
    description: "Create a custom entry inside an entry group (POST /v1/{parent}/entries).",
    method: "POST",
    path: "/v1/{parent}/entries",
    operationId: "datacatalog.projects.locations.entryGroups.entries.create",
  },
  z
    .object({
      parent: parentPath,
      entryId: z.string().max(64).optional().describe("ID of the entry to create"),
      body: bodySchema,
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, entryId, body, ...query } = input;
    return client.createEntry(parent, body ?? {}, { entryId }, { query: toQuery(query) });
  }
);

const importEntries = defineTool(
  {
    name: "import_entries",
    description:
      "Import entries from a Cloud Storage snapshot into an entry group, returning a long-running operation (POST /v1/{parent}/entries:import).",
    method: "POST",
    path: "/v1/{parent}/entries:import",
    operationId: "datacatalog.projects.locations.entryGroups.entries.import",
  },
  z.object({ parent: parentPath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { parent, body, ...query } = input;
    return client.importEntries(parent, body ?? {}, { query: toQuery(query) });
  }
);

const listEntryGroups = defineTool(
  {
    name: "list_entry_groups",
    description: "List entry groups in a location (GET /v1/{parent}/entryGroups).",
    method: "GET",
    path: "/v1/{parent}/entryGroups",
    operationId: "datacatalog.projects.locations.entryGroups.list",
  },
  z
    .object({
      parent: parentPath,
      pageSize: z.number().int().min(0).max(1000).optional().describe("Maximum number of items to return"),
      pageToken: z.string().optional().describe("Pagination token of the next page"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, pageSize, pageToken, ...query } = input;
    return client.listEntryGroups(parent, { pageSize, pageToken }, { query: toQuery(query) });
  }
);

const createEntryGroup = defineTool(
  {
    name: "create_entry_group",
    description: "Create an entry group in a project and location (POST /v1/{parent}/entryGroups).",
    method: "POST",
    path: "/v1/{parent}/entryGroups",
    operationId: "datacatalog.projects.locations.entryGroups.create",
  },
  z
    .object({
      parent: parentPath,
      entryGroupId: z.string().max(64).optional().describe("ID of the entry group to create"),
      body: bodySchema,
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, entryGroupId, body, ...query } = input;
    return client.createEntryGroup(parent, body ?? {}, { entryGroupId }, { query: toQuery(query) });
  }
);

const createTagTemplateField = defineTool(
  {
    name: "create_tag_template_field",
    description: "Create a field in a tag template (POST /v1/{parent}/fields).",
    method: "POST",
    path: "/v1/{parent}/fields",
    operationId: "datacatalog.projects.locations.tagTemplates.fields.create",
  },
  z
    .object({
      parent: parentPath,
      tagTemplateFieldId: z.string().max(128).optional().describe("ID of the tag template field"),
      body: bodySchema,
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, tagTemplateFieldId, body, ...query } = input;
    return client.createTagTemplateField(parent, body ?? {}, { tagTemplateFieldId }, { query: toQuery(query) });
  }
);

const listPolicyTags = defineTool(
  {
    name: "list_policy_tags",
    description: "List all policy tags in a taxonomy (GET /v1/{parent}/policyTags).",
    method: "GET",
    path: "/v1/{parent}/policyTags",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.list",
  },
  z
    .object({
      parent: parentPath,
      pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return"),
      pageToken: z.string().optional().describe("Pagination token of the next page"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, pageSize, pageToken, ...query } = input;
    return client.listPolicyTags(parent, { pageSize, pageToken }, { query: toQuery(query) });
  }
);

const createPolicyTag = defineTool(
  {
    name: "create_policy_tag",
    description: "Create a policy tag inside a taxonomy (POST /v1/{parent}/policyTags).",
    method: "POST",
    path: "/v1/{parent}/policyTags",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.create",
  },
  z.object({ parent: parentPath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { parent, body, ...query } = input;
    return client.createPolicyTag(parent, body ?? {}, { query: toQuery(query) });
  }
);

const createTagTemplate = defineTool(
  {
    name: "create_tag_template",
    description: "Create a tag template in a project and location (POST /v1/{parent}/tagTemplates).",
    method: "POST",
    path: "/v1/{parent}/tagTemplates",
    operationId: "datacatalog.projects.locations.tagTemplates.create",
  },
  z
    .object({
      parent: parentPath,
      tagTemplateId: z.string().max(64).optional().describe("ID of the tag template to create"),
      body: bodySchema,
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, tagTemplateId, body, ...query } = input;
    return client.createTagTemplate(parent, body ?? {}, { tagTemplateId }, { query: toQuery(query) });
  }
);

const listTags = defineTool(
  {
    name: "list_tags",
    description: "List tags assigned to an entry or entry group (GET /v1/{parent}/tags).",
    method: "GET",
    path: "/v1/{parent}/tags",
    operationId: "datacatalog.projects.locations.entryGroups.tags.list",
  },
  z
    .object({
      parent: parentPath,
      pageSize: z.number().int().min(0).max(1000).optional().describe("Maximum number of tags to return"),
      pageToken: z.string().optional().describe("Pagination token of the next page"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, pageSize, pageToken, ...query } = input;
    return client.listTags(parent, { pageSize, pageToken }, { query: toQuery(query) });
  }
);

const createTag = defineTool(
  {
    name: "create_tag",
    description: "Create a tag and assign it to an entry or entry group (POST /v1/{parent}/tags).",
    method: "POST",
    path: "/v1/{parent}/tags",
    operationId: "datacatalog.projects.locations.entryGroups.tags.create",
  },
  z.object({ parent: parentPath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { parent, body, ...query } = input;
    return client.createTag(parent, body ?? {}, { query: toQuery(query) });
  }
);

const reconcileTags = defineTool(
  {
    name: "reconcile_tags",
    description:
      "Create, update, or delete the tags of an entry so they match a template-driven list, returning a long-running operation (POST /v1/{parent}/tags:reconcile).",
    method: "POST",
    path: "/v1/{parent}/tags:reconcile",
    operationId: "datacatalog.projects.locations.entryGroups.entries.tags.reconcile",
  },
  z.object({ parent: parentPath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { parent, body, ...query } = input;
    return client.reconcileTags(parent, body ?? {}, { query: toQuery(query) });
  }
);

const listTaxonomies = defineTool(
  {
    name: "list_taxonomies",
    description: "List the taxonomies of a project in a location (GET /v1/{parent}/taxonomies).",
    method: "GET",
    path: "/v1/{parent}/taxonomies",
    operationId: "datacatalog.projects.locations.taxonomies.list",
  },
  z
    .object({
      parent: parentPath,
      filter: z.string().optional().describe("Filter such as service=dataplex"),
      pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return"),
      pageToken: z.string().optional().describe("Pagination token of the next page"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, filter, pageSize, pageToken, ...query } = input;
    return client.listTaxonomies(parent, { filter, pageSize, pageToken }, { query: toQuery(query) });
  }
);

const createTaxonomy = defineTool(
  {
    name: "create_taxonomy",
    description: "Create an empty taxonomy in a project and location (POST /v1/{parent}/taxonomies).",
    method: "POST",
    path: "/v1/{parent}/taxonomies",
    operationId: "datacatalog.projects.locations.taxonomies.create",
  },
  z.object({ parent: parentPath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { parent, body, ...query } = input;
    return client.createTaxonomy(parent, body ?? {}, { query: toQuery(query) });
  }
);

const exportTaxonomies = defineTool(
  {
    name: "export_taxonomies",
    description:
      "Export taxonomies with their nested policy tags as serialized protocol buffers (GET /v1/{parent}/taxonomies:export).",
    method: "GET",
    path: "/v1/{parent}/taxonomies:export",
    operationId: "datacatalog.projects.locations.taxonomies.export",
  },
  z
    .object({
      parent: parentPath,
      serializedTaxonomies: z.boolean().optional().describe("Export policy tags as nested protocol buffers"),
      taxonomies: z.array(z.string()).optional().describe("Resource names of the taxonomies to export"),
      ...commonQueryShape,
    })
    .strict(),
  async (client, input) => {
    const { parent, serializedTaxonomies, taxonomies, ...query } = input;
    return client.exportTaxonomies(parent, { serializedTaxonomies, taxonomies }, { query: toQuery(query) });
  }
);

const importTaxonomies = defineTool(
  {
    name: "import_taxonomies",
    description:
      "Create taxonomies and policy tags in bulk from an inline or cross-regional source (POST /v1/{parent}/taxonomies:import).",
    method: "POST",
    path: "/v1/{parent}/taxonomies:import",
    operationId: "datacatalog.projects.locations.taxonomies.import",
  },
  z.object({ parent: parentPath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { parent, body, ...query } = input;
    return client.importTaxonomies(parent, body ?? {}, { query: toQuery(query) });
  }
);

const getIamPolicy = defineTool(
  {
    name: "get_iam_policy",
    description: "Get the IAM policy of a policy tag or taxonomy (POST /v1/{resource}:getIamPolicy).",
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.getIamPolicy",
  },
  z.object({ resource: resourcePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { resource, body, ...query } = input;
    return client.getIamPolicy(resource, body ?? {}, { query: toQuery(query) });
  }
);

const setIamPolicy = defineTool(
  {
    name: "set_iam_policy",
    description: "Set the IAM policy of a policy tag or taxonomy (POST /v1/{resource}:setIamPolicy).",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.setIamPolicy",
  },
  z.object({ resource: resourcePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { resource, body, ...query } = input;
    return client.setIamPolicy(resource, body ?? {}, { query: toQuery(query) });
  }
);

const testIamPermissions = defineTool(
  {
    name: "test_iam_permissions",
    description:
      "Return the caller's permissions on a policy tag or taxonomy (POST /v1/{resource}:testIamPermissions).",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.testIamPermissions",
  },
  z.object({ resource: resourcePath, body: bodySchema, ...commonQueryShape }).strict(),
  async (client, input) => {
    const { resource, body, ...query } = input;
    return client.testIamPermissions(resource, body ?? {}, { query: toQuery(query) });
  }
);

const TOOL_FACTORIES: readonly ((client: OrchidClient) => McpTool)[] = [
  searchCatalog,
  lookupEntry,
  deletePolicyTag,
  getPolicyTag,
  patchPolicyTag,
  listOperations,
  cancelOperation,
  modifyEntryContacts,
  modifyEntryOverview,
  renameEnumValue,
  replaceTaxonomy,
  starEntry,
  unstarEntry,
  listEntries,
  createEntry,
  importEntries,
  listEntryGroups,
  createEntryGroup,
  createTagTemplateField,
  listPolicyTags,
  createPolicyTag,
  createTagTemplate,
  listTags,
  createTag,
  reconcileTags,
  listTaxonomies,
  createTaxonomy,
  exportTaxonomies,
  importTaxonomies,
  getIamPolicy,
  setIamPolicy,
  testIamPermissions,
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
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
