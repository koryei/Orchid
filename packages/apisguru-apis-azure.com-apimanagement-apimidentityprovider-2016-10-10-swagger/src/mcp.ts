import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Identity Provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimidentityprovider-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const identityProviderNameSchema = z
  .enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"])
  .describe("Identity Provider Type identifier.");
const ifMatchSchema = z
  .string()
  .min(1)
  .describe(
    'The entity state (Etag) version of the identity provider. A value of "*" can be used for If-Match to unconditionally apply the operation.'
  );
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const serviceShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const identityProviderShape = {
  ...serviceShape,
  identityProviderName: identityProviderNameSchema,
};

const identityProviderContractSchema = z
  .object({
    allowedTenants: z
      .array(z.string())
      .max(32)
      .optional()
      .describe("List of Allowed Tenants when configuring Azure Active Directory login."),
    clientId: z.string().min(1).describe("Client Id of the Application in the external Identity Provider."),
    clientSecret: z
      .string()
      .min(1)
      .describe("Client secret of the Application in external Identity Provider."),
    type: identityProviderNameSchema.optional(),
  })
  .strict();

const identityProviderUpdateSchema = z
  .object({
    allowedTenants: z
      .array(z.string())
      .max(32)
      .optional()
      .describe("List of Allowed Tenants when configuring Azure Active Directory login."),
    clientId: z.string().min(1).optional().describe("Client Id of the Application in the external Identity Provider."),
    clientSecret: z
      .string()
      .min(1)
      .optional()
      .describe("Client secret of the Application in external Identity Provider."),
  })
  .strict();

const listSchema = z.object(serviceShape).strict();
const getSchema = z.object(identityProviderShape).strict();
const deleteSchema = z.object({ ...identityProviderShape, ifMatch: ifMatchSchema }).strict();
const updateSchema = z
  .object({ ...identityProviderShape, ifMatch: ifMatchSchema, parameters: identityProviderUpdateSchema })
  .strict();
const createOrUpdateSchema = z
  .object({ ...identityProviderShape, parameters: identityProviderContractSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: JSON.stringify({ ok: true }) }] };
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_identity_providers_list_by_service",
      description:
        "Lists a collection of Identity Providers configured in the specified Azure API Management service instance.",
      ...endpoint("IdentityProviders_ListByService"),
      operationId: "IdentityProviders_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<IdentityProviderList> =>
          client.listIdentityProviders(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_identity_providers_delete",
      description: "Deletes the specified identity provider configuration.",
      ...endpoint("IdentityProviders_Delete"),
      operationId: "IdentityProviders_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deleteIdentityProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_management_identity_providers_get",
      description:
        "Gets the configuration details of the identity Provider configured in the specified service instance.",
      ...endpoint("IdentityProviders_Get"),
      operationId: "IdentityProviders_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getIdentityProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_identity_providers_update",
      description: "Updates an existing IdentityProvider configuration.",
      ...endpoint("IdentityProviders_Update"),
      operationId: "IdentityProviders_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          await client.updateIdentityProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
              parameters: parsed.parameters,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_management_identity_providers_create_or_update",
      description: "Creates or updates the IdentityProvider configuration.",
      ...endpoint("IdentityProviders_CreateOrUpdate"),
      operationId: "IdentityProviders_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) => {
          const parameters: IdentityProviderContract = parsed.parameters;
          await client.createOrUpdateIdentityProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              parameters,
            },
            { apiVersion: parsed.apiVersion }
          );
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

export type { ClientOptions, IdentityProviderContract, IdentityProviderList };
