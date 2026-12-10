import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateContract,
  type CertificateCreateOrUpdateParameters,
  type CertificateList,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Certificates API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimcertificates-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const CERTIFICATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateId}`;
const API_VERSION = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-06-01-preview");

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion: API_VERSION,
};

const certificateId = z
  .string()
  .min(1)
  .max(80)
  .describe("Identifier of the certificate entity, unique in the service instance");

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter over name, subject, thumbprint or expirationDate"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z
  .object({
    ...scopeShape,
    certificateId,
  })
  .strict();

const getEntityTagSchema = z
  .object({
    ...scopeShape,
    certificateId,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    certificateId,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity, required when updating an existing certificate"),
    body: z
      .object({
        properties: z
          .object({
            data: z
              .string()
              .min(1)
              .describe("Base 64 encoded certificate in application/x-pkcs12 representation"),
            password: z.string().describe("Password for the certificate"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Create or update parameters"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    certificateId,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or * for an unconditional update"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "certificate_list_by_service",
      description:
        "Lists a collection of all certificates in the specified Azure API Management service instance (GET .../certificates).",
      method: "GET",
      path: CERTIFICATES_PATH,
      operationId: "Certificate_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed): Promise<CertificateList> =>
            client.certificateListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "certificate_get",
      description:
        "Gets the details of the certificate specified by its identifier (GET .../certificates/{certificateId}).",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<CertificateContract> =>
            client.certificateGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              certificateId: parsed.certificateId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "certificate_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the certificate specified by its identifier (HEAD .../certificates/{certificateId}).",
      method: "HEAD",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(
          getEntityTagSchema,
          input,
          async (parsed): Promise<{ etag: string | null }> => ({
            etag:
              (await client.certificateGetEntityTag({
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                certificateId: parsed.certificateId,
                apiVersion: parsed.apiVersion,
              })) ?? null,
          })
        ),
    },
    {
      name: "certificate_create_or_update",
      description:
        "Creates or updates the certificate used for authentication with the backend (PUT .../certificates/{certificateId}).",
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<CertificateContract> =>
            client.certificateCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              certificateId: parsed.certificateId,
              ifMatch: parsed.ifMatch,
              body: parsed.body as CertificateCreateOrUpdateParameters,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "certificate_delete",
      description:
        "Deletes a specific certificate (DELETE .../certificates/{certificateId}).",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.certificateDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          }),
        })),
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
