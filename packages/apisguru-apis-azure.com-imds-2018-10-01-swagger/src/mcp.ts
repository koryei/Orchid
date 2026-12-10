import { z } from "zod";
import {
  ApiError,
  ImdsClient,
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

/** Semantic MCP server exposing every operation of the metadata service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-imds-2018-10-01-swagger";
const SERVER_VERSION = "2018-10-01";

const attestedDocumentSchema = z
  .object({
    nonce: z
      .string()
      .regex(/^[A-Za-z0-9]{1,32}$/)
      .optional()
      .describe("Up to 32 random alphanumeric characters mixed into the attested signature"),
  })
  .strict();

const identityInfoSchema = z.object({}).strict();

const identityTokenSchema = z
  .object({
    resource: z.string().min(1).describe("Urlencoded identifier URI of the sink resource, e.g. https://vault.azure.net"),
    client_id: z.string().min(1).optional().describe("Explicit identity by Azure AD client id"),
    object_id: z.string().min(1).optional().describe("Explicit identity by Azure AD object id"),
    msi_res_id: z.string().min(1).optional().describe("Explicit identity by urlencoded ARM resource id"),
    authority: z.string().min(1).optional().describe("Authority to request the Azure AD token from"),
    bypass_cache: z
      .literal("true")
      .optional()
      .describe("Force retrieval from Azure AD instead of the internal token cache"),
  })
  .strict();

const instanceSchema = z.object({}).strict();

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
export function createMcpTools(client: ImdsClient): readonly McpTool[] {
  return [
    {
      name: "attested_get_document",
      description:
        "Get attested data for the virtual machine (VM ID, plan information, public key, timestamp and nonce) from GET /attested/document.",
      method: "GET",
      path: "/attested/document",
      operationId: "Attested_GetDocument",
      inputSchema: attestedDocumentSchema,
      handler: (input) =>
        run(attestedDocumentSchema, input, async (parsed): Promise<AttestedData> =>
          client.getAttestedDocument({ nonce: parsed.nonce })
        ),
    },
    {
      name: "identity_get_info",
      description:
        "Get Azure AD metadata information (tenant id) about the managed identity of the VM from GET /identity/info.",
      method: "GET",
      path: "/identity/info",
      operationId: "Identity_GetInfo",
      inputSchema: identityInfoSchema,
      handler: (input) =>
        run(identityInfoSchema, input, async (): Promise<IdentityInfoResponse> => client.getIdentityInfo()),
    },
    {
      name: "identity_get_token",
      description:
        "Get an Azure AD access token for a sink resource from GET /identity/oauth2/token, optionally for a specific managed identity.",
      method: "GET",
      path: "/identity/oauth2/token",
      operationId: "Identity_GetToken",
      inputSchema: identityTokenSchema,
      handler: (input) =>
        run(identityTokenSchema, input, async (parsed): Promise<IdentityTokenResponse> =>
          client.getIdentityToken(parsed)
        ),
    },
    {
      name: "instances_get_metadata",
      description:
        "Get instance metadata for the virtual machine (compute details such as location, VM size, tags and network interfaces) from GET /instance.",
      method: "GET",
      path: "/instance",
      operationId: "Instances_GetMetadata",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (): Promise<Instance> => client.getInstance()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ImdsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ImdsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ImdsClient());

export type { ClientOptions };
