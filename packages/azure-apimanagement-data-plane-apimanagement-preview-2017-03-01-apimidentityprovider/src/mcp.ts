import { z } from "zod";
import {
  ApiError,
  COLLECTION_PATH_TEMPLATE,
  ENTITY_PATH_TEMPLATE,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
  type IdentityProviderContract,
  type IdentityProviderList,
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

/** Semantic MCP server exposing every Identity Provider operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimidentityprovider";
const SERVER_VERSION = "0.0.1";

const identityProviderNameSchema = z
  .enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"])
  .describe("Identity Provider Type identifier");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-03-01)");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^\r\n]*$/)
  .describe('The entity state (Etag) version, or "*" for an unconditional operation');

const providerTypeSchema = z.enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"]);

const baseParametersSchema = z
  .object({
    type: providerTypeSchema.optional().describe("Identity Provider Type identifier"),
    allowedTenants: z
      .array(z.string().min(1).max(256))
      .max(32)
      .optional()
      .describe("List of Allowed Tenants when configuring Azure Active Directory login"),
    signupPolicyName: z.string().min(1).optional().describe("Signup Policy Name (AAD B2C only)"),
    signinPolicyName: z.string().min(1).optional().describe("Signin Policy Name (AAD B2C only)"),
    profileEditingPolicyName: z.string().min(1).optional().describe("Profile Editing Policy Name (AAD B2C only)"),
    passwordResetPolicyName: z.string().min(1).optional().describe("Password Reset Policy Name (AAD B2C only)"),
  })
  .strict();

const contractPropertiesSchema = baseParametersSchema
  .extend({
    clientId: z.string().min(1).describe("Client Id of the Application in the external Identity Provider"),
    clientSecret: z.string().min(1).describe("Client secret of the Application in the external Identity Provider"),
  })
  .strict()
  .describe("Identity Provider contract properties");

const contractSchema = z
  .object({
    id: z.string().optional().describe("Identifier of the identity provider"),
    properties: contractPropertiesSchema,
  })
  .strict()
  .describe("Identity Provider details");

const updateParametersSchema = baseParametersSchema
  .extend({
    clientId: z.string().min(1).optional().describe("Client Id of the Application in the external Identity Provider"),
    clientSecret: z
      .string()
      .min(1)
      .optional()
      .describe("Client secret of the Application in the external Identity Provider"),
  })
  .strict()
  .describe("Parameters supplied to the Update Identity Provider operation");

const listSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const entitySchema = z
  .object({
    identityProviderName: identityProviderNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ifMatchSchemaInput = z
  .object({
    identityProviderName: identityProviderNameSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    identityProviderName: identityProviderNameSchema,
    ifMatch: ifMatchSchema,
    body: updateParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const upsertSchema = z
  .object({
    identityProviderName: identityProviderNameSchema,
    body: contractSchema,
    apiVersion: apiVersionSchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "identity_provider_list",
      description: "Lists a collection of Identity Provider configured in the specified service instance.",
      method: "GET",
      path: COLLECTION_PATH_TEMPLATE,
      operationId: "IdentityProvider_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<IdentityProviderList> =>
          client.identityProviderList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "identity_provider_get",
      description: "Gets the configuration details of the identity Provider configured in specified service instance.",
      method: "GET",
      path: ENTITY_PATH_TEMPLATE,
      operationId: "IdentityProvider_Get",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<EntityTagResult<IdentityProviderContract>> =>
          client.identityProviderGet(
            { identityProviderName: parsed.identityProviderName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_create_or_update",
      description: "Creates or Updates the IdentityProvider configuration.",
      method: "PUT",
      path: ENTITY_PATH_TEMPLATE,
      operationId: "IdentityProvider_CreateOrUpdate",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(upsertSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderCreateOrUpdate(
            { identityProviderName: parsed.identityProviderName, body: parsed.body },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_update",
      description: "Updates an existing IdentityProvider configuration.",
      method: "PATCH",
      path: ENTITY_PATH_TEMPLATE,
      operationId: "IdentityProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.identityProviderUpdate(
            {
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "identity_provider_delete",
      description: "Deletes the specified identity provider configuration.",
      method: "DELETE",
      path: ENTITY_PATH_TEMPLATE,
      operationId: "IdentityProvider_Delete",
      inputSchema: ifMatchSchemaInput,
      handler: (input) =>
        run(ifMatchSchemaInput, input, async (parsed): Promise<{ deleted: true }> => {
          await client.identityProviderDelete(
            { identityProviderName: parsed.identityProviderName, ifMatch: parsed.ifMatch },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
