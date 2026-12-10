import { z } from "zod";
import {
  ApiError,
  CloudShellClient,
  type ClientOptions,
  type Empty,
  type Environment,
  type GoogleRequestParams,
  type Operation,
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

/** Semantic MCP server exposing every operation of the Cloud Shell API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudshell-v1-openapi";
const SERVER_VERSION = "v1";

/** Standard Google API query parameters, nested under `params` on every tool. */
const googleParamsSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    callback: z.string().min(1).optional().describe("JSONP callback"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Indent the response"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket (max 40 characters)"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  })
  .strict();

type GoogleParams = z.infer<typeof googleParamsSchema>;

function googleParamsOrEmpty(params: GoogleParams | undefined): GoogleRequestParams {
  return params ?? {};
}

const environmentPath = z
  .string()
  .min(1)
  .describe("Environment name, e.g. users/me/environments/default");

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. users/me/environments/default or operations/123");

const addPublicKeySchema = z
  .object({
    environment: environmentPath,
    key: z.string().min(1).optional().describe("SSH public key, e.g. 'ssh-rsa AAAA...'"),
    params: googleParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const removePublicKeySchema = z
  .object({
    environment: environmentPath,
    key: z.string().min(1).optional().describe("SSH public key to remove"),
    params: googleParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const deleteOperationSchema = z
  .object({
    name: resourceName,
    params: googleParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const getEnvironmentSchema = z
  .object({
    name: resourceName,
    filter: z.string().optional().describe("The standard list filter"),
    pageSize: z.number().int().min(0).optional().describe("The standard list page size"),
    pageToken: z.string().optional().describe("The standard list page token"),
    params: googleParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const authorizeEnvironmentSchema = z
  .object({
    name: resourceName,
    accessToken: z.string().min(1).optional().describe("OAuth access token sent to the environment"),
    expireTime: z
      .string()
      .min(1)
      .optional()
      .describe("Credential expiry (google-datetime); defaults to one hour"),
    idToken: z.string().min(1).optional().describe("OAuth ID token sent to the environment"),
    params: googleParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: resourceName,
    params: googleParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const startEnvironmentSchema = z
  .object({
    name: resourceName,
    accessToken: z.string().min(1).optional().describe("Initial access token passed to the environment"),
    publicKeys: z.array(z.string().min(1)).optional().describe("Public keys added before start"),
    params: googleParamsSchema.optional().describe("Standard Google API query parameters"),
  })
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
export function createMcpTools(client: CloudShellClient): readonly McpTool[] {
  return [
    {
      name: "add_public_key",
      description:
        "Add a public SSH key to a Cloud Shell environment so clients holding the matching private key can connect over SSH (POST /v1/{environment}:addPublicKey).",
      method: "POST",
      path: "/v1/{environment}:addPublicKey",
      operationId: "cloudshell.users.environments.addPublicKey",
      inputSchema: addPublicKeySchema,
      handler: (input) =>
        run(addPublicKeySchema, input, async (parsed): Promise<Operation> =>
          client.addPublicKey(
            parsed.environment,
            { key: parsed.key },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
    {
      name: "remove_public_key",
      description:
        "Remove a public SSH key from a Cloud Shell environment, revoking SSH access for the matching private key (POST /v1/{environment}:removePublicKey).",
      method: "POST",
      path: "/v1/{environment}:removePublicKey",
      operationId: "cloudshell.users.environments.removePublicKey",
      inputSchema: removePublicKeySchema,
      handler: (input) =>
        run(removePublicKeySchema, input, async (parsed): Promise<Operation> =>
          client.removePublicKey(
            parsed.environment,
            { key: parsed.key },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
    {
      name: "delete_operation",
      description:
        "Delete a long-running operation once the client is no longer interested in its result; does not cancel the operation (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "cloudshell.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed): Promise<Empty> =>
          client.deleteOperation(parsed.name, googleParamsOrEmpty(parsed.params))
        ),
    },
    {
      name: "get_environment",
      description:
        "Get a Cloud Shell environment by resource name, returning NOT_FOUND when it does not exist (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "cloudshell.users.environments.get",
      inputSchema: getEnvironmentSchema,
      handler: (input) =>
        run(getEnvironmentSchema, input, async (parsed): Promise<Environment> =>
          client.getEnvironment(
            parsed.name,
            { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
    {
      name: "authorize_environment",
      description:
        "Send OAuth credentials to a running environment so its Google Cloud CLI tools run authenticated (POST /v1/{name}:authorize).",
      method: "POST",
      path: "/v1/{name}:authorize",
      operationId: "cloudshell.users.environments.authorize",
      inputSchema: authorizeEnvironmentSchema,
      handler: (input) =>
        run(authorizeEnvironmentSchema, input, async (parsed): Promise<Operation> =>
          client.authorizeEnvironment(
            parsed.name,
            { accessToken: parsed.accessToken, expireTime: parsed.expireTime, idToken: parsed.idToken },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Start asynchronous cancellation of a long-running operation; the operation is kept with a CANCELLED error (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "cloudshell.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<Empty> =>
          client.cancelOperation(parsed.name, {}, googleParamsOrEmpty(parsed.params))
        ),
    },
    {
      name: "start_environment",
      description:
        "Start an existing Cloud Shell environment and return the long-running operation to poll (POST /v1/{name}:start).",
      method: "POST",
      path: "/v1/{name}:start",
      operationId: "cloudshell.users.environments.start",
      inputSchema: startEnvironmentSchema,
      handler: (input) =>
        run(startEnvironmentSchema, input, async (parsed): Promise<Operation> =>
          client.startEnvironment(
            parsed.name,
            { accessToken: parsed.accessToken, publicKeys: parsed.publicKeys },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudShellClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudShellClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudShellClient());

export type { ClientOptions };
