import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GlobalParams,
  type Repo,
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

/** Semantic MCP server exposing every operation of the Cloud Source Repositories API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-sourcerepo-v1-openapi";
const SERVER_VERSION = "v1";

const globalsSchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional(),
    access_token: z.string().min(1).optional(),
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().min(1).optional(),
    fields: z.string().min(1).optional(),
    key: z.string().min(1).optional(),
    oauth_token: z.string().min(1).optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().max(40).optional(),
    upload_protocol: z.string().min(1).optional(),
    uploadType: z.string().min(1).optional(),
  })
  .strict();

const callOptionsSchema = z.object({ globals: globalsSchema.optional() }).strict();

const repoNameSchema = z
  .string()
  .min(1)
  .describe("Repo resource name, e.g. projects/my-project/repos/my-repo");

const projectNameSchema = z.string().min(1).describe("Project resource name, e.g. projects/my-project");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("Target resource name, e.g. projects/my-project/repos/my-repo");

const mirrorConfigSchema = z
  .object({
    deployKeyId: z.string().optional(),
    url: z.string().optional(),
    webhookId: z.string().optional(),
  })
  .strict();

const pubsubConfigSchema = z
  .object({
    messageFormat: z.enum(["MESSAGE_FORMAT_UNSPECIFIED", "PROTOBUF", "JSON"]).optional(),
    serviceAccountEmail: z.string().optional(),
    topic: z.string().optional(),
  })
  .strict();

const pubsubMapSchema = z.record(z.string(), pubsubConfigSchema);

const repoBodySchema = z
  .object({
    mirrorConfig: mirrorConfigSchema.optional(),
    name: z.string().optional(),
    pubsubConfigs: pubsubMapSchema.optional(),
    size: z.string().optional(),
    url: z.string().optional(),
  })
  .strict();

const projectConfigBodySchema = z
  .object({
    enablePrivateKeyCheck: z.boolean().optional(),
    name: z.string().optional(),
    pubsubConfigs: pubsubMapSchema.optional(),
  })
  .strict();

const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const bindingSchema = z
  .object({
    condition: exprSchema.optional(),
    members: z.array(z.string()).optional(),
    role: z.string().optional(),
  })
  .strict();

const auditLogConfigSchema = z
  .object({
    exemptedMembers: z.array(z.string()).optional(),
    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
  })
  .strict();

const auditConfigSchema = z
  .object({
    auditLogConfigs: z.array(auditLogConfigSchema).optional(),
    service: z.string().optional(),
  })
  .strict();

const policySchema = z
  .object({
    auditConfigs: z.array(auditConfigSchema).optional(),
    bindings: z.array(bindingSchema).optional(),
    etag: z.string().optional(),
    version: z.number().int().optional(),
  })
  .strict();

const deleteRepoSchema = z.object({ name: repoNameSchema, options: callOptionsSchema.optional() }).strict();

const getRepoSchema = z.object({ name: repoNameSchema, options: callOptionsSchema.optional() }).strict();

const patchRepoSchema = z
  .object({
    name: repoNameSchema,
    repo: repoBodySchema.optional(),
    updateMask: z.string().optional(),
    options: callOptionsSchema.optional(),
  })
  .strict();

const getConfigSchema = z.object({ name: projectNameSchema, options: callOptionsSchema.optional() }).strict();

const updateConfigSchema = z
  .object({
    name: projectNameSchema,
    projectConfig: projectConfigBodySchema.optional(),
    updateMask: z.string().optional(),
    options: callOptionsSchema.optional(),
  })
  .strict();

const listReposSchema = z
  .object({
    name: projectNameSchema,
    pageSize: z.number().int().min(1).max(500).optional().describe("Between 1 and 500; defaults to 100"),
    pageToken: z.string().optional().describe("Opaque token from a prior ListReposResponse"),
    options: callOptionsSchema.optional(),
  })
  .strict();

const syncRepoSchema = z.object({ name: repoNameSchema, options: callOptionsSchema.optional() }).strict();

const createRepoSchema = z
  .object({ parent: projectNameSchema, repo: repoBodySchema.optional(), options: callOptionsSchema.optional() })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: resourceNameSchema,
    requestedPolicyVersion: z.number().int().min(0).optional(),
    options: callOptionsSchema.optional(),
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: resourceNameSchema,
    policy: policySchema.optional(),
    updateMask: z.string().optional(),
    options: callOptionsSchema.optional(),
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: resourceNameSchema,
    permissions: z.array(z.string()).optional(),
    options: callOptionsSchema.optional(),
  })
  .strict();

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

function forwarded(options: { globals?: GlobalParams } | undefined): GlobalParams | undefined {
  return options?.globals;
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

function repoBody(repo: Repo | undefined): Repo {
  return repo ?? {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "sourcerepo_projects_repos_delete",
      description: "Deletes a Cloud Source Repositories repo (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "sourcerepo.projects.repos.delete",
      inputSchema: deleteRepoSchema,
      handler: (input) =>
        run(deleteRepoSchema, input, async (parsed) =>
          client.deleteRepo(parsed.name, { globals: forwarded(parsed.options) })
        ),
    },
    {
      name: "sourcerepo_projects_repos_get",
      description: "Returns information about a repo (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "sourcerepo.projects.repos.get",
      inputSchema: getRepoSchema,
      handler: (input) =>
        run(getRepoSchema, input, async (parsed) => client.getRepo(parsed.name, { globals: forwarded(parsed.options) })),
    },
    {
      name: "sourcerepo_projects_repos_patch",
      description: "Updates information about a repo (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "sourcerepo.projects.repos.patch",
      inputSchema: patchRepoSchema,
      handler: (input) =>
        run(patchRepoSchema, input, async (parsed) =>
          client.patchRepo(
            parsed.name,
            { repo: repoBody(parsed.repo), updateMask: parsed.updateMask },
            { globals: forwarded(parsed.options) }
          )
        ),
    },
    {
      name: "sourcerepo_projects_get_config",
      description: "Returns the Cloud Source Repositories configuration of the project (GET /v1/{name}/config).",
      method: "GET",
      path: "/v1/{name}/config",
      operationId: "sourcerepo.projects.getConfig",
      inputSchema: getConfigSchema,
      handler: (input) =>
        run(getConfigSchema, input, async (parsed) =>
          client.getProjectConfig(parsed.name, { globals: forwarded(parsed.options) })
        ),
    },
    {
      name: "sourcerepo_projects_update_config",
      description: "Updates the Cloud Source Repositories configuration of the project (PATCH /v1/{name}/config).",
      method: "PATCH",
      path: "/v1/{name}/config",
      operationId: "sourcerepo.projects.updateConfig",
      inputSchema: updateConfigSchema,
      handler: (input) =>
        run(updateConfigSchema, input, async (parsed) =>
          client.updateProjectConfig(
            parsed.name,
            { projectConfig: parsed.projectConfig, updateMask: parsed.updateMask },
            { globals: forwarded(parsed.options) }
          )
        ),
    },
    {
      name: "sourcerepo_projects_repos_list",
      description: "Returns all repos belonging to a project (GET /v1/{name}/repos).",
      method: "GET",
      path: "/v1/{name}/repos",
      operationId: "sourcerepo.projects.repos.list",
      inputSchema: listReposSchema,
      handler: (input) =>
        run(listReposSchema, input, async (parsed) =>
          client.listRepos(
            parsed.name,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { globals: forwarded(parsed.options) }
          )
        ),
    },
    {
      name: "sourcerepo_projects_repos_sync",
      description: "Synchronizes a connected repo, returning a long-running operation (POST /v1/{name}:sync).",
      method: "POST",
      path: "/v1/{name}:sync",
      operationId: "sourcerepo.projects.repos.sync",
      inputSchema: syncRepoSchema,
      handler: (input) =>
        run(syncRepoSchema, input, async (parsed) =>
          client.syncRepo(parsed.name, {}, { globals: forwarded(parsed.options) })
        ),
    },
    {
      name: "sourcerepo_projects_repos_create",
      description: "Creates a repo in the given project (POST /v1/{parent}/repos).",
      method: "POST",
      path: "/v1/{parent}/repos",
      operationId: "sourcerepo.projects.repos.create",
      inputSchema: createRepoSchema,
      handler: (input) =>
        run(createRepoSchema, input, async (parsed) =>
          client.createRepo(parsed.parent, repoBody(parsed.repo), { globals: forwarded(parsed.options) })
        ),
    },
    {
      name: "sourcerepo_projects_repos_get_iam_policy",
      description: "Gets the IAM policy for a resource (GET /v1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "sourcerepo.projects.repos.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed) =>
          client.getIamPolicy(
            parsed.resource,
            { requestedPolicyVersion: parsed.requestedPolicyVersion },
            { globals: forwarded(parsed.options) }
          )
        ),
    },
    {
      name: "sourcerepo_projects_repos_set_iam_policy",
      description: "Sets the IAM policy on the specified resource (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "sourcerepo.projects.repos.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed) =>
          client.setIamPolicy(
            parsed.resource,
            { policy: parsed.policy, updateMask: parsed.updateMask },
            { globals: forwarded(parsed.options) }
          )
        ),
    },
    {
      name: "sourcerepo_projects_repos_test_iam_permissions",
      description: "Returns permissions that a caller has on a resource (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "sourcerepo.projects.repos.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) =>
          client.testIamPermissions(
            parsed.resource,
            { permissions: parsed.permissions },
            { globals: forwarded(parsed.options) }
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

export type { ClientOptions };
