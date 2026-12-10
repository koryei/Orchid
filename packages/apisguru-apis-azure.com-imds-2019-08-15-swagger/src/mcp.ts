import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AttestedData,
  type ClientOptions,
  type Instance,
  type IdentityInfoResponse,
  type IdentityTokenResponse,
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

/** Semantic MCP server exposing every operation of the Azure IMDS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-imds-2019-08-15-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("IMDS API version, defaults to 2019-08-15");

const attestedDocumentSchema = z
  .object({
    nonce: z
      .string()
      .max(32)
      .optional()
      .describe("Up to 32 random alphanumeric characters mixed into the attested signature"),
    apiVersion: apiVersionField,
  })
  .strict();

const identityInfoSchema = z.object({ apiVersion: apiVersionField }).strict();

const identityTokenSchema = z
  .object({
    resource: z
      .string()
      .min(1)
      .describe("Urlencoded identifier URI of the sink resource, e.g. https://vault.azure.net"),
    clientId: z.string().min(1).optional().describe("Explicit identity by Azure AD client id"),
    objectId: z.string().min(1).optional().describe("Explicit identity by Azure AD object id"),
    msiResId: z.string().min(1).optional().describe("Explicit identity by urlencoded ARM resource id"),
    authority: z.string().min(1).optional().describe("Authority to request Azure AD tokens from"),
    bypassCache: z.boolean().optional().describe("Retrieve the token from Azure AD instead of the local cache"),
    apiVersion: apiVersionField,
  })
  .strict();

const instanceSchema = z.object({ apiVersion: apiVersionField }).strict();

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
      name: "get_attested_document",
      description:
        "Get the attested document (encoding + signed payload) for the virtual machine from GET /attested/document.",
      method: "GET",
      path: "/attested/document",
      operationId: "Attested_GetDocument",
      inputSchema: attestedDocumentSchema,
      handler: (input) =>
        run(attestedDocumentSchema, input, async (parsed): Promise<AttestedData> =>
          client.getAttestedDocument({ nonce: parsed.nonce, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "get_identity_info",
      description:
        "Get Azure AD metadata (tenantId) for the managed identity of the VM from GET /identity/info.",
      method: "GET",
      path: "/identity/info",
      operationId: "Identity_GetInfo",
      inputSchema: identityInfoSchema,
      handler: (input) =>
        run(identityInfoSchema, input, async (parsed): Promise<IdentityInfoResponse> =>
          client.getIdentityInfo({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "get_identity_token",
      description:
        "Get an Azure AD access token for the managed identity from GET /identity/oauth2/token given a sink resource.",
      method: "GET",
      path: "/identity/oauth2/token",
      operationId: "Identity_GetToken",
      inputSchema: identityTokenSchema,
      handler: (input) =>
        run(identityTokenSchema, input, async (parsed): Promise<IdentityTokenResponse> =>
          client.getIdentityToken({
            resource: parsed.resource,
            clientId: parsed.clientId,
            objectId: parsed.objectId,
            msiResId: parsed.msiResId,
            authority: parsed.authority,
            bypassCache: parsed.bypassCache,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_instance_metadata",
      description:
        "Get instance metadata (compute, network, storage profile) for the virtual machine from GET /instance.",
      method: "GET",
      path: "/instance",
      operationId: "Instances_GetMetadata",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (parsed): Promise<Instance> =>
          client.getInstance({ apiVersion: parsed.apiVersion })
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
