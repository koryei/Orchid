import { z } from "zod";
import {
  ApiError,
  CloudResourceManagerClient,
  toCommonQuery,
  type CommonQuery,
  type JsonBody,
  type Organization,
  type Project,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudresourcemanager-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

/** A relative resource name such as `projects/123` or `organizations/1234`. */
const resourceName = (label: string, example: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(512)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, `${label} must be a plain resource name`)
    .refine((value) => !value.includes("..") && !value.includes("\\"), `${label} must not contain traversal`)
    .describe(`${label} (example: ${example})`);

const projectId = resourceName("projectId", "my-project-123");

/** Query parameters shared by every operation. */
const commonQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  prettyPrint: z.boolean().optional().describe("Return response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  uploadProtocol: z.string().optional().describe("Upload protocol (raw, multipart)."),
};

const jsonBody = z.record(z.string(), z.unknown());

const resourceIdSchema = z
  .object({ id: z.string().optional(), type: z.string().optional() })
  .strict()
  .describe("ResourceId identifying a project, folder or organization.");

const projectSchema = z
  .object({
    createTime: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
    lifecycleState: z
      .enum(["LIFECYCLE_STATE_UNSPECIFIED", "ACTIVE", "DELETE_REQUESTED", "DELETE_IN_PROGRESS"])
      .optional(),
    name: z.string().optional(),
    parent: resourceIdSchema.optional(),
    projectId: z.string().optional(),
    projectNumber: z.string().optional(),
  })
  .strict()
  .describe("Project resource payload.");

const organizationSchema = z
  .object({
    creationTime: z.string().optional(),
    displayName: z.string().optional(),
    lifecycleState: z.enum(["LIFECYCLE_STATE_UNSPECIFIED", "ACTIVE", "DELETE_REQUESTED"]).optional(),
    name: z.string().optional(),
    organizationId: z.string().optional(),
    owner: z
      .object({ directoryCustomerId: z.string().optional() })
      .strict()
      .optional()
      .describe("The owner of this Organization."),
  })
  .strict()
  .describe("Organization resource payload.");

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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

/** Raw query object with the `$.xgafv` parameter mapped from `xgafv`. */
function commonFrom(parsed: {
  xgafv?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  uploadProtocol?: string;
}): CommonQuery {
  const query: CommonQuery = {};
  if (parsed.xgafv !== undefined) query.dollarXgafv = parsed.xgafv;
  if (parsed.alt !== undefined) query.alt = parsed.alt;
  if (parsed.callback !== undefined) query.callback = parsed.callback;
  if (parsed.fields !== undefined) query.fields = parsed.fields;
  if (parsed.prettyPrint !== undefined) query.prettyPrint = parsed.prettyPrint;
  if (parsed.quotaUser !== undefined) query.quotaUser = parsed.quotaUser;
  if (parsed.uploadType !== undefined) query.uploadType = parsed.uploadType;
  if (parsed.uploadProtocol !== undefined) query.uploadProtocol = parsed.uploadProtocol;
  return query;
}

const orgListSchema = z
  .object({
    filter: z.string().optional().describe("Filter expression for the Organizations to return."),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum number of Organizations."),
    pageToken: z.string().optional().describe("Pagination token from ListOrganizations."),
    ...commonQueryShape,
  })
  .strict();

const projectListSchema = z
  .object({
    filter: z.string().optional().describe("Filter expression for the Projects to return."),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum number of Projects."),
    pageToken: z.string().optional().describe("Pagination token from ListProjects."),
    ...commonQueryShape,
  })
  .strict();

const createProjectSchema = z
  .object({
    useLegacyStack: z.boolean().optional().describe("A now unused experiment opt-out option."),
    body: projectSchema.describe("Project to create."),
    ...commonQueryShape,
  })
  .strict();

const projectIdSchema = z
  .object({ projectId, ...commonQueryShape })
  .strict();

const updateProjectSchema = z
  .object({ projectId, body: projectSchema, ...commonQueryShape })
  .strict();

const ancestrySchema = z
  .object({ projectId, body: jsonBody.optional(), ...commonQueryShape })
  .strict();

const undeleteSchema = z
  .object({ projectId, body: jsonBody.optional(), ...commonQueryShape })
  .strict();

const projectPolicySchema = z
  .object({
    resource: resourceName("resource", "projects/415104041262"),
    body: jsonBody.optional(),
    ...commonQueryShape,
  })
  .strict();

const projectPolicyBodySchema = z
  .object({
    resource: resourceName("resource", "projects/415104041262"),
    body: jsonBody,
    ...commonQueryShape,
  })
  .strict();

const getOrganizationSchema = z
  .object({
    name: resourceName("name", "organizations/1234"),
    organizationId: z.string().optional().describe("Deprecated id of the Organization."),
    ...commonQueryShape,
  })
  .strict();

const updateOrganizationSchema = z
  .object({
    name: resourceName("name", "organizations/1234"),
    body: organizationSchema,
    ...commonQueryShape,
  })
  .strict();

const organizationPolicySchema = z
  .object({
    resource: resourceName("resource", "organizations/123"),
    body: jsonBody.optional(),
    ...commonQueryShape,
  })
  .strict();

const organizationPolicyBodySchema = z
  .object({
    resource: resourceName("resource", "organizations/123"),
    body: jsonBody,
    ...commonQueryShape,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudResourceManagerClient): readonly McpTool[] {
  return [
    {
      name: "organizations_list",
      description: "List Organization resources visible to the caller (GET /v1beta1/organizations).",
      method: "GET",
      path: "/v1beta1/organizations",
      operationId: "cloudresourcemanager.organizations.list",
      inputSchema: orgListSchema,
      handler: (input) =>
        run(orgListSchema, input, async (parsed) =>
          client.listOrganizations({
            ...commonFrom(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "projects_list",
      description: "List Projects the caller can read (GET /v1beta1/projects).",
      method: "GET",
      path: "/v1beta1/projects",
      operationId: "cloudresourcemanager.projects.list",
      inputSchema: projectListSchema,
      handler: (input) =>
        run(projectListSchema, input, async (parsed) =>
          client.listProjects({
            ...commonFrom(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "projects_create",
      description: "Create a Project resource (POST /v1beta1/projects).",
      method: "POST",
      path: "/v1beta1/projects",
      operationId: "cloudresourcemanager.projects.create",
      inputSchema: createProjectSchema,
      handler: (input) =>
        run(createProjectSchema, input, async (parsed) =>
          client.createProject(parsed.body as Project, {
            ...commonFrom(parsed),
            useLegacyStack: parsed.useLegacyStack,
          })
        ),
    },
    {
      name: "projects_delete",
      description: "Mark a Project for deletion (DELETE /v1beta1/projects/{projectId}).",
      method: "DELETE",
      path: "/v1beta1/projects/{projectId}",
      operationId: "cloudresourcemanager.projects.delete",
      inputSchema: projectIdSchema,
      handler: (input) =>
        run(projectIdSchema, input, async (parsed) =>
          client.deleteProject(parsed.projectId, commonFrom(parsed))
        ),
    },
    {
      name: "projects_get",
      description: "Retrieve a Project by id (GET /v1beta1/projects/{projectId}).",
      method: "GET",
      path: "/v1beta1/projects/{projectId}",
      operationId: "cloudresourcemanager.projects.get",
      inputSchema: projectIdSchema,
      handler: (input) =>
        run(projectIdSchema, input, async (parsed) =>
          client.getProject(parsed.projectId, commonFrom(parsed))
        ),
    },
    {
      name: "projects_update",
      description: "Update the attributes of a Project (PUT /v1beta1/projects/{projectId}).",
      method: "PUT",
      path: "/v1beta1/projects/{projectId}",
      operationId: "cloudresourcemanager.projects.update",
      inputSchema: updateProjectSchema,
      handler: (input) =>
        run(updateProjectSchema, input, async (parsed) =>
          client.updateProject(parsed.projectId, parsed.body as Project, commonFrom(parsed))
        ),
    },
    {
      name: "projects_get_ancestry",
      description:
        "Get the resource hierarchy ancestors of a Project (POST /v1beta1/projects/{projectId}:getAncestry).",
      method: "POST",
      path: "/v1beta1/projects/{projectId}:getAncestry",
      operationId: "cloudresourcemanager.projects.getAncestry",
      inputSchema: ancestrySchema,
      handler: (input) =>
        run(ancestrySchema, input, async (parsed) =>
          client.getProjectAncestry(parsed.projectId, (parsed.body ?? {}) as JsonBody, commonFrom(parsed))
        ),
    },
    {
      name: "projects_undelete",
      description: "Restore a Project marked for deletion (POST /v1beta1/projects/{projectId}:undelete).",
      method: "POST",
      path: "/v1beta1/projects/{projectId}:undelete",
      operationId: "cloudresourcemanager.projects.undelete",
      inputSchema: undeleteSchema,
      handler: (input) =>
        run(undeleteSchema, input, async (parsed) =>
          client.undeleteProject(parsed.projectId, (parsed.body ?? {}) as JsonBody, commonFrom(parsed))
        ),
    },
    {
      name: "projects_get_iam_policy",
      description: "Read the IAM policy of a Project (POST /v1beta1/projects/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v1beta1/projects/{resource}:getIamPolicy",
      operationId: "cloudresourcemanager.projects.getIamPolicy",
      inputSchema: projectPolicySchema,
      handler: (input) =>
        run(projectPolicySchema, input, async (parsed) =>
          client.getProjectIamPolicy(
            parsed.resource,
            (parsed.body ?? {}) as JsonBody,
            commonFrom(parsed)
          )
        ),
    },
    {
      name: "projects_set_iam_policy",
      description: "Replace the IAM policy of a Project (POST /v1beta1/projects/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1beta1/projects/{resource}:setIamPolicy",
      operationId: "cloudresourcemanager.projects.setIamPolicy",
      inputSchema: projectPolicyBodySchema,
      handler: (input) =>
        run(projectPolicyBodySchema, input, async (parsed) =>
          client.setProjectIamPolicy(parsed.resource, parsed.body as JsonBody, commonFrom(parsed))
        ),
    },
    {
      name: "projects_test_iam_permissions",
      description:
        "Probe caller permissions on a Project (POST /v1beta1/projects/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1beta1/projects/{resource}:testIamPermissions",
      operationId: "cloudresourcemanager.projects.testIamPermissions",
      inputSchema: projectPolicyBodySchema,
      handler: (input) =>
        run(projectPolicyBodySchema, input, async (parsed) =>
          client.testProjectIamPermissions(parsed.resource, parsed.body as JsonBody, commonFrom(parsed))
        ),
    },
    {
      name: "organizations_get",
      description: "Fetch an Organization by resource name (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "cloudresourcemanager.organizations.get",
      inputSchema: getOrganizationSchema,
      handler: (input) =>
        run(getOrganizationSchema, input, async (parsed) =>
          client.getOrganization(parsed.name, {
            ...commonFrom(parsed),
            organizationId: parsed.organizationId,
          })
        ),
    },
    {
      name: "organizations_update",
      description: "Update an Organization resource (PUT /v1beta1/{name}).",
      method: "PUT",
      path: "/v1beta1/{name}",
      operationId: "cloudresourcemanager.organizations.update",
      inputSchema: updateOrganizationSchema,
      handler: (input) =>
        run(updateOrganizationSchema, input, async (parsed) =>
          client.updateOrganization(parsed.name, parsed.body as Organization, commonFrom(parsed))
        ),
    },
    {
      name: "organizations_get_iam_policy",
      description: "Read the IAM policy of an Organization (POST /v1beta1/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "cloudresourcemanager.organizations.getIamPolicy",
      inputSchema: organizationPolicySchema,
      handler: (input) =>
        run(organizationPolicySchema, input, async (parsed) =>
          client.getOrganizationIamPolicy(
            parsed.resource,
            (parsed.body ?? {}) as JsonBody,
            commonFrom(parsed)
          )
        ),
    },
    {
      name: "organizations_set_iam_policy",
      description: "Replace the IAM policy of an Organization (POST /v1beta1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "cloudresourcemanager.organizations.setIamPolicy",
      inputSchema: organizationPolicyBodySchema,
      handler: (input) =>
        run(organizationPolicyBodySchema, input, async (parsed) =>
          client.setOrganizationIamPolicy(parsed.resource, parsed.body as JsonBody, commonFrom(parsed))
        ),
    },
    {
      name: "organizations_test_iam_permissions",
      description:
        "Probe caller permissions on an Organization (POST /v1beta1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "cloudresourcemanager.organizations.testIamPermissions",
      inputSchema: organizationPolicyBodySchema,
      handler: (input) =>
        run(organizationPolicyBodySchema, input, async (parsed) =>
          client.testOrganizationIamPermissions(
            parsed.resource,
            parsed.body as JsonBody,
            commonFrom(parsed)
          )
        ),
    },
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

/** Re-exported helper for callers building raw query objects. */
export { toCommonQuery };
