import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateCollection,
  type CertificateContract,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the Certificate provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-31";
const SERVER_VERSION = "0.0.1";

const CERTIFICATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateId}`;
const CERTIFICATE_REFRESH_SECRET_PATH = `${CERTIFICATE_PATH}/refreshSecret`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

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

const certificateIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the certificate entity; must be unique in the API Management service");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; must match the current state from a GET or be '*' for unconditional update");

const optionalIfMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; not required when creating, required when updating");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter over name, subject, thumbprint and expirationDate");

const topSchema = z.number().int().min(1).optional().describe("Number of records to return");

const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const keyVaultSchema = z
  .object({
    secretIdentifier: z.string().min(1).optional().describe("KeyVault secret identifier URL"),
    lastStatus: z
      .object({
        code: z.string().optional(),
        message: z.string().optional(),
        timeStampUtc: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .optional();

const certificateParametersSchema = z
  .object({
    properties: z
      .object({
        data: z
          .string()
          .min(1)
          .describe("Base 64 encoded certificate using the application/x-pkcs12 representation"),
        password: z.string().min(1).describe("Password for the certificate"),
        keyVault: keyVaultSchema.describe("KeyVault location details of the certificate"),
      })
      .strict()
      .optional()
      .describe("Parameters supplied to the CreateOrUpdate certificate operation"),
  })
  .strict();

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-03-01-preview)");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: filterSchema,
    top: topSchema,
    skip: skipSchema,
    isKeyVaultRefreshFailed: z
      .boolean()
      .optional()
      .describe("When true, only certificates whose KeyVault refresh failed are returned"),
  })
  .strict();

const certificateSchema = z
  .object({
    ...scopeShape,
    certificateId: certificateIdSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    certificateId: certificateIdSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    certificateId: certificateIdSchema,
    ifMatch: optionalIfMatchSchema,
    parameters: certificateParametersSchema.describe("Create or Update parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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

type CertificateInput = z.infer<typeof certificateSchema>;

function scopeOf(parsed: CertificateInput) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    certificateId: parsed.certificateId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "certificate_list_by_service",
      description:
        "Lists a collection of all certificates in the specified API Management service instance (GET .../certificates).",
      method: "GET",
      path: CERTIFICATES_PATH,
      operationId: "Certificate_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed): Promise<CertificateCollection> =>
            client.certificateListByService(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                filter: parsed.filter,
                top: parsed.top,
                skip: parsed.skip,
                isKeyVaultRefreshFailed: parsed.isKeyVaultRefreshFailed,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "certificate_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the certificate specified by its identifier (HEAD .../certificates/{certificateId}).",
      method: "HEAD",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_GetEntityTag",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(
          certificateSchema,
          input,
          async (parsed): Promise<EntityTagResult> =>
            client.certificateGetEntityTag(scopeOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "certificate_get",
      description:
        "Gets the details of the certificate specified by its identifier (GET .../certificates/{certificateId}).",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Get",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(
          certificateSchema,
          input,
          async (parsed): Promise<CertificateContract> =>
            client.certificateGet(scopeOf(parsed), { apiVersion: parsed.apiVersion })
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
            client.certificateCreateOrUpdate(
              {
                ...scopeOf(parsed),
                ifMatch: parsed.ifMatch,
                parameters: parsed.parameters,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "certificate_delete",
      description: "Deletes the specified certificate (DELETE .../certificates/{certificateId}).",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.certificateDelete(
            {
              ...scopeOf(parsed),
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "certificate_refresh_secret",
      description:
        "Refreshes the certificate from KeyVault, used for backend authentication (POST .../certificates/{certificateId}/refreshSecret).",
      method: "POST",
      path: CERTIFICATE_REFRESH_SECRET_PATH,
      operationId: "Certificate_RefreshSecret",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(
          certificateSchema,
          input,
          async (parsed): Promise<CertificateContract> =>
            client.certificateRefreshSecret(scopeOf(parsed), { apiVersion: parsed.apiVersion })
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
