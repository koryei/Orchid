import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AttestedData,
  type ClientOptions,
  type IdentityInfoResponse,
  type IdentityTokenResponse,
  type Instance,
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

/** Semantic MCP server exposing every operation of the Azure IMDS. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-imds-2019-06-04-swagger";
const SERVER_VERSION = "0.0.1";

const ATTESTED_PATH = "/attested/document";
const IDENTITY_INFO_PATH = "/identity/info";
const IDENTITY_TOKEN_PATH = "/identity/oauth2/token";
const INSTANCE_PATH = "/instance";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, e.g. 2019-06-04");

const attestedSchema = z
  .object({
    nonce: z
      .string()
      .max(32)
      .optional()
      .describe("Up to 32 random alphanumeric characters echoed into the signed document"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const identityInfoSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const identityTokenSchema = z
  .object({
    resource: z
      .string()
      .min(1)
      .describe("Urlencoded identifier URI of the sink resource, e.g. https://vault.azure.net"),
    apiVersion: apiVersionSchema,
    client_id: z.string().min(1).optional().describe("Azure AD client id of an explicit identity"),
    object_id: z.string().min(1).optional().describe("Azure AD object id of an explicit identity"),
    msi_res_id: z.string().min(1).optional().describe("Urlencoded ARM resource id of an explicit identity"),
    authority: z.string().min(1).optional().describe("Authority to request Azure AD tokens from"),
    bypass_cache: z
      .literal("true")
      .optional()
      .describe("When provided must be 'true' to bypass the internal token cache"),
  })
  .strict();

const instanceSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "attested_get_document",
      description:
        `Returns the attested data document of the VM from GET ${ATTESTED_PATH}, signed by Azure and ` +
        "embedding the VM ID, plan information, public key, timestamp and the optional nonce.",
      method: "GET",
      path: ATTESTED_PATH,
      operationId: "Attested_GetDocument",
      inputSchema: attestedSchema,
      handler: (input) =>
        run(attestedSchema, input, async (parsed): Promise<AttestedData> =>
          client.attestedGetDocument({ nonce: parsed.nonce, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "identity_get_info",
      description: `Returns AAD metadata (tenant id) of the managed identity from GET ${IDENTITY_INFO_PATH}.`,
      method: "GET",
      path: IDENTITY_INFO_PATH,
      operationId: "Identity_GetInfo",
      inputSchema: identityInfoSchema,
      handler: (input) =>
        run(identityInfoSchema, input, async (parsed): Promise<IdentityInfoResponse> =>
          client.identityGetInfo({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "identity_get_token",
      description:
        `Acquires an Azure AD token for the requested resource from GET ${IDENTITY_TOKEN_PATH}. ` +
        "client_id, object_id and msi_res_id are mutually exclusive identity selectors.",
      method: "GET",
      path: IDENTITY_TOKEN_PATH,
      operationId: "Identity_GetToken",
      inputSchema: identityTokenSchema,
      handler: (input) =>
        run(identityTokenSchema, input, async (parsed): Promise<IdentityTokenResponse> =>
          client.identityGetToken({
            resource: parsed.resource,
            apiVersion: parsed.apiVersion,
            client_id: parsed.client_id,
            object_id: parsed.object_id,
            msi_res_id: parsed.msi_res_id,
            authority: parsed.authority,
            bypass_cache: parsed.bypass_cache,
          })
        ),
    },
    {
      name: "instances_get_metadata",
      description: `Returns compute and network metadata of the VM from GET ${INSTANCE_PATH}.`,
      method: "GET",
      path: INSTANCE_PATH,
      operationId: "Instances_GetMetadata",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (parsed): Promise<Instance> =>
          client.instancesGetMetadata({ apiVersion: parsed.apiVersion })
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
