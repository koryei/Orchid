/**
 * Semantic MCP server for the Azure API Management certificate plane.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ApiManagementCertificateClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  createClient,
  type CertificateCreateOrUpdateParameters,
  type CertificateParams,
  type ResourceParams,
} from "./client.js";

export interface McpToolContext {
  client?: ApiManagementCertificateClient;
}

export interface McpTool<TInput extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: TInput;
  handler: (input: unknown, ctx?: McpToolContext) => Promise<unknown>;
}

const resourceShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const certificateShape = {
  ...resourceShape,
  certificateId: z.string().min(1).describe("Certificate entity identifier"),
};

const listSchema = z.object({
  ...resourceShape,
  filter: z.string().optional().describe("OData filter over name, subject, thumbprint, expirationDate"),
  top: z.number().int().positive().optional().describe("Maximum number of entries to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
  isKeyVaultRefreshFailed: z.boolean().optional().describe("Return only certificates whose Key Vault refresh failed"),
});

const certificateSchema = z.object(certificateShape);

const createOrUpdateSchema = z.object({
  ...certificateShape,
  data: z.string().optional().describe("Base64 encoded certificate payload"),
  password: z.string().optional().describe("Certificate password"),
  keyVault: z.record(z.string(), z.unknown()).optional().describe("Key Vault reference for the certificate"),
  ifMatch: z.string().optional().describe("ETag for optimistic concurrency"),
});

const deleteSchema = z.object({
  ...certificateShape,
  ifMatch: z.string().min(1).describe("ETag of the certificate entity to delete"),
});

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const ITEM_PATH = `${LIST_PATH}/{certificateId}`;

let cachedClient: ApiManagementCertificateClient | null = null;

function envValue(key: string): string | undefined {
  const env: Record<string, string | undefined> = typeof process === "undefined" ? {} : process.env;
  const value = env[key];
  return value && value.length > 0 ? value : undefined;
}

/** Lazily builds the default client from environment configuration. */
export function getDefaultClient(): ApiManagementCertificateClient {
  if (!cachedClient) {
    cachedClient = createClient({
      baseUrl: envValue("AZURE_MANAGEMENT_BASE_URL") ?? DEFAULT_BASE_URL,
      accessToken: envValue("AZURE_ACCESS_TOKEN"),
      apiVersion: envValue("AZURE_API_VERSION") ?? DEFAULT_API_VERSION,
    });
  }
  return cachedClient;
}

/** Drops the cached default client (useful after configuration changes). */
export function resetDefaultClient(): void {
  cachedClient = null;
}

function resolveClient(ctx?: McpToolContext): ApiManagementCertificateClient {
  return ctx?.client ?? getDefaultClient();
}

function toResourceParams(input: z.infer<typeof listSchema>): ResourceParams {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

function toCertificateParams(input: z.infer<typeof certificateSchema>): CertificateParams {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
    certificateId: input.certificateId,
  };
}

export const MCP_TOOLS: McpTool[] = [
  {
    name: "certificate_list_by_service",
    description: "Lists a collection of all certificates in the specified API Management service instance.",
    method: "GET",
    path: LIST_PATH,
    inputSchema: listSchema,
    handler: async (input, ctx) => {
      const parsed = listSchema.parse(input);
      return resolveClient(ctx).listByService(toResourceParams(parsed), {
        filter: parsed.filter,
        top: parsed.top,
        skip: parsed.skip,
        isKeyVaultRefreshFailed: parsed.isKeyVaultRefreshFailed,
      });
    },
  },
  {
    name: "certificate_get_entity_tag",
    description: "Gets the entity state (ETag) version of a certificate specified by its identifier.",
    method: "HEAD",
    path: ITEM_PATH,
    inputSchema: certificateSchema,
    handler: async (input, ctx) => {
      const parsed = certificateSchema.parse(input);
      return resolveClient(ctx).getEntityTag(toCertificateParams(parsed));
    },
  },
  {
    name: "certificate_get",
    description: "Gets the details of the certificate specified by its identifier.",
    method: "GET",
    path: ITEM_PATH,
    inputSchema: certificateSchema,
    handler: async (input, ctx) => {
      const parsed = certificateSchema.parse(input);
      return resolveClient(ctx).get(toCertificateParams(parsed));
    },
  },
  {
    name: "certificate_create_or_update",
    description: "Creates or updates the certificate used for authentication with the backend.",
    method: "PUT",
    path: ITEM_PATH,
    inputSchema: createOrUpdateSchema,
    handler: async (input, ctx) => {
      const parsed = createOrUpdateSchema.parse(input);
      const body: CertificateCreateOrUpdateParameters = {
        properties: { data: parsed.data, password: parsed.password, keyVault: parsed.keyVault },
      };
      return resolveClient(ctx).createOrUpdate(toCertificateParams(parsed), body, parsed.ifMatch);
    },
  },
  {
    name: "certificate_delete",
    description: "Deletes a specific certificate from the API Management service.",
    method: "DELETE",
    path: ITEM_PATH,
    inputSchema: deleteSchema,
    handler: async (input, ctx) => {
      const parsed = deleteSchema.parse(input);
      return resolveClient(ctx).delete(toCertificateParams(parsed), parsed.ifMatch);
    },
  },
  {
    name: "certificate_refresh_secret",
    description: "Refreshes the certificate secret from Key Vault for backend mutual authentication.",
    method: "POST",
    path: `${ITEM_PATH}/refreshSecret`,
    inputSchema: certificateSchema,
    handler: async (input, ctx) => {
      const parsed = certificateSchema.parse(input);
      return resolveClient(ctx).refreshSecret(toCertificateParams(parsed));
    },
  },
];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name with schema validation. */
export async function callTool(name: string, input: unknown, ctx?: McpToolContext): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) throw new Error(`unknown MCP tool: ${name}`);
  return tool.handler(input, ctx);
}

export { ApiManagementCertificateClient };
