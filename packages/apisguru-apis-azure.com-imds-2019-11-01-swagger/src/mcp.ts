import { z } from "zod";
import {
  ApiError,
  ImdsClient,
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

/** Semantic MCP server exposing every operation of the Azure IMDS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-imds-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const emptyInputSchema = z.object({}).strict();

const attestedInputSchema = z
  .object({
    nonce: z
      .string()
      .max(32)
      .describe("A string of up to 32 random alphanumeric characters embedded in the attested document.")
      .optional(),
  })
  .strict();

const tokenInputSchema = z
  .object({
    resource: z
      .string()
      .min(1)
      .describe(
        "Urlencoded identifier URI of the sink resource for the requested Azure AD token. The resulting token contains the corresponding aud for this resource."
      ),
    client_id: z
      .string()
      .optional()
      .describe(
        "Identifies, by Azure AD client id, a specific explicit identity. Mutually exclusive with object_id and msi_res_id."
      ),
    object_id: z
      .string()
      .optional()
      .describe(
        "Identifies, by Azure AD object id, a specific explicit identity. Mutually exclusive with client_id and msi_res_id."
      ),
    msi_res_id: z
      .string()
      .optional()
      .describe(
        "Identifies, by urlencoded ARM resource id, a specific explicit identity. Mutually exclusive with client_id and object_id."
      ),
    authority: z
      .string()
      .optional()
      .describe("The authority to request AAD tokens from. Defaults to the known authority of the identity to be used."),
    bypass_cache: z
      .literal("true")
      .optional()
      .describe("When provided the value must be 'true': retrieve the token from Azure AD instead of an internal cache."),
  })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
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
        "Get attested data for the virtual machine: the signed document containing the VM ID, SKU, plan information, public key, timestamp and nonce.",
      method: "GET",
      path: "/attested/document",
      operationId: "Attested_GetDocument",
      inputSchema: attestedInputSchema,
      handler: (input) =>
        run(
          attestedInputSchema,
          input,
          async (parsed): Promise<AttestedData> => client.getAttestedDocument({ nonce: parsed.nonce })
        ),
    },
    {
      name: "identity_get_info",
      description: "Get information about the Azure AD managed identity assigned to the virtual machine.",
      method: "GET",
      path: "/identity/info",
      operationId: "Identity_GetInfo",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<IdentityInfoResponse> => client.getIdentityInfo()),
    },
    {
      name: "identity_get_token",
      description:
        "Get an Azure AD access token from the managed identity endpoint for the requested sink resource.",
      method: "GET",
      path: "/identity/oauth2/token",
      operationId: "Identity_GetToken",
      inputSchema: tokenInputSchema,
      handler: (input) =>
        run(
          tokenInputSchema,
          input,
          async (parsed): Promise<IdentityTokenResponse> =>
            client.getIdentityToken({
              resource: parsed.resource,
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
      description:
        "Get instance metadata for the virtual machine: compute information (location, name, size, tags, storage profile) and network interfaces.",
      method: "GET",
      path: "/instance",
      operationId: "Instances_GetMetadata",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<Instance> => client.getInstanceMetadata()),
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
