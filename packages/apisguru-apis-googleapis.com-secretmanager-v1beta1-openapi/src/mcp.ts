import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Secret Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-secretmanager-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Quota purposes string."),
  uploadProtocol: z.string().optional().describe("Upload protocol."),
  uploadType: z.string().optional().describe("Legacy upload protocol."),
};

const paginationShape = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of results in a single page."),
  pageToken: z.string().optional().describe("Pagination token from a previous response."),
};

const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body.");
const nameParam = z.string().min(1).describe("Required. Resource name.");
const parentParam = z.string().min(1).describe("Required. Parent resource name.");
const resourceParam = z.string().min(1).describe("REQUIRED: The resource for which the policy applies.");

const deleteSecretSchema = z.object({ name: nameParam, ...commonShape }).strict();
const getSecretVersionSchema = z.object({ name: nameParam, ...commonShape }).strict();
const patchSecretSchema = z
  .object({
    name: nameParam,
    updateMask: z.string().optional().describe("Required. Specifies the fields to be updated."),
    body: jsonBody,
    ...commonShape,
  })
  .strict();
const listLocationsSchema = z
  .object({ name: nameParam, filter: z.string().optional(), ...paginationShape, ...commonShape })
  .strict();
const accessSecretVersionSchema = z.object({ name: nameParam, ...commonShape }).strict();
const destroyVersionSchema = z.object({ name: nameParam, body: jsonBody.optional(), ...commonShape }).strict();
const disableVersionSchema = z.object({ name: nameParam, body: jsonBody.optional(), ...commonShape }).strict();
const enableVersionSchema = z.object({ name: nameParam, body: jsonBody.optional(), ...commonShape }).strict();
const listSecretsSchema = z.object({ parent: parentParam, ...paginationShape, ...commonShape }).strict();
const createSecretSchema = z
  .object({
    parent: parentParam,
    secretId: z.string().optional().describe("Required. Unique secret identifier within the project."),
    body: jsonBody,
    ...commonShape,
  })
  .strict();
const listVersionsSchema = z.object({ parent: parentParam, ...paginationShape, ...commonShape }).strict();
const addVersionSchema = z.object({ parent: parentParam, body: jsonBody, ...commonShape }).strict();
const getIamPolicySchema = z
  .object({
    resource: resourceParam,
    requestedPolicyVersion: z.number().int().optional().describe("Optional. Maximum policy version used to format the policy."),
    ...commonShape,
  })
  .strict();
const setIamPolicySchema = z.object({ resource: resourceParam, body: jsonBody, ...commonShape }).strict();
const testIamPermissionsSchema = z.object({ resource: resourceParam, body: jsonBody, ...commonShape }).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "secretmanager_projects_secrets_delete",
      description: "Deletes a Secret: DELETE /v1beta1/{name}.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "secretmanager.projects.secrets.delete",
      inputSchema: deleteSecretSchema,
      handler: (input) => run(deleteSecretSchema, input, async (parsed) => client.deleteSecret(parsed.name, parsed)),
    },
    {
      name: "secretmanager_projects_secrets_versions_get",
      description: "Gets metadata for a SecretVersion: GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "secretmanager.projects.secrets.versions.get",
      inputSchema: getSecretVersionSchema,
      handler: (input) => run(getSecretVersionSchema, input, async (parsed) => client.getSecretVersion(parsed.name, parsed)),
    },
    {
      name: "secretmanager_projects_secrets_patch",
      description: "Updates metadata of an existing Secret: PATCH /v1beta1/{name}.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "secretmanager.projects.secrets.patch",
      inputSchema: patchSecretSchema,
      handler: (input) =>
        run(patchSecretSchema, input, async (parsed) =>
          client.patchSecret(parsed.name, parsed.body, parsed.updateMask, parsed)
        ),
    },
    {
      name: "secretmanager_projects_locations_list",
      description: "Lists information about the supported locations: GET /v1beta1/{name}/locations.",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "secretmanager.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) => run(listLocationsSchema, input, async (parsed) => client.listLocations(parsed.name, parsed)),
    },
    {
      name: "secretmanager_projects_secrets_versions_access",
      description: "Accesses a SecretVersion and returns the secret data: GET /v1beta1/{name}:access.",
      method: "GET",
      path: "/v1beta1/{name}:access",
      operationId: "secretmanager.projects.secrets.versions.access",
      inputSchema: accessSecretVersionSchema,
      handler: (input) =>
        run(accessSecretVersionSchema, input, async (parsed) => client.accessSecretVersion(parsed.name, parsed)),
    },
    {
      name: "secretmanager_projects_secrets_versions_destroy",
      description: "Destroys a SecretVersion: POST /v1beta1/{name}:destroy.",
      method: "POST",
      path: "/v1beta1/{name}:destroy",
      operationId: "secretmanager.projects.secrets.versions.destroy",
      inputSchema: destroyVersionSchema,
      handler: (input) =>
        run(destroyVersionSchema, input, async (parsed) =>
          client.destroySecretVersion(parsed.name, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "secretmanager_projects_secrets_versions_disable",
      description: "Disables a SecretVersion: POST /v1beta1/{name}:disable.",
      method: "POST",
      path: "/v1beta1/{name}:disable",
      operationId: "secretmanager.projects.secrets.versions.disable",
      inputSchema: disableVersionSchema,
      handler: (input) =>
        run(disableVersionSchema, input, async (parsed) =>
          client.disableSecretVersion(parsed.name, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "secretmanager_projects_secrets_versions_enable",
      description: "Enables a SecretVersion: POST /v1beta1/{name}:enable.",
      method: "POST",
      path: "/v1beta1/{name}:enable",
      operationId: "secretmanager.projects.secrets.versions.enable",
      inputSchema: enableVersionSchema,
      handler: (input) =>
        run(enableVersionSchema, input, async (parsed) =>
          client.enableSecretVersion(parsed.name, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "secretmanager_projects_secrets_list",
      description: "Lists Secrets: GET /v1beta1/{parent}/secrets.",
      method: "GET",
      path: "/v1beta1/{parent}/secrets",
      operationId: "secretmanager.projects.secrets.list",
      inputSchema: listSecretsSchema,
      handler: (input) => run(listSecretsSchema, input, async (parsed) => client.listSecrets(parsed.parent, parsed)),
    },
    {
      name: "secretmanager_projects_secrets_create",
      description: "Creates a new Secret containing no SecretVersions: POST /v1beta1/{parent}/secrets.",
      method: "POST",
      path: "/v1beta1/{parent}/secrets",
      operationId: "secretmanager.projects.secrets.create",
      inputSchema: createSecretSchema,
      handler: (input) =>
        run(createSecretSchema, input, async (parsed) =>
          client.createSecret(parsed.parent, parsed.body, parsed.secretId, parsed)
        ),
    },
    {
      name: "secretmanager_projects_secrets_versions_list",
      description: "Lists SecretVersions without returning secret data: GET /v1beta1/{parent}/versions.",
      method: "GET",
      path: "/v1beta1/{parent}/versions",
      operationId: "secretmanager.projects.secrets.versions.list",
      inputSchema: listVersionsSchema,
      handler: (input) => run(listVersionsSchema, input, async (parsed) => client.listSecretVersions(parsed.parent, parsed)),
    },
    {
      name: "secretmanager_projects_secrets_addVersion",
      description: "Creates a new SecretVersion containing secret data: POST /v1beta1/{parent}:addVersion.",
      method: "POST",
      path: "/v1beta1/{parent}:addVersion",
      operationId: "secretmanager.projects.secrets.addVersion",
      inputSchema: addVersionSchema,
      handler: (input) =>
        run(addVersionSchema, input, async (parsed) => client.addSecretVersion(parsed.parent, parsed.body, parsed)),
    },
    {
      name: "secretmanager_projects_secrets_getIamPolicy",
      description: "Gets the access control policy for a secret: GET /v1beta1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "secretmanager.projects.secrets.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed) =>
          client.getIamPolicy(parsed.resource, parsed.requestedPolicyVersion, parsed)
        ),
    },
    {
      name: "secretmanager_projects_secrets_setIamPolicy",
      description: "Sets the access control policy on a secret: POST /v1beta1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "secretmanager.projects.secrets.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed) => client.setIamPolicy(parsed.resource, parsed.body, parsed)),
    },
    {
      name: "secretmanager_projects_secrets_testIamPermissions",
      description: "Returns permissions that a caller has for a secret: POST /v1beta1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "secretmanager.projects.secrets.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) =>
          client.testIamPermissions(parsed.resource, parsed.body, parsed)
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
