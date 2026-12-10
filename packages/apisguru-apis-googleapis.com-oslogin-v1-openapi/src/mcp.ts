import { z } from "zod";
import {
  ApiError,
  OsLoginClient,
  type ClientOptions,
  type Empty,
  type ImportSshPublicKeyResponse,
  type LoginProfile,
  type SshPublicKey,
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

/** Semantic MCP server exposing every operation of the Cloud OS Login API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-oslogin-v1-openapi";
const SERVER_VERSION = "v1";

/**
 * A Google resource name such as `users/me` or
 * `users/me/sshPublicKeys/abc123`. Slashes separate segments; every segment must
 * be a non-empty identifier that is not `.` or `..`.
 */
const resourceName = (label: string, example: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(512)
    .regex(/^[A-Za-z0-9._:-]+(?:\/[A-Za-z0-9._:-]+)*$/, `${label} must be a Google resource name`)
    .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
      message: `${label} must not contain traversal segments`,
    })
    .describe(`${label} (example: ${example})`);

const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().optional(),
  upload_protocol: z.string().optional(),
  uploadType: z.string().optional(),
};

const sshPublicKeyBody = z
  .object({
    expirationTimeUsec: z.string().optional(),
    fingerprint: z.string().optional(),
    key: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const nameOnlySchema = z
  .object({
    name: resourceName("name", "users/me/sshPublicKeys/abc123"),
    ...commonQuery,
  })
  .strict();

const patchSchema = z
  .object({
    name: resourceName("name", "users/me/sshPublicKeys/abc123"),
    updateMask: z.string().optional(),
    sshPublicKey: sshPublicKeyBody,
    ...commonQuery,
  })
  .strict();

const loginProfileSchema = z
  .object({
    name: resourceName("name", "users/me"),
    projectId: z.string().optional(),
    systemId: z.string().optional(),
    ...commonQuery,
  })
  .strict();

const createSchema = z
  .object({
    parent: resourceName("parent", "users/me"),
    sshPublicKey: sshPublicKeyBody,
    ...commonQuery,
  })
  .strict();

const importSchema = z
  .object({
    parent: resourceName("parent", "users/me"),
    projectId: z.string().optional(),
    regions: z.array(z.string()).optional(),
    sshPublicKey: sshPublicKeyBody,
    ...commonQuery,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? String(data));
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
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input: ${detail}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OsLoginClient): readonly McpTool[] {
  return [
    {
      name: "delete_ssh_public_key",
      description:
        "Deletes an SSH public key identified by its SHA-256 fingerprint via DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "oslogin.users.sshPublicKeys.delete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<Empty> => {
          const { name, ...query } = parsed;
          return client.deleteSshPublicKey(name, query);
        }),
    },
    {
      name: "get_ssh_public_key",
      description: "Retrieves an SSH public key by resource name via GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "oslogin.users.sshPublicKeys.get",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<SshPublicKey> => {
          const { name, ...query } = parsed;
          return client.getSshPublicKey(name, query);
        }),
    },
    {
      name: "patch_ssh_public_key",
      description:
        "Updates an SSH public key with patch semantics via PATCH /v1/{name}; updateMask selects the fields to replace.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "oslogin.users.sshPublicKeys.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<SshPublicKey> => {
          const { name, sshPublicKey, ...query } = parsed;
          return client.patchSshPublicKey(name, sshPublicKey, query);
        }),
    },
    {
      name: "get_login_profile",
      description:
        "Retrieves the profile information used for logging in to a virtual machine on Google Compute Engine via GET /v1/{name}/loginProfile.",
      method: "GET",
      path: "/v1/{name}/loginProfile",
      operationId: "oslogin.users.getLoginProfile",
      inputSchema: loginProfileSchema,
      handler: (input) =>
        run(loginProfileSchema, input, async (parsed): Promise<LoginProfile> => {
          const { name, ...query } = parsed;
          return client.getLoginProfile(name, query);
        }),
    },
    {
      name: "create_ssh_public_key",
      description: "Creates an SSH public key for a user via POST /v1/{parent}/sshPublicKeys.",
      method: "POST",
      path: "/v1/{parent}/sshPublicKeys",
      operationId: "oslogin.users.sshPublicKeys.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<SshPublicKey> => {
          const { parent, sshPublicKey, ...query } = parsed;
          return client.createSshPublicKey(parent, sshPublicKey, query);
        }),
    },
    {
      name: "import_ssh_public_key",
      description:
        "Adds an SSH public key and returns the profile information via POST /v1/{parent}:importSshPublicKey.",
      method: "POST",
      path: "/v1/{parent}:importSshPublicKey",
      operationId: "oslogin.users.importSshPublicKey",
      inputSchema: importSchema,
      handler: (input) =>
        run(importSchema, input, async (parsed): Promise<ImportSshPublicKeyResponse> => {
          const { parent, sshPublicKey, ...query } = parsed;
          return client.importSshPublicKey(parent, sshPublicKey, query);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OsLoginClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OsLoginClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OsLoginClient());

export type { ClientOptions };
