import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateCollection,
  type CertificateContract,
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

/** Semantic MCP server exposing every operation of the certificates service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimcertificates-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const CERTIFICATES_BASE = `${SERVICE_BASE}/certificates`;

const CERTIFICATE_BASE = `${CERTIFICATES_BASE}/{certificateId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const certificateIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the certificate entity, unique in the API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe('Entity state (Etag) version. "*" applies the operation unconditionally');

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const certificateFields = {
  ...serviceFields,
  certificateId: certificateIdSchema,
};

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter. Fields: id, subject, thumbprint, expirationDate with ge, le, eq, ne, gt, lt operators"
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object(certificateFields).strict();

const deleteSchema = z
  .object({
    ...certificateFields,
    ifMatch: ifMatchSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...certificateFields,
    ifMatch: ifMatchSchema.optional(),
    data: z
      .string()
      .min(1)
      .describe("Base 64 encoded certificate using the application/x-pkcs12 representation"),
    password: z.string().min(1).describe("Password for the certificate"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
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
      name: "certificates_list_by_service",
      description:
        "Lists a collection of all certificates in the specified API Management service instance from GET .../service/{serviceName}/certificates, with OData filtering and paging.",
      method: "GET",
      path: CERTIFICATES_BASE,
      operationId: "Certificates_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<CertificateCollection> =>
          client.certificatesListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "certificates_delete",
      description:
        "Deletes a specific certificate from DELETE .../certificates/{certificateId}. Requires the If-Match entity state version header.",
      method: "DELETE",
      path: CERTIFICATE_BASE,
      operationId: "Certificates_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.certificatesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              certificateId: parsed.certificateId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "certificates_get",
      description:
        "Gets the details of the certificate specified by its identifier from GET .../certificates/{certificateId}.",
      method: "GET",
      path: CERTIFICATE_BASE,
      operationId: "Certificates_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<CertificateContract> =>
          client.certificatesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              certificateId: parsed.certificateId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "certificates_create_or_update",
      description:
        "Creates or updates the certificate used for authentication with the backend via PUT .../certificates/{certificateId} with base64 PKCS#12 data and its password.",
      method: "PUT",
      path: CERTIFICATE_BASE,
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<void> =>
          client.certificatesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              certificateId: parsed.certificateId,
              ifMatch: parsed.ifMatch,
              body: { data: parsed.data, password: parsed.password },
            },
            { apiVersion: parsed.apiVersion }
          )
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

export type { ClientOptions };
