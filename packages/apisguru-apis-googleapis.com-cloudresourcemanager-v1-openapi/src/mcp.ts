import { z } from "zod";
import {
  ApiError,
  CloudResourceManagerClient,
  type ClientOptions,
  type GoogleQuery,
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

/** Semantic MCP server exposing every operation of the Cloud Resource Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi";
const SERVER_VERSION = "v1";

/** Query parameters shared by every Google API operation. */
const commonQuerySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional(),
    access_token: z.string().optional(),
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().optional(),
    fields: z.string().optional(),
    key: z.string().optional(),
    oauth_token: z.string().optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().max(40).optional(),
    upload_protocol: z.string().optional(),
    uploadType: z.string().optional(),
  })
  .strict();

const liensQuerySchema = commonQuerySchema
  .extend({
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
    parent: z.string().min(1).optional(),
  })
  .strict();

const projectsQuerySchema = commonQuerySchema
  .extend({
    filter: z.string().optional(),
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
  })
  .strict();

/** A single path segment identifier (project id, provider id, ...). */
const idSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "must be a plain identifier");

/** A resource name such as `projects/1234` or `organizations/1234`. */
const resourceNameSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "must be a resource name");

const resourceIdSchema = z
  .object({ id: z.string().optional(), type: z.string().optional() })
  .strict();

const projectLifecycleSchema = z.enum([
  "LIFECYCLE_STATE_UNSPECIFIED",
  "ACTIVE",
  "DELETE_REQUESTED",
  "DELETE_IN_PROGRESS",
]);

const projectSchema = z
  .object({
    projectNumber: z.string().optional(),
    projectId: z.string().optional(),
    name: z.string().optional(),
    labels: z.record(z.string()).optional(),
    lifecycleState: projectLifecycleSchema.optional(),
    createTime: z.string().optional(),
    parent: resourceIdSchema.optional(),
  })
  .strict();

const lienSchema = z
  .object({
    name: z.string().optional(),
    parent: z.string().optional(),
    restrictions: z.array(z.string()).optional(),
    origin: z.string().optional(),
    createTime: z.string().optional(),
    reason: z.string().optional(),
  })
  .strict();

const exprSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const bindingSchema = z
  .object({
    role: z.string().optional(),
    members: z.array(z.string()).optional(),
    condition: exprSchema.optional(),
  })
  .strict();

const auditLogConfigSchema = z
  .object({
    logType: z
      .enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"])
      .optional(),
    exemptedMembers: z.array(z.string()).optional(),
  })
  .strict();

const auditConfigSchema = z
  .object({
    service: z.string().optional(),
    auditLogConfigs: z.array(auditLogConfigSchema).optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    bindings: z.array(bindingSchema).optional(),
    auditConfigs: z.array(auditConfigSchema).optional(),
    etag: z.string().optional(),
  })
  .strict();

const getIamPolicyBodySchema = z
  .object({
    options: z.object({ requestedPolicyVersion: z.number().int().optional() }).strict().optional(),
  })
  .strict();

const setIamPolicyBodySchema = z
  .object({ policy: policySchema.optional(), updateMask: z.string().optional() })
  .strict();

const testIamPermissionsBodySchema = z
  .object({ permissions: z.array(z.string()).optional() })
  .strict();

const emptyBodySchema = z.object({}).strict();

const searchOrganizationsBodySchema = z
  .object({
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
    filter: z.string().optional(),
  })
  .strict();

const booleanPolicySchema = z.object({ enforced: z.boolean().optional() }).strict();

const listPolicySchema = z
  .object({
    allowedValues: z.array(z.string()).optional(),
    deniedValues: z.array(z.string()).optional(),
    allValues: z.enum(["ALL_VALUES_UNSPECIFIED", "ALLOW", "DENY"]).optional(),
    inheritFromParent: z.boolean().optional(),
    suggestedValue: z.string().optional(),
  })
  .strict();

const orgPolicySchema = z
  .object({
    version: z.number().int().optional(),
    updateTime: z.string().optional(),
    constraint: z.string().optional(),
    etag: z.string().optional(),
    listPolicy: listPolicySchema.optional(),
    booleanPolicy: booleanPolicySchema.optional(),
    restoreDefault: z.object({}).strict().optional(),
  })
  .strict();

const clearOrgPolicyBodySchema = z
  .object({ constraint: z.string().optional(), etag: z.string().optional() })
  .strict();

const constraintBodySchema = z.object({ constraint: z.string().optional() }).strict();

const setOrgPolicyBodySchema = z.object({ policy: orgPolicySchema.optional() }).strict();

const pagingBodySchema = z
  .object({ pageSize: z.number().int().min(0).optional(), pageToken: z.string().optional() })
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

function makeTool<Schema extends z.ZodTypeAny>(
  client: CloudResourceManagerClient,
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  execute: (client: CloudResourceManagerClient, parsed: z.infer<Schema>) => Promise<unknown>
): McpTool {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, (parsed) => execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudResourceManagerClient): readonly McpTool[] {
  const queryOnly = <Q extends z.ZodTypeAny>(query: Q) =>
    z.object({ query: query.optional() }).strict();
  const withBody = <B extends z.ZodTypeAny, Q extends z.ZodTypeAny>(body: B, query: Q) =>
    z.object({ body: body.optional(), query: query.optional() }).strict();
  const withResource = <B extends z.ZodTypeAny, Q extends z.ZodTypeAny>(body: B, query: Q) =>
    z.object({ resource: resourceNameSchema, body: body.optional(), query: query.optional() }).strict();

  const q = (query: GoogleQuery | undefined): GoogleQuery => query ?? {};

  return [
    makeTool(
      client,
      {
        name: "liens_list",
        description: "List all Liens applied to the `parent` resource (GET /v1/liens).",
        method: "GET",
        path: "/v1/liens",
        operationId: "cloudresourcemanager.liens.list",
      },
      queryOnly(liensQuerySchema),
      (c, p) => c.liensList(q(p.query))
    ),
    makeTool(
      client,
      {
        name: "liens_create",
        description: "Create a Lien which applies to the resource denoted by `parent` (POST /v1/liens).",
        method: "POST",
        path: "/v1/liens",
        operationId: "cloudresourcemanager.liens.create",
      },
      withBody(lienSchema, commonQuerySchema),
      (c, p) => c.liensCreate(p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "organizations_search",
        description: "Search Organization resources visible to the user (POST /v1/organizations:search).",
        method: "POST",
        path: "/v1/organizations:search",
        operationId: "cloudresourcemanager.organizations.search",
      },
      withBody(searchOrganizationsBodySchema, commonQuerySchema),
      (c, p) => c.organizationsSearch(p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_list",
        description: "List Projects the caller can read, optionally filtered (GET /v1/projects).",
        method: "GET",
        path: "/v1/projects",
        operationId: "cloudresourcemanager.projects.list",
      },
      queryOnly(projectsQuerySchema),
      (c, p) => c.projectsList(q(p.query))
    ),
    makeTool(
      client,
      {
        name: "projects_create",
        description: "Request that a new Project be created (POST /v1/projects).",
        method: "POST",
        path: "/v1/projects",
        operationId: "cloudresourcemanager.projects.create",
      },
      withBody(projectSchema, commonQuerySchema),
      (c, p) => c.projectsCreate(p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_delete",
        description: "Mark the Project identified by `projectId` for deletion (DELETE /v1/projects/{projectId}).",
        method: "DELETE",
        path: "/v1/projects/{projectId}",
        operationId: "cloudresourcemanager.projects.delete",
      },
      z.object({ projectId: idSchema, query: commonQuerySchema.optional() }).strict(),
      (c, p) => c.projectsDelete(p.projectId, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_get",
        description: "Retrieve the Project identified by `projectId` (GET /v1/projects/{projectId}).",
        method: "GET",
        path: "/v1/projects/{projectId}",
        operationId: "cloudresourcemanager.projects.get",
      },
      z.object({ projectId: idSchema, query: commonQuerySchema.optional() }).strict(),
      (c, p) => c.projectsGet(p.projectId, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_update",
        description: "Update the attributes of a Project (PUT /v1/projects/{projectId}).",
        method: "PUT",
        path: "/v1/projects/{projectId}",
        operationId: "cloudresourcemanager.projects.update",
      },
      z
        .object({ projectId: idSchema, body: projectSchema.optional(), query: commonQuerySchema.optional() })
        .strict(),
      (c, p) => c.projectsUpdate(p.projectId, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_get_ancestry",
        description: "Get the ancestor list of a Project (POST /v1/projects/{projectId}:getAncestry).",
        method: "POST",
        path: "/v1/projects/{projectId}:getAncestry",
        operationId: "cloudresourcemanager.projects.getAncestry",
      },
      z
        .object({
          projectId: idSchema,
          body: z.object({ fields: z.string().optional() }).strict().optional(),
          query: commonQuerySchema.optional(),
        })
        .strict(),
      (c, p) => c.projectsGetAncestry(p.projectId, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_undelete",
        description: "Restore a Project in DELETE_REQUESTED state (POST /v1/projects/{projectId}:undelete).",
        method: "POST",
        path: "/v1/projects/{projectId}:undelete",
        operationId: "cloudresourcemanager.projects.undelete",
      },
      z
        .object({
          projectId: idSchema,
          body: z.object({ fields: z.string().optional() }).strict().optional(),
          query: commonQuerySchema.optional(),
        })
        .strict(),
      (c, p) => c.projectsUndelete(p.projectId, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_get_iam_policy",
        description:
          "Return the IAM policy of a Project (POST /v1/projects/{resource}:getIamPolicy).",
        method: "POST",
        path: "/v1/projects/{resource}:getIamPolicy",
        operationId: "cloudresourcemanager.projects.getIamPolicy",
      },
      withResource(getIamPolicyBodySchema, commonQuerySchema),
      (c, p) => c.projectsGetIamPolicy(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_set_iam_policy",
        description: "Set the IAM policy of a Project (POST /v1/projects/{resource}:setIamPolicy).",
        method: "POST",
        path: "/v1/projects/{resource}:setIamPolicy",
        operationId: "cloudresourcemanager.projects.setIamPolicy",
      },
      withResource(setIamPolicyBodySchema, commonQuerySchema),
      (c, p) => c.projectsSetIamPolicy(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_test_iam_permissions",
        description:
          "Test caller permissions on a Project (POST /v1/projects/{resource}:testIamPermissions).",
        method: "POST",
        path: "/v1/projects/{resource}:testIamPermissions",
        operationId: "cloudresourcemanager.projects.testIamPermissions",
      },
      withResource(testIamPermissionsBodySchema, commonQuerySchema),
      (c, p) => c.projectsTestIamPermissions(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "liens_delete",
        description: "Delete the Lien identified by `name` (DELETE /v1/{name}).",
        method: "DELETE",
        path: "/v1/{name}",
        operationId: "cloudresourcemanager.liens.delete",
      },
      z.object({ name: resourceNameSchema, query: commonQuerySchema.optional() }).strict(),
      (c, p) => c.liensDelete(p.name, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "organizations_get",
        description: "Fetch an Organization by resource name (GET /v1/{name}).",
        method: "GET",
        path: "/v1/{name}",
        operationId: "cloudresourcemanager.organizations.get",
      },
      z.object({ name: resourceNameSchema, query: commonQuerySchema.optional() }).strict(),
      (c, p) => c.organizationsGet(p.name, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_clear_org_policy",
        description: "Clear a `Policy` from a resource (POST /v1/{resource}:clearOrgPolicy).",
        method: "POST",
        path: "/v1/{resource}:clearOrgPolicy",
        operationId: "cloudresourcemanager.projects.clearOrgPolicy",
      },
      withResource(clearOrgPolicyBodySchema, commonQuerySchema),
      (c, p) => c.projectsClearOrgPolicy(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_get_effective_org_policy",
        description:
          "Get the effective merged `Policy` on a resource (POST /v1/{resource}:getEffectiveOrgPolicy).",
        method: "POST",
        path: "/v1/{resource}:getEffectiveOrgPolicy",
        operationId: "cloudresourcemanager.projects.getEffectiveOrgPolicy",
      },
      withResource(constraintBodySchema, commonQuerySchema),
      (c, p) => c.projectsGetEffectiveOrgPolicy(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "organizations_get_iam_policy",
        description:
          "Get the IAM policy of an Organization (POST /v1/{resource}:getIamPolicy).",
        method: "POST",
        path: "/v1/{resource}:getIamPolicy",
        operationId: "cloudresourcemanager.organizations.getIamPolicy",
      },
      withResource(getIamPolicyBodySchema, commonQuerySchema),
      (c, p) => c.organizationsGetIamPolicy(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_get_org_policy",
        description: "Get a `Policy` on a resource (POST /v1/{resource}:getOrgPolicy).",
        method: "POST",
        path: "/v1/{resource}:getOrgPolicy",
        operationId: "cloudresourcemanager.projects.getOrgPolicy",
      },
      withResource(constraintBodySchema, commonQuerySchema),
      (c, p) => c.projectsGetOrgPolicy(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_list_available_org_policy_constraints",
        description:
          "List the `Constraints` settable on a resource (POST /v1/{resource}:listAvailableOrgPolicyConstraints).",
        method: "POST",
        path: "/v1/{resource}:listAvailableOrgPolicyConstraints",
        operationId: "cloudresourcemanager.projects.listAvailableOrgPolicyConstraints",
      },
      withResource(pagingBodySchema, commonQuerySchema),
      (c, p) => c.projectsListAvailableOrgPolicyConstraints(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_list_org_policies",
        description: "List all `Policies` set for a resource (POST /v1/{resource}:listOrgPolicies).",
        method: "POST",
        path: "/v1/{resource}:listOrgPolicies",
        operationId: "cloudresourcemanager.projects.listOrgPolicies",
      },
      withResource(pagingBodySchema, commonQuerySchema),
      (c, p) => c.projectsListOrgPolicies(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "organizations_set_iam_policy",
        description: "Set the IAM policy of an Organization (POST /v1/{resource}:setIamPolicy).",
        method: "POST",
        path: "/v1/{resource}:setIamPolicy",
        operationId: "cloudresourcemanager.organizations.setIamPolicy",
      },
      withResource(setIamPolicyBodySchema, commonQuerySchema),
      (c, p) => c.organizationsSetIamPolicy(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "projects_set_org_policy",
        description: "Update the `Policy` on a resource (POST /v1/{resource}:setOrgPolicy).",
        method: "POST",
        path: "/v1/{resource}:setOrgPolicy",
        operationId: "cloudresourcemanager.projects.setOrgPolicy",
      },
      withResource(setOrgPolicyBodySchema, commonQuerySchema),
      (c, p) => c.projectsSetOrgPolicy(p.resource, p.body ?? {}, { query: p.query })
    ),
    makeTool(
      client,
      {
        name: "organizations_test_iam_permissions",
        description:
          "Return permissions the caller has on an Organization (POST /v1/{resource}:testIamPermissions).",
        method: "POST",
        path: "/v1/{resource}:testIamPermissions",
        operationId: "cloudresourcemanager.organizations.testIamPermissions",
      },
      withResource(testIamPermissionsBodySchema, commonQuerySchema),
      (c, p) => c.organizationsTestIamPermissions(p.resource, p.body ?? {}, { query: p.query })
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudResourceManagerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudResourceManagerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudResourceManagerClient());

export type { ClientOptions };
