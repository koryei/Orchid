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

/** Semantic MCP server exposing every operation of the IMDS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-imds-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("API version query value, defaults to 2019-06-01");

const attestedSchema = z
  .object({
    nonce: z
      .string()
      .max(32)
      .regex(/^[A-Za-z0-9]*$/)
      .optional()
      .describe("Up to 32 random alphanumeric characters bound into the attestation"),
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
    apiVersion: apiVersionField,
    clientId: z.string().min(1).optional().describe("Explicit identity by AAD client id"),
    objectId: z.string().min(1).optional().describe("Explicit identity by AAD object id"),
    msiResId: z.string().min(1).optional().describe("Explicit identity by ARM resource id"),
    authority: z.string().min(1).optional().describe("Authority to request the token from"),
    bypassCache: z
      .boolean()
      .optional()
      .describe("When true the token is fetched from AAD instead of the internal cache"),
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
      name: "attested_get_document",
      description:
        "Get the signed attested document for the virtual machine, optionally bound to a nonce (GET /attested/document).",
      method: "GET",
      path: "/attested/document",
      operationId: "Attested_GetDocument",
      inputSchema: attestedSchema,
      handler: (input) =>
        run(attestedSchema, input, async (parsed): Promise<AttestedData> =>
          client.getAttestedDocument({ nonce: parsed.nonce, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "identity_get_info",
      description: "Get AAD identity metadata (tenant id) for the virtual machine (GET /identity/info).",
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
      name: "identity_get_token",
      description:
        "Get an Azure AD access token for a sink resource from the managed identity endpoint (GET /identity/oauth2/token).",
      method: "GET",
      path: "/identity/oauth2/token",
      operationId: "Identity_GetToken",
      inputSchema: identityTokenSchema,
      handler: (input) =>
        run(identityTokenSchema, input, async (parsed): Promise<IdentityTokenResponse> =>
          client.getIdentityToken({
            resource: parsed.resource,
            apiVersion: parsed.apiVersion,
            clientId: parsed.clientId,
            objectId: parsed.objectId,
            msiResId: parsed.msiResId,
            authority: parsed.authority,
            bypassCache: parsed.bypassCache,
          })
        ),
    },
    {
      name: "instances_get_metadata",
      description:
        "Get instance metadata for the virtual machine, including compute and network details (GET /instance).",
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
