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

/** Semantic MCP server exposing every operation of the workspace certificates service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-30";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const WORKSPACE_BASE = `${SERVICE_BASE}/workspaces/{workspaceId}`;

const CERTIFICATES_BASE = `${WORKSPACE_BASE}/certificates`;

const CERTIFICATE_BASE = `${CERTIFICATES_BASE}/{certificateId}`;

const CERTIFICATE_REFRESH_SECRET = `${CERTIFICATE_BASE}/refreshSecret`;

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

const workspaceIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Workspace identifier, unique in the API Management service instance");

const certificateIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the certificate entity, unique in the workspace");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe('Entity state (Etag) version. "*" applies the operation unconditionally');

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-09-01-preview)");

const workspaceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  workspaceId: workspaceIdSchema,
  apiVersion: apiVersionSchema,
};

const certificateFields = {
  ...workspaceFields,
  certificateId: certificateIdSchema,
};

const keyVaultCreateSchema = z
  .object({
    secretIdentifier: z.string().min(1).optional().describe("Secret identifier of the KeyVault secret"),
    identityClientId: z
      .string()
      .min(1)
      .optional()
      .describe("Client id of the identity used to access the KeyVault"),
  })
  .strict();

const certificatePropertiesSchema = z
  .object({
    data: z
      .string()
      .min(1)
      .optional()
      .describe("Base 64 encoded certificate using the application/x-pkcs12 representation"),
    password: z.string().min(1).optional().describe("Password for the certificate"),
    keyVault: keyVaultCreateSchema.optional().describe("KeyVault location details of the certificate"),
  })
  .strict();

const listSchema = z
  .object({
    ...workspaceFields,
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter. Fields: name, subject, thumbprint, expirationDate with ge, le, eq, ne, gt, lt operators"
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    isKeyVaultRefreshFailed: z
      .boolean()
      .optional()
      .describe("When true, only certificates whose KeyVault refresh failed are returned"),
  })
  .strict();

const certificateSchema = z.object({ ...certificateFields }).strict();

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
    properties: certificatePropertiesSchema.describe("Properties of the certificate"),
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
      name: "workspace_certificate_list_by_workspace",
      description:
        "Lists a collection of all certificates in the specified workspace from GET .../workspaces/{workspaceId}/certificates, with OData filtering and paging.",
      method: "GET",
      path: CERTIFICATES_BASE,
      operationId: "WorkspaceCertificate_ListByWorkspace",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<CertificateCollection> =>
          client.workspaceCertificateListByWorkspace(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              workspaceId: parsed.workspaceId,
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
      name: "workspace_certificate_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the certificate via HEAD .../certificates/{certificateId}.",
      method: "HEAD",
      path: CERTIFICATE_BASE,
      operationId: "WorkspaceCertificate_GetEntityTag",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed) =>
          client.workspaceCertificateGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              workspaceId: parsed.workspaceId,
              certificateId: parsed.certificateId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "workspace_certificate_get",
      description:
        "Gets the details of the certificate specified by its identifier from GET .../certificates/{certificateId}.",
      method: "GET",
      path: CERTIFICATE_BASE,
      operationId: "WorkspaceCertificate_Get",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<CertificateContract> =>
          client.workspaceCertificateGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              workspaceId: parsed.workspaceId,
              certificateId: parsed.certificateId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "workspace_certificate_create_or_update",
      description:
        "Creates or updates the certificate used for authentication with the backend via PUT .../certificates/{certificateId} with base64 PKCS#12 data or KeyVault details.",
      method: "PUT",
      path: CERTIFICATE_BASE,
      operationId: "WorkspaceCertificate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<CertificateContract> =>
          client.workspaceCertificateCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              workspaceId: parsed.workspaceId,
              certificateId: parsed.certificateId,
              ifMatch: parsed.ifMatch,
              body: { properties: parsed.properties },
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "workspace_certificate_delete",
      description:
        "Deletes a specific certificate from DELETE .../certificates/{certificateId}. Requires the If-Match entity state version header.",
      method: "DELETE",
      path: CERTIFICATE_BASE,
      operationId: "WorkspaceCertificate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.workspaceCertificateDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              workspaceId: parsed.workspaceId,
              certificateId: parsed.certificateId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "workspace_certificate_refresh_secret",
      description:
        "From KeyVault, refreshes the certificate being used for authentication with the backend via POST .../certificates/{certificateId}/refreshSecret.",
      method: "POST",
      path: CERTIFICATE_REFRESH_SECRET,
      operationId: "WorkspaceCertificate_RefreshSecret",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<CertificateContract> =>
          client.workspaceCertificateRefreshSecret(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              workspaceId: parsed.workspaceId,
              certificateId: parsed.certificateId,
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
