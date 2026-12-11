import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientSecretContract,
  type IdentityProviderContract,
  type IdentityProviderCreateContract,
  type IdentityProviderList,
  type IdentityProviderUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Identity Provider service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-5";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const IDENTITY_PROVIDERS_PATH = `${SERVICE_BASE}/identityProviders`;
const IDENTITY_PROVIDER_PATH = `${IDENTITY_PROVIDERS_PATH}/{identityProviderName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const identityProviderNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identity Provider name identifier, unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-09-01-preview)");

const filterSchema = z.string().optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const identityProviderFields = { ...serviceFields, identityProviderName: identityProviderNameSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const serviceListSchema = z.object({ ...serviceFields, ...listFields }).strict();
const identityProviderSchema = z.object(identityProviderFields).strict();
const identityProviderDeleteSchema = z
  .object({ ...identityProviderFields, ifMatch: ifMatchSchema })
  .strict();

const identityProviderTypeSchema = z.enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"]);

const identityProviderContractFields = {
  type: identityProviderTypeSchema.optional(),
  clientId: z.string().optional(),
  clientSecret: z.string().optional(),
  allowedTenants: z.array(z.string()).optional(),
  authority: z.string().optional(),
  signinTenant: z.string().optional(),
  passwordResetPolicyName: z.string().optional(),
  profileEditingPolicyName: z.string().optional(),
  signinPolicyName: z.string().optional(),
  signupPolicyName: z.string().optional(),
};

const identityProviderContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    ...identityProviderContractFields,
  })
  .strict();

const identityProviderUpdateSchema = z
  .object({ ...identityProviderFields, ifMatch: ifMatchSchema, body: identityProviderContractSchema })
  .strict();

const identityProviderCreateSchema = z
  .object({
    ...identityProviderFields,
    ifMatch: ifMatchSchema.optional(),
    body: identityProviderContractSchema,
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

function serviceArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function identityProviderArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  identityProviderName: string;
}): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  identityProviderName: string;
} {
  return { ...serviceArgs(parsed), identityProviderName: parsed.identityProviderName };
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

function toContract(body: z.infer<typeof identityProviderContractSchema>): IdentityProviderContract {
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "identity_provider_list_by_service",
      description:
        "Lists a collection of Identity Providers configured in the specified service instance: GET .../service/{serviceName}/identityProviders, with optional OData filter, top and skip.",
      method: "GET",
      path: IDENTITY_PROVIDERS_PATH,
      operationId: "IdentityProvider_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<IdentityProviderList> =>
          client.identityProviderListByService(serviceArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "identity_provider_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the identity provider specified by its identifier: HEAD .../identityProviders/{identityProviderName}.",
      method: "HEAD",
      path: IDENTITY_PROVIDER_PATH,
      operationId: "IdentityProvider_GetEntityTag",
      inputSchema: identityProviderSchema,
      handler: (input) =>
        run(identityProviderSchema, input, async (parsed): Promise<string> => {
          await client.identityProviderGetEntityTag(identityProviderArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return "200 OK: entity tag available";
        }),
    },
    {
      name: "identity_provider_get",
      description:
        "Gets the configuration details of the identity Provider configured in the specified service instance: GET .../identityProviders/{identityProviderName}.",
      method: "GET",
      path: IDENTITY_PROVIDER_PATH,
      operationId: "IdentityProvider_Get",
      inputSchema: identityProviderSchema,
      handler: (input) =>
        run(identityProviderSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderGet(identityProviderArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "identity_provider_create_or_update",
      description:
        "Creates or updates the IdentityProvider configuration: PUT .../identityProviders/{identityProviderName}. Optional If-Match header supported.",
      method: "PUT",
      path: IDENTITY_PROVIDER_PATH,
      operationId: "IdentityProvider_CreateOrUpdate",
      inputSchema: identityProviderCreateSchema,
      handler: (input) =>
        run(identityProviderCreateSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderCreateOrUpdate(
            identityProviderArgs(parsed),
            toContract(parsed.body) as IdentityProviderCreateContract,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_update",
      description:
        "Updates an existing IdentityProvider configuration: PATCH .../identityProviders/{identityProviderName}. Requires If-Match.",
      method: "PATCH",
      path: IDENTITY_PROVIDER_PATH,
      operationId: "IdentityProvider_Update",
      inputSchema: identityProviderUpdateSchema,
      handler: (input) =>
        run(identityProviderUpdateSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderUpdate(
            identityProviderArgs(parsed),
            toContract(parsed.body) as IdentityProviderUpdateParameters,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_delete",
      description:
        "Deletes the specified identity provider configuration: DELETE .../identityProviders/{identityProviderName}. Requires If-Match.",
      method: "DELETE",
      path: IDENTITY_PROVIDER_PATH,
      operationId: "IdentityProvider_Delete",
      inputSchema: identityProviderDeleteSchema,
      handler: (input) =>
        run(identityProviderDeleteSchema, input, async (parsed): Promise<string> => {
          await client.identityProviderDelete(identityProviderArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "200 OK: identity provider deleted";
        }),
    },
    {
      name: "identity_provider_list_secrets",
      description:
        "Gets the client secret details of the Identity Provider: POST .../identityProviders/{identityProviderName}/listSecrets.",
      method: "POST",
      path: `${IDENTITY_PROVIDER_PATH}/listSecrets`,
      operationId: "IdentityProvider_ListSecrets",
      inputSchema: identityProviderSchema,
      handler: (input) =>
        run(identityProviderSchema, input, async (parsed): Promise<ClientSecretContract> =>
          client.identityProviderListSecrets(identityProviderArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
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
