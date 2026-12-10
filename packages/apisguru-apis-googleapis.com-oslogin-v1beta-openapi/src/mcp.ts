import { z } from "zod";
import {
  ApiError,
  OsLoginClient,
  type ClientOptions,
  type CommonParams,
  type ImportSshPublicKeyParams,
  type LoginProfileView,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-oslogin-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

const viewSchema = z
  .enum(["LOGIN_PROFILE_VIEW_UNSPECIFIED", "BASIC", "SECURITY_KEY"])
  .describe("Whether to retrieve security keys information");

const commonShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the JSON response"),
  quotaUser: z.string().min(1).optional().describe("Opaque quota identifier"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
} as const;

const sshPublicKeySchema = z
  .object({
    expirationTimeUsec: z.string().optional().describe("Expiration time in microseconds since epoch"),
    fingerprint: z.string().optional().describe("Output only. SHA-256 fingerprint of the key"),
    key: z.string().optional().describe("Public key text in SSH format (RFC4253 section 6.6)"),
    name: z.string().optional().describe("Output only. The canonical resource name"),
  })
  .strict();

const signRequestSchema = z
  .object({
    sshPublicKey: z.string().optional().describe("The SSH public key to sign"),
  })
  .strict();

const deleteSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. Public key resource, e.g. users/{user}/sshPublicKeys/{fingerprint}"),
    ...commonShape,
  })
  .strict();

const getSchema = deleteSchema;

const patchSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. Public key resource, e.g. users/{user}/sshPublicKeys/{fingerprint}"),
    updateMask: z.string().optional().describe("Mask of fields to update; updates all when absent"),
    body: sshPublicKeySchema.describe("The SSH public key fields to write"),
    ...commonShape,
  })
  .strict();

const loginProfileSchema = z
  .object({
    name: z.string().min(1).describe("Required. The unique user ID in the format users/{user}"),
    projectId: z.string().optional().describe("The Google Cloud project ID"),
    systemId: z.string().optional().describe("A system ID for filtering results"),
    view: viewSchema.optional(),
    ...commonShape,
  })
  .strict();

const createSchema = z
  .object({
    parent: z.string().min(1).describe("Required. The unique user ID in the format users/{user}"),
    body: sshPublicKeySchema.describe("The SSH public key to create"),
    ...commonShape,
  })
  .strict();

const importSchema = z
  .object({
    parent: z.string().min(1).describe("The unique user ID in the format users/{user}"),
    projectId: z.string().optional().describe("The Google Cloud project ID"),
    regions: z
      .array(z.string().min(1))
      .optional()
      .describe("Regions to which to assert the key was written; defaults to all regions"),
    view: viewSchema.optional(),
    body: sshPublicKeySchema.describe("The SSH public key to import"),
    ...commonShape,
  })
  .strict();

const signSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("The parent project and zone for the signing request, e.g. users/{user}"),
    body: signRequestSchema.describe("The signing request payload"),
    ...commonShape,
  })
  .strict();

type Common = z.infer<z.ZodObject<typeof commonShape>>;

function commonParams(input: Common): CommonParams {
  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "name" || key === "parent" || key === "body" || key === "view") continue;
    if (key === "projectId" || key === "systemId" || key === "regions" || key === "updateMask") continue;
    if (value !== undefined) {
      params[key] = value;
    }
  }
  return params as CommonParams;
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
export function createMcpTools(client: OsLoginClient): readonly McpTool[] {
  return [
    {
      name: "ssh_public_key_delete",
      description: "Deletes an SSH public key (DELETE /v1beta/{name}).",
      method: "DELETE",
      path: "/v1beta/{name}",
      operationId: "oslogin.users.sshPublicKeys.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.deleteSshPublicKey(parsed.name, commonParams(parsed))
        ),
    },
    {
      name: "ssh_public_key_get",
      description: "Retrieves an SSH public key (GET /v1beta/{name}).",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "oslogin.users.sshPublicKeys.get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getSshPublicKey(parsed.name, commonParams(parsed))
        ),
    },
    {
      name: "login_profile_get",
      description:
        "Retrieves the profile information used for logging in to a VM on Compute Engine (GET /v1beta/{name}/loginProfile).",
      method: "GET",
      path: "/v1beta/{name}/loginProfile",
      operationId: "oslogin.users.getLoginProfile",
      inputSchema: loginProfileSchema,
      handler: (input) =>
        run(loginProfileSchema, input, async (parsed) =>
          client.getLoginProfile(
            parsed.name,
            {
              ...commonParams(parsed),
              ...(parsed.projectId === undefined ? {} : { projectId: parsed.projectId }),
              ...(parsed.systemId === undefined ? {} : { systemId: parsed.systemId }),
              ...(parsed.view === undefined ? {} : { view: parsed.view as LoginProfileView }),
            }
          )
        ),
    },
    {
      name: "ssh_public_key_patch",
      description:
        "Updates an SSH public key and returns the profile information, with patch semantics (PATCH /v1beta/{name}).",
      method: "PATCH",
      path: "/v1beta/{name}",
      operationId: "oslogin.users.sshPublicKeys.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed) =>
          client.patchSshPublicKey(
            parsed.name,
            parsed.body,
            {
              ...commonParams(parsed),
              ...(parsed.updateMask === undefined ? {} : { updateMask: parsed.updateMask }),
            }
          )
        ),
    },
    {
      name: "ssh_public_key_create",
      description: "Creates an SSH public key for a user (POST /v1beta/{parent}/sshPublicKeys).",
      method: "POST",
      path: "/v1beta/{parent}/sshPublicKeys",
      operationId: "oslogin.users.sshPublicKeys.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createSshPublicKey(parsed.parent, parsed.body, commonParams(parsed))
        ),
    },
    {
      name: "ssh_public_key_import",
      description:
        "Adds an SSH public key and returns the profile information (POST /v1beta/{parent}:importSshPublicKey).",
      method: "POST",
      path: "/v1beta/{parent}:importSshPublicKey",
      operationId: "oslogin.users.importSshPublicKey",
      inputSchema: importSchema,
      handler: (input) =>
        run(importSchema, input, async (parsed) => {
          const params: ImportSshPublicKeyParams = {
            ...commonParams(parsed),
            ...(parsed.projectId === undefined ? {} : { projectId: parsed.projectId }),
            ...(parsed.regions === undefined ? {} : { regions: parsed.regions }),
            ...(parsed.view === undefined ? {} : { view: parsed.view as LoginProfileView }),
          };
          return client.importSshPublicKey(parsed.parent, parsed.body, params);
        }),
    },
    {
      name: "ssh_public_key_sign",
      description:
        "Signs an SSH public key for a user to authenticate to an instance (POST /v1beta/{parent}:signSshPublicKey).",
      method: "POST",
      path: "/v1beta/{parent}:signSshPublicKey",
      operationId: "oslogin.users.projects.zones.signSshPublicKey",
      inputSchema: signSchema,
      handler: (input) =>
        run(signSchema, input, async (parsed) =>
          client.signSshPublicKey(parsed.parent, parsed.body, commonParams(parsed))
        ),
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
