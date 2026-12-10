/**
 * Semantic MCP server for the Azure API Management certificate API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to
 * {@link ApiManagementCertificateClient}.
 */
import { z } from "zod";
import {
  ApiManagementCertificateClient,
  type CertificateCollection,
  type CertificateContract,
  type CertificateCreateOrUpdateParameters,
  type ClientConfig,
  type EntityTag,
} from "./client.js";

const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the API Management service instance.");
const certificateId = z
  .string()
  .min(1)
  .max(80)
  .describe("Identifier of the certificate entity, unique within the service instance.");

const serviceShape = { resourceGroupName, serviceName };

const certificateCreateOrUpdateSchema: z.ZodType<CertificateCreateOrUpdateParameters> = z
  .object({
    properties: z
      .object({
        data: z.string().min(1).describe("Base64 encoded certificate data."),
        password: z.string().optional().describe("Password for the certificate."),
      })
      .strict()
      .describe("Certificate create or update properties."),
  })
  .strict()
  .describe("Create or Update parameters.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementCertificateClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface ServiceInput {
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface CertificateInput extends ServiceInput {
  readonly certificateId: string;
}

interface ListInput extends ServiceInput {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

interface CreateOrUpdateInput extends CertificateInput {
  readonly parameters: CertificateCreateOrUpdateParameters;
  readonly ifMatch?: string;
}

interface DeleteInput extends CertificateInput {
  readonly ifMatch: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates`;
const CERTIFICATE_ID_PATH = `${CERTIFICATE_PATH}/{certificateId}`;

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apim_Certificate_ListByService",
    description: "Lists a collection of all certificates in the specified service instance.",
    method: "GET",
    path: CERTIFICATE_PATH,
    operationId: "Certificate_ListByService",
    inputSchema: z
      .object({
        ...serviceShape,
        filter: z
          .string()
          .optional()
          .describe("OData filter on name, subject, thumbprint or expirationDate."),
        top: z.number().int().positive().describe("Number of records to return.").optional(),
        skip: z.number().int().nonnegative().describe("Number of records to skip.").optional(),
      })
      .strict(),
    handler: (input: ListInput, { client }): Promise<CertificateCollection> =>
      client.listByService(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        { filter: input.filter, top: input.top, skip: input.skip }
      ),
  }),
  defineTool({
    name: "apim_Certificate_GetEntityTag",
    description: "Gets the entity state (Etag) version of the certificate specified by its identifier.",
    method: "HEAD",
    path: CERTIFICATE_ID_PATH,
    operationId: "Certificate_GetEntityTag",
    inputSchema: z.object({ ...serviceShape, certificateId }).strict(),
    handler: (input: CertificateInput, { client }): Promise<EntityTag> =>
      client.getEntityTag(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.certificateId
      ),
  }),
  defineTool({
    name: "apim_Certificate_Get",
    description: "Gets the details of the certificate specified by its identifier.",
    method: "GET",
    path: CERTIFICATE_ID_PATH,
    operationId: "Certificate_Get",
    inputSchema: z.object({ ...serviceShape, certificateId }).strict(),
    handler: (input: CertificateInput, { client }): Promise<CertificateContract> =>
      client.get({ resourceGroupName: input.resourceGroupName, serviceName: input.serviceName }, input.certificateId),
  }),
  defineTool({
    name: "apim_Certificate_CreateOrUpdate",
    description: "Creates or updates the certificate being used for authentication with the backend.",
    method: "PUT",
    path: CERTIFICATE_ID_PATH,
    operationId: "Certificate_CreateOrUpdate",
    inputSchema: z
      .object({
        ...serviceShape,
        certificateId,
        parameters: certificateCreateOrUpdateSchema,
        ifMatch: z.string().optional().describe("ETag of the entity for optimistic concurrency."),
      })
      .strict(),
    handler: (input: CreateOrUpdateInput, { client }): Promise<CertificateContract> =>
      client.createOrUpdate(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.certificateId,
        input.parameters,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "apim_Certificate_Delete",
    description: "Deletes specific certificate.",
    method: "DELETE",
    path: CERTIFICATE_ID_PATH,
    operationId: "Certificate_Delete",
    inputSchema: z
      .object({
        ...serviceShape,
        certificateId,
        ifMatch: z.string().min(1).describe("ETag of the entity. Required for delete."),
      })
      .strict(),
    handler: async (input: DeleteInput, { client }): Promise<void> => {
      await client.delete(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.certificateId,
        input.ifMatch
      );
    },
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementCertificateClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
