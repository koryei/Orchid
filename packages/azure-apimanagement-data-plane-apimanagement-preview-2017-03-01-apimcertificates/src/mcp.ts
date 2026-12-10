import { z } from "zod";
import { ApiManagementCertificatesClient, type ClientOptions } from "./client.js";

const CERTIFICATES_PATH = "/certificates";
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateId}`;

const certificateId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the certificate entity. Must be unique in the current API Management service instance.");

const ifMatchUpdate = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version of the certificate to update. A value of "*" can be used to apply the operation unconditionally.');

const ifMatchDelete = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version of the certificate to delete. A value of "*" can be used to apply the operation unconditionally.');

const certificateCreateOrUpdateParametersSchema = z
  .object({
    data: z.string().describe("Base 64 encoded certificate using the application/x-pkcs12 representation."),
    password: z.string().describe("Password for the Certificate."),
  })
  .strict()
  .describe("Parameters supplied to the CreateOrUpdate certificate operation.");

export const CertificateListInput = z
  .object({
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter on id, subject, thumbprint or expirationDate."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

export const CertificateGetInput = z.object({ certificateId }).strict();

export const CertificateCreateOrUpdateInput = z
  .object({
    certificateId,
    ifMatch: ifMatchUpdate.optional(),
    body: certificateCreateOrUpdateParametersSchema,
  })
  .strict();

export const CertificateDeleteInput = z.object({ certificateId, ifMatch: ifMatchDelete }).strict();

export interface SafeParseResult<T> {
  success: boolean;
  data?: T;
  error?: unknown;
}

export interface ZodSchemaLike<T> {
  safeParse(input: unknown): SafeParseResult<T>;
  parse(input: unknown): T;
}

export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: ZodSchemaLike<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new ApiManagementCertificatesClient(options);
  return [
    {
      name: "apim_certificates_list",
      description: "Lists a collection of all certificates in the specified API Management service instance.",
      method: "GET",
      path: CERTIFICATES_PATH,
      operationId: "Certificate_List",
      inputSchema: CertificateListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "apim_certificates_get",
      description: "Gets the details of the certificate specified by its identifier.",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Get",
      inputSchema: CertificateGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateGetInput.parse(input);
        return client.get(parsed.certificateId);
      },
    },
    {
      name: "apim_certificates_create_or_update",
      description: "Creates or updates the certificate being used for authentication with the backend.",
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_CreateOrUpdate",
      inputSchema: CertificateCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "apim_certificates_delete",
      description: "Deletes the specified certificate from the API Management service instance.",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Delete",
      inputSchema: CertificateDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
