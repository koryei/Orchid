import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddSecretVersionRequest,
  type ClientOptions,
  type CommonParams,
  type DestroySecretVersionRequest,
  type DisableSecretVersionRequest,
  type EnableSecretVersionRequest,
  type Secret,
  type SetIamPolicyRequest,
  type TestIamPermissionsRequest,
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

/** Semantic MCP server exposing every operation of the Secret Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-secretmanager-v1-openapi";
const SERVER_VERSION = "v1";

const commonShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for partial response fields"),
  key: z.string().min(1).optional().describe("API key"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return an indented response"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const payloadSchema = z
  .object({
    data: z.string().optional().describe("Base64-encoded secret data (max 64KiB)"),
    dataCrc32c: z.string().optional().describe("Optional CRC32C checksum of the data as Int64"),
  })
  .strict();

const encryptionSchema = z.object({ kmsKeyName: z.string().optional() }).strict();

const secretSchema = z
  .object({
    annotations: z.record(z.string()).optional().describe("Custom metadata about the secret"),
    etag: z.string().optional().describe("Etag of the currently stored Secret"),
    expireTime: z.string().optional().describe("UTC timestamp when the Secret expires"),
    labels: z.record(z.string()).optional().describe("Labels assigned to this Secret"),
    replication: z
      .object({
        automatic: z.object({ customerManagedEncryption: encryptionSchema.optional() }).strict().optional(),
        userManaged: z
          .object({
            replicas: z
              .array(
                z
                  .object({
                    customerManagedEncryption: encryptionSchema.optional(),
                    location: z.string().optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("Immutable replication policy of the secret data"),
    rotation: z
      .object({
        nextRotationTime: z.string().optional(),
        rotationPeriod: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Rotation policy attached to the Secret"),
    topics: z.array(z.object({ name: z.string().optional() }).strict()).max(10).optional(),
    ttl: z.string().optional().describe("Input only TTL for the Secret"),
    versionAliases: z.record(z.string()).optional(),
  })
  .strict();

const policySchema = z
  .object({
    auditConfigs: z
      .array(
        z
          .object({
            auditLogConfigs: z
              .array(
                z
                  .object({
                    exemptedMembers: z.array(z.string()).optional(),
                    logType: z
                      .enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"])
                      .optional(),
                  })
                  .strict()
              )
              .optional(),
            service: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    bindings: z
      .array(
        z
          .object({
            condition: z
              .object({
                description: z.string().optional(),
                expression: z.string().optional(),
                location: z.string().optional(),
                title: z.string().optional(),
              })
              .strict()
              .optional(),
            members: z.array(z.string()).optional(),
            role: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    etag: z.string().optional(),
    version: z.number().int().min(0).max(3).optional(),
  })
  .strict();

/** Copy the shared Google API query parameters out of a tool input. */
function commonParams(input: CommonParams): CommonParams {
  const out: CommonParams = {};
  if (input["$.xgafv"] !== undefined) out["$.xgafv"] = input["$.xgafv"];
  if (input.access_token !== undefined) out.access_token = input.access_token;
  if (input.alt !== undefined) out.alt = input.alt;
  if (input.callback !== undefined) out.callback = input.callback;
  if (input.fields !== undefined) out.fields = input.fields;
  if (input.key !== undefined) out.key = input.key;
  if (input.oauth_token !== undefined) out.oauth_token = input.oauth_token;
  if (input.prettyPrint !== undefined) out.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) out.quotaUser = input.quotaUser;
  if (input.upload_protocol !== undefined) out.upload_protocol = input.upload_protocol;
  if (input.uploadType !== undefined) out.uploadType = input.uploadType;
  return out;
}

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

function defineTool<Schema extends z.ZodTypeAny>(tool: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema,
    handler: (input) => run(tool.inputSchema, input, tool.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const deleteSchema = z
    .object({
      name: z.string().min(1).describe("Resource name of the Secret: projects/*/secrets/*"),
      etag: z.string().optional().describe("Etag of the Secret"),
      ...commonShape,
    })
    .strict();

  const getVersionSchema = z
    .object({
      name: z
        .string()
        .min(1)
        .describe("Resource name of the SecretVersion: projects/*/secrets/*/versions/*"),
      ...commonShape,
    })
    .strict();

  const patchSchema = z
    .object({
      name: z.string().min(1).describe("Resource name of the Secret: projects/*/secrets/*"),
      updateMask: z.string().optional().describe("Comma-separated fields to update"),
      secret: secretSchema.optional().describe("Secret metadata to apply"),
      ...commonShape,
    })
    .strict();

  const locationsSchema = z
    .object({
      name: z.string().min(1).describe("Resource that owns the locations collection"),
      filter: z.string().optional().describe("Filter such as displayName=tokyo"),
      pageSize: z.number().int().min(0).optional(),
      pageToken: z.string().optional(),
      ...commonShape,
    })
    .strict();

  const accessSchema = z
    .object({
      name: z.string().min(1).describe("Resource name of the SecretVersion to access"),
      ...commonShape,
    })
    .strict();

  const versionStateSchema = z
    .object({
      name: z.string().min(1).describe("Resource name of the SecretVersion"),
      etag: z.string().optional().describe("Etag of the SecretVersion"),
      ...commonShape,
    })
    .strict();

  const listSecretsSchema = z
    .object({
      parent: z
        .string()
        .min(1)
        .describe("Project resource name: projects/* or projects/*/locations/*"),
      filter: z.string().optional(),
      pageSize: z.number().int().min(0).max(25_000).optional(),
      pageToken: z.string().optional(),
      ...commonShape,
    })
    .strict();

  const createSchema = z
    .object({
      parent: z
        .string()
        .min(1)
        .describe("Project resource name: projects/* or projects/*/locations/*"),
      secretId: z.string().min(1).max(255).optional().describe("Unique secret id within the project"),
      secret: secretSchema.optional().describe("Secret to create"),
      ...commonShape,
    })
    .strict();

  const listVersionsSchema = z
    .object({
      parent: z.string().min(1).describe("Secret resource name: projects/*/secrets/*"),
      filter: z.string().optional(),
      pageSize: z.number().int().min(0).max(25_000).optional(),
      pageToken: z.string().optional(),
      ...commonShape,
    })
    .strict();

  const addVersionSchema = z
    .object({
      parent: z.string().min(1).describe("Secret resource name: projects/*/secrets/*"),
      payload: payloadSchema.optional().describe("Secret payload of the new version"),
      ...commonShape,
    })
    .strict();

  const getIamSchema = z
    .object({
      resource: z.string().min(1).describe("Resource whose policy is requested"),
      "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
      ...commonShape,
    })
    .strict();

  const setIamSchema = z
    .object({
      resource: z.string().min(1).describe("Resource whose policy is being specified"),
      policy: policySchema.optional(),
      updateMask: z.string().optional(),
      ...commonShape,
    })
    .strict();

  const testIamSchema = z
    .object({
      resource: z.string().min(1).describe("Resource whose permissions are being checked"),
      permissions: z.array(z.string().min(1)).optional(),
      ...commonShape,
    })
    .strict();

  return [
    defineTool({
      name: "secretmanager_projects_secrets_delete",
      description: "Deletes a Secret via DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "secretmanager.projects.secrets.delete",
      inputSchema: deleteSchema,
      execute: async (input) =>
        client.deleteSecret(input.name, { ...commonParams(input), etag: input.etag }),
    }),
    defineTool({
      name: "secretmanager_projects_secrets_versions_get",
      description: "Gets metadata for a SecretVersion via GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "secretmanager.projects.secrets.versions.get",
      inputSchema: getVersionSchema,
      execute: async (input) => client.getSecretVersion(input.name, commonParams(input)),
    }),
    defineTool({
      name: "secretmanager_projects_secrets_patch",
      description: "Updates metadata of an existing Secret via PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "secretmanager.projects.secrets.patch",
      inputSchema: patchSchema,
      execute: async (input) => {
        const body: Secret = input.secret ?? {};
        return client.patchSecret(input.name, body, {
          ...commonParams(input),
          updateMask: input.updateMask,
        });
      },
    }),
    defineTool({
      name: "secretmanager_projects_locations_list",
      description: "Lists supported locations via GET /v1/{name}/locations.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "secretmanager.projects.locations.list",
      inputSchema: locationsSchema,
      execute: async (input) =>
        client.listLocations(input.name, {
          ...commonParams(input),
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "secretmanager_projects_secrets_versions_access",
      description: "Accesses a SecretVersion payload via GET /v1/{name}:access.",
      method: "GET",
      path: "/v1/{name}:access",
      operationId: "secretmanager.projects.secrets.versions.access",
      inputSchema: accessSchema,
      execute: async (input) => client.accessSecretVersion(input.name, commonParams(input)),
    }),
    defineTool({
      name: "secretmanager_projects_secrets_versions_destroy",
      description: "Destroys a SecretVersion via POST /v1/{name}:destroy.",
      method: "POST",
      path: "/v1/{name}:destroy",
      operationId: "secretmanager.projects.secrets.versions.destroy",
      inputSchema: versionStateSchema,
      execute: async (input) => {
        const body: DestroySecretVersionRequest = { etag: input.etag };
        return client.destroySecretVersion(input.name, body, commonParams(input));
      },
    }),
    defineTool({
      name: "secretmanager_projects_secrets_versions_disable",
      description: "Disables a SecretVersion via POST /v1/{name}:disable.",
      method: "POST",
      path: "/v1/{name}:disable",
      operationId: "secretmanager.projects.secrets.versions.disable",
      inputSchema: versionStateSchema,
      execute: async (input) => {
        const body: DisableSecretVersionRequest = { etag: input.etag };
        return client.disableSecretVersion(input.name, body, commonParams(input));
      },
    }),
    defineTool({
      name: "secretmanager_projects_secrets_versions_enable",
      description: "Enables a SecretVersion via POST /v1/{name}:enable.",
      method: "POST",
      path: "/v1/{name}:enable",
      operationId: "secretmanager.projects.secrets.versions.enable",
      inputSchema: versionStateSchema,
      execute: async (input) => {
        const body: EnableSecretVersionRequest = { etag: input.etag };
        return client.enableSecretVersion(input.name, body, commonParams(input));
      },
    }),
    defineTool({
      name: "secretmanager_projects_secrets_list",
      description: "Lists Secrets via GET /v1/{parent}/secrets.",
      method: "GET",
      path: "/v1/{parent}/secrets",
      operationId: "secretmanager.projects.secrets.list",
      inputSchema: listSecretsSchema,
      execute: async (input) =>
        client.listSecrets(input.parent, {
          ...commonParams(input),
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "secretmanager_projects_secrets_create",
      description: "Creates a new Secret via POST /v1/{parent}/secrets.",
      method: "POST",
      path: "/v1/{parent}/secrets",
      operationId: "secretmanager.projects.secrets.create",
      inputSchema: createSchema,
      execute: async (input) => {
        const body: Secret = input.secret ?? {};
        return client.createSecret(input.parent, body, {
          ...commonParams(input),
          secretId: input.secretId,
        });
      },
    }),
    defineTool({
      name: "secretmanager_projects_secrets_versions_list",
      description: "Lists SecretVersions via GET /v1/{parent}/versions.",
      method: "GET",
      path: "/v1/{parent}/versions",
      operationId: "secretmanager.projects.secrets.versions.list",
      inputSchema: listVersionsSchema,
      execute: async (input) =>
        client.listSecretVersions(input.parent, {
          ...commonParams(input),
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "secretmanager_projects_secrets_addVersion",
      description: "Creates a new SecretVersion via POST /v1/{parent}:addVersion.",
      method: "POST",
      path: "/v1/{parent}:addVersion",
      operationId: "secretmanager.projects.secrets.addVersion",
      inputSchema: addVersionSchema,
      execute: async (input) => {
        const body: AddSecretVersionRequest = { payload: input.payload };
        return client.addSecretVersion(input.parent, body, commonParams(input));
      },
    }),
    defineTool({
      name: "secretmanager_projects_secrets_getIamPolicy",
      description: "Gets the IAM policy of a secret via GET /v1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "secretmanager.projects.secrets.getIamPolicy",
      inputSchema: getIamSchema,
      execute: async (input) =>
        client.getIamPolicy(input.resource, {
          ...commonParams(input),
          "options.requestedPolicyVersion": input["options.requestedPolicyVersion"],
        }),
    }),
    defineTool({
      name: "secretmanager_projects_secrets_setIamPolicy",
      description: "Sets the IAM policy of a secret via POST /v1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "secretmanager.projects.secrets.setIamPolicy",
      inputSchema: setIamSchema,
      execute: async (input) => {
        const body: SetIamPolicyRequest = { policy: input.policy, updateMask: input.updateMask };
        return client.setIamPolicy(input.resource, body, commonParams(input));
      },
    }),
    defineTool({
      name: "secretmanager_projects_secrets_testIamPermissions",
      description: "Tests caller permissions on a secret via POST /v1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "secretmanager.projects.secrets.testIamPermissions",
      inputSchema: testIamSchema,
      execute: async (input) => {
        const body: TestIamPermissionsRequest = { permissions: input.permissions };
        return client.testIamPermissions(input.resource, body, commonParams(input));
      },
    }),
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
