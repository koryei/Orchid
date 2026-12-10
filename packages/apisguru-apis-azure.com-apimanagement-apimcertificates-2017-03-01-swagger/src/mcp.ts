import { z } from "zod";
import { ApiManagementCertificatesClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const certificateId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the certificate entity. Must be unique in the current API Management service instance.");
const ifMatch = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version of the certificate. A value of "*" applies the operation unconditionally.');

const certificateCreateOrUpdatePropertiesSchema = z
  .object({
    data: z.string().describe("Base 64 encoded certificate using the application/x-pkcs12 representation."),
    password: z.string().describe("Password for the Certificate."),
  })
  .strict();

const certificateCreateOrUpdateParametersSchema = z
  .object({
    properties: certificateCreateOrUpdatePropertiesSchema.optional().describe("Certificate create or update details."),
  })
  .strict();

const scope = { subscriptionId, resourceGroupName, serviceName };
const certificateScope = { ...scope, certificateId };

export const CertificateListByServiceInput = z
  .object({
    ...scope,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter on id, subject, thumbprint or expirationDate."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

export const CertificateDeleteInput = z
  .object({ ...certificateScope, ifMatch })
  .strict();

export const CertificateGetInput = z.object(certificateScope).strict();

export const CertificateGetEntityTagInput = z.object(certificateScope).strict();

export const CertificateCreateOrUpdateInput = z
  .object({
    ...certificateScope,
    ifMatch: ifMatch.optional(),
    body: certificateCreateOrUpdateParametersSchema.describe("Create or Update parameters."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const CERTIFICATES_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_BASE = `${CERTIFICATES_BASE}/{certificateId}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApiManagementCertificatesClient(options);
  return [
    {
      name: "apim_certificates_list_by_service",
      description: "Lists a collection of all certificates in the specified API Management service instance.",
      method: "GET",
      path: CERTIFICATES_BASE,
      operationId: "Certificate_ListByService",
      inputSchema: CertificateListByServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateListByServiceInput.parse(input);
        return client.listByService(parsed);
      },
    },
    {
      name: "apim_certificates_delete",
      description: "Deletes a specific certificate from the API Management service.",
      method: "DELETE",
      path: CERTIFICATE_BASE,
      operationId: "Certificate_Delete",
      inputSchema: CertificateDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "apim_certificates_get",
      description: "Gets the details of the certificate specified by its identifier.",
      method: "GET",
      path: CERTIFICATE_BASE,
      operationId: "Certificate_Get",
      inputSchema: CertificateGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "apim_certificates_get_entity_tag",
      description: "Gets the entity state (Etag) version of the certificate specified by its identifier.",
      method: "HEAD",
      path: CERTIFICATE_BASE,
      operationId: "Certificate_GetEntityTag",
      inputSchema: CertificateGetEntityTagInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateGetEntityTagInput.parse(input);
        return client.getEntityTag(parsed);
      },
    },
    {
      name: "apim_certificates_create_or_update",
      description: "Creates or updates the certificate being used for authentication with the backend.",
      method: "PUT",
      path: CERTIFICATE_BASE,
      operationId: "Certificate_CreateOrUpdate",
      inputSchema: CertificateCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
