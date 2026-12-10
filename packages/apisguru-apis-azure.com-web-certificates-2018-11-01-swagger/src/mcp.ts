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

const SERVER_NAME = "apisguru-apis-azure.com-web-certificates-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates";
const GROUP_LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates";
const CERTIFICATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, e.g. 2018-11-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID. This is a GUID-formatted string");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs");

const nameSchema = z.string().min(1).describe("Name of the certificate");

const hostingEnvironmentProfileSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const certificatePropertiesSchema = z
  .object({
    cerBlob: z.string().optional(),
    expirationDate: z.string().optional(),
    friendlyName: z.string().optional(),
    hostNames: z.array(z.string()).optional(),
    hostingEnvironmentProfile: hostingEnvironmentProfileSchema.optional(),
    issueDate: z.string().optional(),
    issuer: z.string().optional(),
    keyVaultId: z.string().optional(),
    keyVaultSecretName: z.string().optional(),
    keyVaultSecretStatus: z
      .enum([
        "Initialized",
        "WaitingOnCertificateOrder",
        "Succeeded",
        "CertificateOrderFailed",
        "OperationNotPermittedOnKeyVault",
        "AzureServiceUnauthorizedToAccessKeyVault",
        "KeyVaultDoesNotExist",
        "KeyVaultSecretDoesNotExist",
        "UnknownError",
        "ExternalPrivateKey",
        "Unknown",
      ])
      .optional(),
    password: z.string().describe("Certificate password"),
    pfxBlob: z.string().optional(),
    publicKeyHash: z.string().optional(),
    selfLink: z.string().optional(),
    serverFarmId: z.string().optional(),
    siteName: z.string().optional(),
    subjectName: z.string().optional(),
    thumbprint: z.string().optional(),
    valid: z.boolean().optional(),
  })
  .strict();

const certificateSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().describe("Resource Location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: certificatePropertiesSchema.optional(),
  })
  .strict();

const certificatePatchSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: certificatePropertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const certificateParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const certificatePatchParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
    body: certificatePatchSchema.describe("Details of certificate, if it exists already"),
  })
  .strict();

const certificatePutParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
    body: certificateSchema.describe("Details of certificate, if it exists already"),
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
      name: "certificates_list",
      description: `Get all certificates for a subscription from GET ${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "Certificates_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<CertificateCollection> =>
          client.certificatesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificates_list_by_resource_group",
      description: `Get all certificates in a resource group from GET ${GROUP_LIST_PATH}.`,
      method: "GET",
      path: GROUP_LIST_PATH,
      operationId: "Certificates_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<CertificateCollection> =>
          client.certificatesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificates_get",
      description: `Get a certificate from GET ${CERTIFICATE_PATH}.`,
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificates_Get",
      inputSchema: certificateParamsSchema,
      handler: (input) =>
        run(certificateParamsSchema, input, async (parsed): Promise<Certificate> =>
          client.certificatesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificates_create_or_update",
      description: `Create or update a certificate from PUT ${CERTIFICATE_PATH}.`,
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: certificatePutParamsSchema,
      handler: (input) =>
        run(certificatePutParamsSchema, input, async (parsed): Promise<Certificate> =>
          client.certificatesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body as Certificate,
          })
        ),
    },
    {
      name: "certificates_update",
      description: `Create or update a certificate from PATCH ${CERTIFICATE_PATH}.`,
      method: "PATCH",
      path: CERTIFICATE_PATH,
      operationId: "Certificates_Update",
      inputSchema: certificatePatchParamsSchema,
      handler: (input) =>
        run(certificatePatchParamsSchema, input, async (parsed): Promise<Certificate> =>
          client.certificatesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body as CertificatePatchResource,
          })
        ),
    },
    {
      name: "certificates_delete",
      description: `Delete a certificate from DELETE ${CERTIFICATE_PATH}.`,
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificates_Delete",
      inputSchema: certificateParamsSchema,
      handler: (input) =>
        run(certificateParamsSchema, input, async (parsed): Promise<undefined> =>
          client.certificatesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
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
