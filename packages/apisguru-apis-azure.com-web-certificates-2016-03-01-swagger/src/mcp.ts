import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Certificate,
  type CertificateCollection,
  type CertificatePatchResource,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Web Certificates API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-certificates-2016-03-01-swagger";
const SERVER_VERSION = "2016-03-01";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID (GUID-formatted string).");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");
const certificateName = z.string().min(1).describe("Name of the certificate.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version override, defaults to 2016-03-01.");

const subscriptionScope = z.object({ subscriptionId, apiVersion }).strict();

const resourceGroupScope = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const certificateScope = z
  .object({ subscriptionId, resourceGroupName, name: certificateName, apiVersion })
  .strict();

const hostingEnvironmentProfileSchema = z
  .object({
    id: z.string().optional().describe("Resource ID of the App Service Environment."),
    name: z.string().optional().describe("Name of the App Service Environment."),
    type: z.string().optional().describe("Resource type of the App Service Environment."),
  })
  .strict();

const certificatePropertiesSchema = z
  .object({
    cerBlob: z.string().optional().describe("Raw bytes of .cer file."),
    expirationDate: z.string().optional().describe("Certificate expiration date."),
    friendlyName: z.string().optional().describe("Friendly name of the certificate."),
    geoRegion: z.string().optional().describe("Region of the certificate."),
    hostNames: z.array(z.string()).optional().describe("Host names the certificate applies to."),
    hostingEnvironmentProfile: hostingEnvironmentProfileSchema.optional(),
    issueDate: z.string().optional().describe("Certificate issue Date."),
    issuer: z.string().optional().describe("Certificate issuer."),
    keyVaultId: z.string().optional().describe("Key Vault Csm resource Id."),
    keyVaultSecretName: z.string().optional().describe("Key Vault secret name."),
    keyVaultSecretStatus: z.string().optional().describe("Status of the Key Vault secret."),
    password: z.string().optional().describe("Certificate password."),
    pfxBlob: z.string().optional().describe("Pfx blob."),
    publicKeyHash: z.string().optional().describe("Public key hash."),
    selfLink: z.string().optional().describe("Self link."),
    serverFarmId: z.string().optional().describe("Resource ID of the associated App Service plan."),
    siteName: z.string().optional().describe("App name."),
    subjectName: z.string().optional().describe("Subject name of the certificate."),
    thumbprint: z.string().optional().describe("Certificate thumbprint."),
    valid: z.boolean().optional().describe("Is the certificate valid."),
  })
  .strict();

const certificateSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    kind: z.string().optional().describe("Kind of resource."),
    location: z.string().min(1).describe("Resource Location."),
    name: z.string().optional().describe("Resource Name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    properties: certificatePropertiesSchema.optional(),
  })
  .strict();

const certificatePatchSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    kind: z.string().optional().describe("Kind of resource."),
    name: z.string().optional().describe("Resource Name."),
    type: z.string().optional().describe("Resource type."),
    properties: certificatePropertiesSchema.optional(),
  })
  .strict();

const getScope = certificateScope;
const deleteScope = certificateScope;
const updateScope = z
  .object({
    subscriptionId,
    resourceGroupName,
    name: certificateName,
    certificate: certificatePatchSchema.describe("Details of certificate, if it exists already."),
    apiVersion,
  })
  .strict();
const createScope = z
  .object({
    subscriptionId,
    resourceGroupName,
    name: certificateName,
    certificate: certificateSchema.describe("Details of certificate, if it exists already."),
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "certificates_list",
      description: "Get all certificates for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates",
      operationId: "Certificates_List",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, async (parsed): Promise<CertificateCollection> =>
          client.listCertificates(parsed)
        ),
    },
    {
      name: "certificates_list_by_resource_group",
      description: "Get all certificates in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates",
      operationId: "Certificates_ListByResourceGroup",
      inputSchema: resourceGroupScope,
      handler: (input) =>
        run(resourceGroupScope, input, async (parsed): Promise<CertificateCollection> =>
          client.listCertificatesByResourceGroup(parsed)
        ),
    },
    {
      name: "certificates_delete",
      description: "Delete a certificate.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      operationId: "Certificates_Delete",
      inputSchema: deleteScope,
      handler: (input) =>
        run(deleteScope, input, async (parsed): Promise<null> => {
          await client.deleteCertificate(parsed);
          return null;
        }),
    },
    {
      name: "certificates_get",
      description: "Get a certificate.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      operationId: "Certificates_Get",
      inputSchema: getScope,
      handler: (input) =>
        run(getScope, input, async (parsed): Promise<Certificate> => client.getCertificate(parsed)),
    },
    {
      name: "certificates_update",
      description: "Create or update a certificate using a patch resource body.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      operationId: "Certificates_Update",
      inputSchema: updateScope,
      handler: (input) =>
        run(updateScope, input, async (parsed): Promise<Certificate> =>
          client.updateCertificate(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName, name: parsed.name, apiVersion: parsed.apiVersion },
            parsed.certificate as CertificatePatchResource
          )
        ),
    },
    {
      name: "certificates_create_or_update",
      description: "Create or update a certificate.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: createScope,
      handler: (input) =>
        run(createScope, input, async (parsed): Promise<Certificate> =>
          client.createOrUpdateCertificate(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName, name: parsed.name, apiVersion: parsed.apiVersion },
            parsed.certificate as Certificate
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
