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

/** Semantic MCP server exposing every operation of the Instance Metadata Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-imds-2019-03-11-swagger";
const SERVER_VERSION = "0.0.1";

const ATTESTED_PATH = "/attested/document";
const IDENTITY_INFO_PATH = "/identity/info";
const IDENTITY_TOKEN_PATH = "/identity/oauth2/token";
const INSTANCE_PATH = "/instance";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, e.g. 2019-03-11");

const nonceSchema = z
  .string()
  .max(32)
  .regex(/^[A-Za-z0-9]*$/, "nonce must be up to 32 random alphanumeric characters")
  .optional()
  .describe("Up to 32 random alphanumeric characters mixed into the attested payload");

const resourceSchema = z
  .string()
  .min(1)
  .describe(
    "Urlencoded identifier URI of the sink resource for the requested Azure AD token; the token carries the matching aud"
  );

const identitySelectorSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Identifier of a specific explicit identity (mutually exclusive selectors)");

const attestedGetDocumentSchema = z
  .object({
    nonce: nonceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const identityGetInfoSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const identityGetTokenSchema = z
  .object({
    resource: resourceSchema,
    apiVersion: apiVersionSchema,
    client_id: identitySelectorSchema.describe(
      "Azure AD client id of a specific explicit identity (mutually exclusive with object_id and msi_res_id)"
    ),
    object_id: identitySelectorSchema.describe(
      "Azure AD object id of a specific explicit identity (mutually exclusive with client_id and msi_res_id)"
    ),
    msi_res_id: identitySelectorSchema.describe(
      "Urlencoded ARM resource id of a specific explicit identity (mutually exclusive with client_id and object_id)"
    ),
    authority: z
      .string()
      .min(1)
      .optional()
      .describe("Authority to request AAD tokens from; defaults to the known authority of the identity"),
    bypass_cache: z
      .enum(["true"])
      .optional()
      .describe("When provided must be 'true': the token is fetched from Azure AD instead of the internal cache"),
  })
  .strict();

const instancesGetMetadataSchema = z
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
      description: `Get attested data for the virtual machine from GET ${ATTESTED_PATH}.`,
      method: "GET",
      path: ATTESTED_PATH,
      operationId: "Attested_GetDocument",
      inputSchema: attestedGetDocumentSchema,
      handler: (input) =>
        run(attestedGetDocumentSchema, input, async (parsed): Promise<AttestedData> =>
          client.attestedGetDocument({ nonce: parsed.nonce, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "identity_get_info",
      description: `Get information about Azure AD metadata from GET ${IDENTITY_INFO_PATH}.`,
      method: "GET",
      path: IDENTITY_INFO_PATH,
      operationId: "Identity_GetInfo",
      inputSchema: identityGetInfoSchema,
      handler: (input) =>
        run(identityGetInfoSchema, input, async (parsed): Promise<IdentityInfoResponse> =>
          client.identityGetInfo({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "identity_get_token",
      description: `Get a token from Azure AD for a managed identity from GET ${IDENTITY_TOKEN_PATH}.`,
      method: "GET",
      path: IDENTITY_TOKEN_PATH,
      operationId: "Identity_GetToken",
      inputSchema: identityGetTokenSchema,
      handler: (input) =>
        run(identityGetTokenSchema, input, async (parsed): Promise<IdentityTokenResponse> =>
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
      description: `Get instance metadata for the virtual machine from GET ${INSTANCE_PATH}.`,
      method: "GET",
      path: INSTANCE_PATH,
      operationId: "Instances_GetMetadata",
      inputSchema: instancesGetMetadataSchema,
      handler: (input) =>
        run(instancesGetMetadataSchema, input, async (parsed): Promise<Instance> =>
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
