import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateCollection,
  type CertificateContract,
  type CertificateCreateOrUpdateParameters,
  type CertificateEntityTag,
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

/** Semantic MCP server exposing every operation of the certificate provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimcertificates-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const CERTIFICATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateId}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API used with the client request, e.g. 2018-01-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const certificateIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe("Identifier of the certificate entity, unique in the API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe(
    "ETag of the entity. Must match the current entity state from the GET response header, or be * for an unconditional operation"
  );

const listByServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "OData filter over id, subject, thumbprint (ge, le, eq, ne, gt, lt plus substringof, contains, startswith, endswith) and expirationDate (ge, le, eq, ne, gt, lt)"
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    certificateId: certificateIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getEntityTagSchema = getSchema;

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    certificateId: certificateIdSchema,
    ifMatch: ifMatchSchema.optional(),
    apiVersion: apiVersionSchema,
    properties: z
      .object({
        data: z
          .string()
          .min(1)
          .describe("Base 64 encoded certificate using the application/x-pkcs12 representation"),
        password: z.string().min(1).describe("Password for the certificate"),
      })
      .strict()
      .describe("Create or update certificate properties"),
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    certificateId: certificateIdSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
        "Lists a collection of all certificates in the specified API Management service instance " +
        `from GET ${CERTIFICATES_PATH}.`,
      method: "GET",
      path: CERTIFICATES_PATH,
      operationId: "Certificate_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<CertificateCollection> =>
          client.certificateListByService({
            subscriptionId: parsed.subscriptionId,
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
      name: "certificate_delete",
      description: `Deletes the specified certificate from DELETE ${CERTIFICATE_PATH}.`,
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<null> => {
          await client.certificateDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "certificate_get",
      description:
        "Gets the details of the certificate specified by its identifier " +
        `from GET ${CERTIFICATE_PATH}.`,
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<CertificateContract> =>
          client.certificateGet({
            subscriptionId: parsed.subscriptionId,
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
        "Gets the entity state (ETag) version of the certificate specified by its identifier " +
        `from HEAD ${CERTIFICATE_PATH}.`,
      method: "HEAD",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<CertificateEntityTag> =>
          client.certificateGetEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificate_create_or_update",
      description:
        "Creates or updates the certificate used for authentication with the backend " +
        `from PUT ${CERTIFICATE_PATH}.`,
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<CertificateContract> => {
          const body: CertificateCreateOrUpdateParameters = {
            properties: { data: parsed.properties.data, password: parsed.properties.password },
          };
          return client.certificateCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
            body,
          });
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

export type { ClientOptions };
