import { z } from "zod";
import {
  ApiError,
  InstanceMetadataClient,
  type AttestedData,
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

const SERVER_NAME = "apisguru-apis-azure.com-imds-2019-02-01-swagger";
const SERVER_VERSION = "2019-02-01";

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, "api-version must look like 2019-02-01")
  .optional()
  .describe("Optional API version override, defaults to 2019-02-01");

const attestedSchema = z
  .object({
    nonce: z
      .string()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9]+$/, "nonce must be alphanumeric")
      .optional()
      .describe("Up to 32 random alphanumeric characters embedded in the signature"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const identityInfoSchema = z.object({}).strict();

const identityTokenSchema = z
  .object({
    resource: z
      .string()
      .min(1)
      .max(2048)
      .describe("URL-encoded identifier URI of the sink resource, e.g. https://vault.azure.net"),
    clientId: z.string().min(1).optional().describe("User-assigned identity Azure AD client id"),
    objectId: z.string().min(1).optional().describe("User-assigned identity Azure AD object id"),
    msiResId: z.string().min(1).optional().describe("User-assigned identity ARM resource id"),
    authority: z.string().min(1).optional().describe("Authority to request the token from"),
    bypassCache: z
      .boolean()
      .optional()
      .describe("When true the token must be fetched from Azure AD instead of a cache"),
    apiVersion: apiVersionSchema,
  })
  .strict()
  .refine(
    (value) => [value.clientId, value.objectId, value.msiResId].filter(Boolean).length <= 1,
    "clientId, objectId and msiResId are mutually exclusive"
  );

const instanceSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: InstanceMetadataClient): readonly McpTool[] {
  return [
    {
      name: "get_attested_document",
      description:
        "Get the attested data of this virtual machine, an encoded signature that proves the VM identity, optionally bound to a nonce (GET /attested/document).",
      method: "GET",
      path: "/attested/document",
      operationId: "Attested_GetDocument",
      inputSchema: attestedSchema,
      handler: (input) =>
        run(attestedSchema, input, async (parsed): Promise<AttestedData> =>
          client.getAttestedDocument({
            ...(parsed.nonce ? { nonce: parsed.nonce } : {}),
            ...(parsed.apiVersion ? { apiVersion: parsed.apiVersion } : {}),
          })
        ),
    },
    {
      name: "get_identity_info",
      description:
        "Get the Azure AD metadata, including the tenant id, of the identity the VM runs as (GET /identity/info).",
      method: "GET",
      path: "/identity/info",
      operationId: "Identity_GetInfo",
      inputSchema: identityInfoSchema,
      handler: (input) =>
        run(identityInfoSchema, input, async (): Promise<IdentityInfoResponse> =>
          client.getIdentityInfo()
        ),
    },
    {
      name: "get_identity_token",
      description:
        "Get an Azure AD access token for a sink resource from the managed identity of the VM, optionally selecting an explicit user-assigned identity or bypassing the local cache (GET /identity/oauth2/token).",
      method: "GET",
      path: "/identity/oauth2/token",
      operationId: "Identity_GetToken",
      inputSchema: identityTokenSchema,
      handler: (input) =>
        run(identityTokenSchema, input, async (parsed): Promise<IdentityTokenResponse> =>
          client.getIdentityToken({
            resource: parsed.resource,
            ...(parsed.clientId ? { clientId: parsed.clientId } : {}),
            ...(parsed.objectId ? { objectId: parsed.objectId } : {}),
            ...(parsed.msiResId ? { msiResId: parsed.msiResId } : {}),
            ...(parsed.authority ? { authority: parsed.authority } : {}),
            ...(parsed.bypassCache === undefined ? {} : { bypassCache: parsed.bypassCache }),
            ...(parsed.apiVersion ? { apiVersion: parsed.apiVersion } : {}),
          })
        ),
    },
    {
      name: "get_instance_metadata",
      description:
        "Get the compute metadata (VM name, size, region, image, tags, SSH keys) and network metadata (interfaces, IP addresses, MAC) of this virtual machine (GET /instance).",
      method: "GET",
      path: "/instance",
      operationId: "Instances_GetMetadata",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (): Promise<Instance> => client.getInstanceMetadata()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: InstanceMetadataClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new InstanceMetadataClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new InstanceMetadataClient());
