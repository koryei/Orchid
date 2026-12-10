import { z } from "zod";
import {
  ApiError,
  ContainerRegistryClient,
  PROVISIONING_STATES,
  TOKEN_CERTIFICATE_NAMES,
  TOKEN_PASSWORD_NAMES,
  TOKEN_STATUSES,
  type GenerateCredentialsResult,
  type ScopeMap,
  type ScopeMapListResult,
  type Token,
  type TokenListResult,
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

/** Semantic MCP server exposing every operation of the Scope Map API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-containerregistry_scopemap-2019-05-01-preview-sw";
const SERVER_VERSION = "0.0.1";

const REGISTRY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";
const SCOPE_MAP_PATH = `${REGISTRY_BASE}/scopeMaps/{scopeMapName}`;
const TOKEN_PATH = `${REGISTRY_BASE}/tokens/{tokenName}`;

const subscriptionIdSchema = z.string().min(1).describe("The Microsoft Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group to which the container registry belongs.");
const registryNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the container registry.");
const scopeMapNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9-_]*$/)
  .describe("The name of the scope map.");
const tokenNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9-]*$/)
  .describe("The name of the token.");

const registryParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
  })
  .strict();

const scopeMapParamsSchema = registryParamsSchema
  .extend({ scopeMapName: scopeMapNameSchema })
  .strict();

const tokenParamsSchema = registryParamsSchema.extend({ tokenName: tokenNameSchema }).strict();

const tokenCertificateSchema = z
  .object({
    encodedPemCertificate: z.string().describe("Base64 encoded PEM public certificate.").optional(),
    expiry: z.string().describe("The expiry datetime of the certificate.").optional(),
    name: z.enum(TOKEN_CERTIFICATE_NAMES).describe("The certificate name.").optional(),
    thumbprint: z.string().describe("The thumbprint of the certificate.").optional(),
  })
  .strict();

const tokenPasswordSchema = z
  .object({
    creationTime: z.string().describe("The creation datetime of the password.").optional(),
    expiry: z.string().describe("The expiry datetime of the password.").optional(),
    name: z.enum(TOKEN_PASSWORD_NAMES).describe("The password name.").optional(),
    value: z.string().describe("The password value.").optional(),
  })
  .strict();

const tokenCredentialsSchema = z
  .object({
    certificates: z.array(tokenCertificateSchema).optional(),
    passwords: z.array(tokenPasswordSchema).optional(),
  })
  .strict();

const scopeMapPropertiesSchema = z
  .object({
    actions: z.array(z.string()).describe("The list of scoped permissions for registry artifacts."),
    creationDate: z.string().describe("The creation date of the scope map.").optional(),
    description: z.string().describe("The user friendly description of the scope map.").optional(),
    provisioningState: z.enum(PROVISIONING_STATES).describe("Provisioning state.").optional(),
    type: z.string().describe("The type of the scope map.").optional(),
  })
  .strict();

const scopeMapSchema = z
  .object({
    id: z.string().describe("The resource ID.").optional(),
    name: z.string().describe("The name of the resource.").optional(),
    type: z.string().describe("The type of the resource.").optional(),
    properties: scopeMapPropertiesSchema.optional(),
  })
  .strict();

const scopeMapUpdateSchema = z
  .object({
    properties: z
      .object({
        actions: z.array(z.string()).optional(),
        description: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tokenPropertiesSchema = z
  .object({
    creationDate: z.string().describe("The creation date of the token.").optional(),
    credentials: tokenCredentialsSchema.optional(),
    objectId: z.string().describe("The user/group/application object ID.").optional(),
    provisioningState: z.enum(PROVISIONING_STATES).describe("Provisioning state.").optional(),
    scopeMapId: z.string().describe("The resource ID of the associated scope map.").optional(),
    status: z.enum(TOKEN_STATUSES).describe("The status of the token.").optional(),
  })
  .strict();

const tokenSchema = z
  .object({
    id: z.string().describe("The resource ID.").optional(),
    name: z.string().describe("The name of the resource.").optional(),
    type: z.string().describe("The type of the resource.").optional(),
    properties: tokenPropertiesSchema.optional(),
  })
  .strict();

const tokenUpdateSchema = z
  .object({
    properties: z
      .object({
        credentials: tokenCredentialsSchema.optional(),
        scopeMapId: z.string().optional(),
        status: z.enum(TOKEN_STATUSES).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const generateCredentialsParametersSchema = z
  .object({
    expiry: z.string().describe("The expiry date of the generated credentials.").optional(),
    name: z.enum(TOKEN_PASSWORD_NAMES).describe("The name of the password to regenerate.").optional(),
    tokenId: z.string().describe("The resource ID of the token.").optional(),
  })
  .strict();

const generateCredentialsInputSchema = registryParamsSchema
  .extend({ body: generateCredentialsParametersSchema })
  .strict();

const createScopeMapInputSchema = scopeMapParamsSchema.extend({ body: scopeMapSchema }).strict();
const updateScopeMapInputSchema = scopeMapParamsSchema.extend({ body: scopeMapUpdateSchema }).strict();
const createTokenInputSchema = tokenParamsSchema.extend({ body: tokenSchema }).strict();
const updateTokenInputSchema = tokenParamsSchema.extend({ body: tokenUpdateSchema }).strict();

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

function registryParams(parsed: z.infer<typeof registryParamsSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  registryName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    registryName: parsed.registryName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ContainerRegistryClient): readonly McpTool[] {
  return [
    {
      name: "registries_generate_credentials",
      description: "Generate keys for a token of a specified container registry.",
      method: "POST",
      path: `${REGISTRY_BASE}/generateCredentials`,
      operationId: "Registries_GenerateCredentials",
      inputSchema: generateCredentialsInputSchema,
      handler: (input) =>
        run(
          generateCredentialsInputSchema,
          input,
          async (parsed): Promise<GenerateCredentialsResult | undefined> =>
            client.generateCredentials(registryParams(parsed), parsed.body)
        ),
    },
    {
      name: "scope_maps_list",
      description: "Lists all the scope maps for the specified container registry.",
      method: "GET",
      path: `${REGISTRY_BASE}/scopeMaps`,
      operationId: "ScopeMaps_List",
      inputSchema: registryParamsSchema,
      handler: (input) =>
        run(
          registryParamsSchema,
          input,
          async (parsed): Promise<ScopeMapListResult> => client.listScopeMaps(registryParams(parsed))
        ),
    },
    {
      name: "scope_maps_delete",
      description: "Deletes a scope map from a container registry.",
      method: "DELETE",
      path: SCOPE_MAP_PATH,
      operationId: "ScopeMaps_Delete",
      inputSchema: scopeMapParamsSchema,
      handler: (input) =>
        run(scopeMapParamsSchema, input, async (parsed): Promise<{ status: number }> =>
          client.deleteScopeMap({
            ...registryParams(parsed),
            scopeMapName: parsed.scopeMapName,
          })
        ),
    },
    {
      name: "scope_maps_get",
      description: "Gets the properties of the specified scope map.",
      method: "GET",
      path: SCOPE_MAP_PATH,
      operationId: "ScopeMaps_Get",
      inputSchema: scopeMapParamsSchema,
      handler: (input) =>
        run(
          scopeMapParamsSchema,
          input,
          async (parsed): Promise<ScopeMap> =>
            client.getScopeMap({
              ...registryParams(parsed),
              scopeMapName: parsed.scopeMapName,
            })
        ),
    },
    {
      name: "scope_maps_update",
      description: "Updates a scope map with the specified parameters.",
      method: "PATCH",
      path: SCOPE_MAP_PATH,
      operationId: "ScopeMaps_Update",
      inputSchema: updateScopeMapInputSchema,
      handler: (input) =>
        run(
          updateScopeMapInputSchema,
          input,
          async (parsed): Promise<ScopeMap> =>
            client.updateScopeMap(
              { ...registryParams(parsed), scopeMapName: parsed.scopeMapName },
              parsed.body
            )
        ),
    },
    {
      name: "scope_maps_create",
      description: "Creates a scope map for a container registry with the specified parameters.",
      method: "PUT",
      path: SCOPE_MAP_PATH,
      operationId: "ScopeMaps_Create",
      inputSchema: createScopeMapInputSchema,
      handler: (input) =>
        run(
          createScopeMapInputSchema,
          input,
          async (parsed): Promise<ScopeMap> =>
            client.createScopeMap(
              { ...registryParams(parsed), scopeMapName: parsed.scopeMapName },
              parsed.body
            )
        ),
    },
    {
      name: "tokens_list",
      description: "Lists all the tokens for the specified container registry.",
      method: "GET",
      path: `${REGISTRY_BASE}/tokens`,
      operationId: "Tokens_List",
      inputSchema: registryParamsSchema,
      handler: (input) =>
        run(
          registryParamsSchema,
          input,
          async (parsed): Promise<TokenListResult> => client.listTokens(registryParams(parsed))
        ),
    },
    {
      name: "tokens_delete",
      description: "Deletes a token from a container registry.",
      method: "DELETE",
      path: TOKEN_PATH,
      operationId: "Tokens_Delete",
      inputSchema: tokenParamsSchema,
      handler: (input) =>
        run(tokenParamsSchema, input, async (parsed): Promise<{ status: number }> =>
          client.deleteToken({ ...registryParams(parsed), tokenName: parsed.tokenName })
        ),
    },
    {
      name: "tokens_get",
      description: "Gets the properties of the specified token.",
      method: "GET",
      path: TOKEN_PATH,
      operationId: "Tokens_Get",
      inputSchema: tokenParamsSchema,
      handler: (input) =>
        run(
          tokenParamsSchema,
          input,
          async (parsed): Promise<Token> =>
            client.getToken({ ...registryParams(parsed), tokenName: parsed.tokenName })
        ),
    },
    {
      name: "tokens_update",
      description: "Updates a token with the specified parameters.",
      method: "PATCH",
      path: TOKEN_PATH,
      operationId: "Tokens_Update",
      inputSchema: updateTokenInputSchema,
      handler: (input) =>
        run(
          updateTokenInputSchema,
          input,
          async (parsed): Promise<Token> =>
            client.updateToken({ ...registryParams(parsed), tokenName: parsed.tokenName }, parsed.body)
        ),
    },
    {
      name: "tokens_create",
      description: "Creates a token for a container registry with the specified parameters.",
      method: "PUT",
      path: TOKEN_PATH,
      operationId: "Tokens_Create",
      inputSchema: createTokenInputSchema,
      handler: (input) =>
        run(
          createTokenInputSchema,
          input,
          async (parsed): Promise<Token> =>
            client.createToken({ ...registryParams(parsed), tokenName: parsed.tokenName }, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContainerRegistryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContainerRegistryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContainerRegistryClient());
