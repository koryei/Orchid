/**
 * Semantic MCP server tools for the Azure API Management certificate
 * preview API (2021-01-01-preview). Each tool exposes a strict Zod input
 * schema and an executable handler backed by the zero-dependency SDK.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  type CertificateCollection,
  type CertificateContract,
  type ClientOptions,
} from "./client";

export const certificateContractPropertiesSchema = z.object({
  subject: z.string().optional(),
  thumbprint: z.string().optional(),
  expirationDate: z.string().optional(),
  keyVault: z
    .object({
      secretIdentifier: z.string().optional(),
      identityClientId: z.string().optional(),
    })
    .strict()
    .optional(),
});

export const certificateContractSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: certificateContractPropertiesSchema.optional(),
});

export const certificateCollectionSchema = z.object({
  value: z.array(certificateContractSchema),
  nextLink: z.string().optional(),
  count: z.number().optional(),
});

export const certificateCreateOrUpdateParametersSchema = z.object({
  properties: z.object({
    data: z.string(),
    password: z.string().optional(),
    keyVault: z
      .object({
        secretIdentifier: z.string().optional(),
        identityClientId: z.string().optional(),
      })
      .strict()
      .optional(),
  }),
});

export interface McpToolSchema {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: Record<string, unknown>) => Promise<McpToolResult>;
}

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

const CERTIFICATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateId}`;
const CERTIFICATE_REFRESH_PATH = `${CERTIFICATE_PATH}/refreshSecret`;

const serviceFields = {
  subscriptionId: z.string().min(1),
  resourceGroupName: z.string().min(1),
  serviceName: z.string().min(1),
  certificateId: z.string().min(1),
};

const connectionFields = {
  subscriptionId: z.string().min(1),
  resourceGroupName: z.string().min(1),
  serviceName: z.string().min(1),
  baseUrl: z.string().url().optional(),
  token: z.string().optional(),
};

function clientFrom(input: Record<string, unknown>): ApiManagementClient {
  const options: ClientOptions = {
    subscriptionId: String(input.subscriptionId),
    resourceGroupName: String(input.resourceGroupName),
    serviceName: String(input.serviceName),
  };
  if (typeof input.baseUrl === "string") options.baseUrl = input.baseUrl;
  if (typeof input.token === "string") options.token = input.token;
  return new ApiManagementClient(options);
}

function textResult(value: unknown): McpToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value ?? null) }] };
}

export const MCP_TOOLS: McpToolSchema[] = [
  {
    name: "certificate_list_by_service",
    description: "Lists a collection of all certificates in the specified API Management service instance.",
    method: "GET",
    path: CERTIFICATES_PATH,
    inputSchema: z
      .object({
        ...connectionFields,
        filter: z.string().optional(),
        top: z.number().int().positive().optional(),
        skip: z.number().int().nonnegative().optional(),
        isKeyVaultRefreshFailed: z.boolean().optional(),
      })
      .strict(),
    handler: async (input) => {
      const client = clientFrom(input);
      const result = await client.listCertificates({
        filter: typeof input.filter === "string" ? input.filter : undefined,
        top: typeof input.top === "number" ? input.top : undefined,
        skip: typeof input.skip === "number" ? input.skip : undefined,
        isKeyVaultRefreshFailed:
          typeof input.isKeyVaultRefreshFailed === "boolean" ? input.isKeyVaultRefreshFailed : undefined,
      });
      const collection: CertificateCollection = result.data;
      return textResult(collection);
    },
  },
  {
    name: "certificate_get_entity_tag",
    description: "Gets the entity state (Etag) version of the certificate specified by its identifier.",
    method: "HEAD",
    path: CERTIFICATE_PATH,
    inputSchema: z.object({ ...connectionFields, ...serviceFields }).strict(),
    handler: async (input) => {
      const client = clientFrom(input);
      const result = await client.getCertificateEntityTag(String(input.certificateId));
      return textResult({ status: result.status, etag: result.etag ?? null });
    },
  },
  {
    name: "certificate_get",
    description: "Gets the details of the certificate specified by its identifier.",
    method: "GET",
    path: CERTIFICATE_PATH,
    inputSchema: z.object({ ...connectionFields, ...serviceFields }).strict(),
    handler: async (input) => {
      const client = clientFrom(input);
      const result = await client.getCertificate(String(input.certificateId));
      const certificate: CertificateContract = result.data;
      return textResult(certificate);
    },
  },
  {
    name: "certificate_create_or_update",
    description: "Creates or updates the certificate being used for authentication with the backend.",
    method: "PUT",
    path: CERTIFICATE_PATH,
    inputSchema: z
      .object({
        ...connectionFields,
        ...serviceFields,
        ifMatch: z.string().optional(),
        parameters: certificateCreateOrUpdateParametersSchema,
      })
      .strict(),
    handler: async (input) => {
      const client = clientFrom(input);
      const parameters = certificateCreateOrUpdateParametersSchema.parse(input.parameters);
      const result = await client.createOrUpdateCertificate(
        String(input.certificateId),
        parameters,
        typeof input.ifMatch === "string" ? input.ifMatch : undefined
      );
      return textResult({ status: result.status, etag: result.etag ?? null, certificate: result.data });
    },
  },
  {
    name: "certificate_delete",
    description: "Deletes the certificate specified by its identifier.",
    method: "DELETE",
    path: CERTIFICATE_PATH,
    inputSchema: z
      .object({
        ...connectionFields,
        ...serviceFields,
        ifMatch: z.string().min(1),
      })
      .strict(),
    handler: async (input) => {
      const client = clientFrom(input);
      const result = await client.deleteCertificate(String(input.certificateId), String(input.ifMatch));
      return textResult({ status: result.status, deleted: true });
    },
  },
  {
    name: "certificate_refresh_secret",
    description: "Refreshes from KeyVault the certificate being used for authentication with the backend.",
    method: "POST",
    path: CERTIFICATE_REFRESH_PATH,
    inputSchema: z.object({ ...connectionFields, ...serviceFields }).strict(),
    handler: async (input) => {
      const client = clientFrom(input);
      const result = await client.refreshCertificateSecret(String(input.certificateId));
      const certificate: CertificateContract = result.data;
      return textResult({ status: result.status, etag: result.etag ?? null, certificate });
    },
  },
];

export function findTool(name: string): McpToolSchema | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: Record<string, unknown>): Promise<McpToolResult> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.parse(input) as Record<string, unknown>;
  return tool.handler(parsed);
}

export const mcpServer = {
  name: "azure-apimanagement-certificates",
  version: "2021-01-01-preview",
  tools: MCP_TOOLS,
  callTool,
};
