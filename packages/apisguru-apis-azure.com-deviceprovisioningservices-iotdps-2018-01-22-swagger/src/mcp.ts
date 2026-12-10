import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AsyncOperationResult,
  type CertificateBodyDescription,
  type CertificateListDescription,
  type CertificateQuery,
  type CertificateResponse,
  type ClientOptions,
  type IotDpsSkuDefinitionListResult,
  type NameAvailabilityInfo,
  type OperationInputs,
  type OperationListResult,
  type ProvisioningServiceDescription,
  type ProvisioningServiceDescriptionListResult,
  type SharedAccessSignatureAuthorizationRule,
  type SharedAccessSignatureAuthorizationRuleListResult,
  type TagsResource,
  type VerificationCodeRequest,
  type VerificationCodeResponse,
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

/** Semantic MCP server exposing every operation of the provisioning service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-deviceprovisioningservices-iotdps-2018-01-22-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The subscription identifier.");
const resourceGroupName = z.string().min(1).describe("Resource group identifier.");
const provisioningServiceName = z.string().min(1).describe("Name of the provisioning service.");
const certificateName = z.string().min(1).max(256).describe("Logical name of the certificate.");
const ifMatch = z.string().min(1).describe("ETag of the certificate.");

const certificateQueryShape = {
  "certificate.name": z.string().optional().describe("Common Name of the certificate."),
  "certificate.rawBytes": z.string().optional().describe("Raw certificate bytes (base64)."),
  "certificate.isVerified": z.boolean().optional().describe("Whether the private key owner verified it."),
  "certificate.purpose": z
    .enum(["clientAuthentication", "serverAuthentication"])
    .optional()
    .describe("Purpose of the certificate."),
  "certificate.created": z.string().optional().describe("Certificate creation time (ISO-8601)."),
  "certificate.lastUpdated": z.string().optional().describe("Certificate last update time (ISO-8601)."),
  "certificate.hasPrivateKey": z.boolean().optional().describe("Whether the certificate has a private key."),
  "certificate.nonce": z.string().optional().describe("Proof-of-possession nonce."),
};

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const provisioningServiceDescriptionSchema = z
  .object({
    location: z.string().min(1).describe("The resource location."),
    tags: tagsSchema.optional(),
    etag: z.string().optional().describe("Resource etag."),
    sku: z
      .object({
        name: z.enum(["S1"]).optional(),
        capacity: z.number().int().optional(),
        tier: z.string().optional(),
      })
      .describe("SKU of the provisioning service."),
    properties: z
      .object({
        allocationPolicy: z.enum(["Hashed", "GeoLatency", "Static"]).optional(),
        iotHubs: z
          .array(
            z.object({
              connectionString: z.string(),
              location: z.string(),
              allocationWeight: z.number().int().optional(),
              applyAllocationPolicy: z.boolean().optional(),
              name: z.string().optional(),
            })
          )
          .optional(),
        provisioningState: z.string().optional(),
        state: z
          .enum([
            "Activating",
            "Active",
            "Deleting",
            "Deleted",
            "ActivationFailed",
            "DeletionFailed",
            "Transitioning",
            "Suspending",
            "Suspended",
            "Resuming",
            "FailingOver",
            "FailoverFailed",
          ])
          .optional(),
      })
      .describe("Service specific properties."),
  })
  .strict();

const operationsListSchema = z.object({}).strict();

const checkNameSchema = z
  .object({
    subscriptionId,
    name: z.string().min(1).describe("The name of the provisioning service to check."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId }).strict();

const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const serviceSchema = z.object({ subscriptionId, resourceGroupName, provisioningServiceName }).strict();

const serviceWithBodySchema = serviceSchema
  .extend({ body: provisioningServiceDescriptionSchema })
  .strict();

const serviceWithTagsSchema = serviceSchema.extend({ body: z.object({ tags: tagsSchema.optional() }).strict() }).strict();

const certificateSchema = serviceSchema.extend({ certificateName }).strict();

const certificateGetSchema = certificateSchema.extend({ ifMatch: ifMatch.optional() }).strict();

const certificatePutSchema = certificateSchema
  .extend({
    ifMatch: ifMatch.optional(),
    body: z.object({ certificate: z.string().optional() }).strict(),
  })
  .strict();

const certificateDeleteSchema = certificateSchema.extend({ ifMatch, query: z.object(certificateQueryShape).strict().optional() }).strict();

const certificateCodeSchema = certificateSchema
  .extend({ ifMatch, query: z.object(certificateQueryShape).strict().optional() })
  .strict();

const certificateVerifySchema = certificateCodeSchema
  .extend({ body: z.object({ certificate: z.string().optional() }).strict() })
  .strict();

const keyNameSchema = serviceSchema.extend({ keyName: z.string().min(1).describe("Logical key name.") }).strict();

const operationResultSchema = serviceSchema
  .extend({
    operationId: z.string().min(1).describe("Operation id to poll."),
    asyncinfo: z.string().min(1).describe("Async header value obtained from the long running operation."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
      name: "operations_list",
      description:
        "List all available Microsoft.Devices REST API operations exposed by the provisioning service resource provider.",
      method: "GET",
      path: "/providers/Microsoft.Devices/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "check_provisioning_service_name_availability",
      description:
        "Check whether a provisioning service name is syntactically valid and still available within a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
      operationId: "IotDpsResource_CheckProvisioningServiceNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<NameAvailabilityInfo> => {
          const body: OperationInputs = { name: parsed.name };
          return client.checkProvisioningServiceNameAvailability(parsed.subscriptionId, body);
        }),
    },
    {
      name: "list_provisioning_services_by_subscription",
      description: "List every provisioning service in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ProvisioningServiceDescriptionListResult> =>
          client.listBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "list_provisioning_services_by_resource_group",
      description: "List every provisioning service inside one resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ProvisioningServiceDescriptionListResult> =>
          client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "get_provisioning_service",
      description: "Get the non-security metadata of a provisioning service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
      operationId: "IotDpsResource_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ProvisioningServiceDescription> =>
          client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.provisioningServiceName)
        ),
    },
    {
      name: "create_or_update_provisioning_service",
      description: "Create a provisioning service or replace its metadata with a new description body.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
      operationId: "IotDpsResource_CreateOrUpdate",
      inputSchema: serviceWithBodySchema,
      handler: (input) =>
        run(serviceWithBodySchema, input, async (parsed): Promise<ProvisioningServiceDescription> =>
          client.createOrUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.body as ProvisioningServiceDescription
          )
        ),
    },
    {
      name: "update_provisioning_service_tags",
      description: "Update only the tags of an existing provisioning service.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
      operationId: "IotDpsResource_Update",
      inputSchema: serviceWithTagsSchema,
      handler: (input) =>
        run(serviceWithTagsSchema, input, async (parsed): Promise<ProvisioningServiceDescription> =>
          client.update(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.body as TagsResource
          )
        ),
    },
    {
      name: "delete_provisioning_service",
      description: "Delete a provisioning service; a 404 for an already deleted service is treated as success.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
      operationId: "IotDpsResource_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.provisioningServiceName);
          return { deleted: true };
        }),
    },
    {
      name: "list_certificates",
      description: "List all certificates tied to a provisioning service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates",
      operationId: "DpsCertificate_List",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<CertificateListDescription> =>
          client.certificatesList(parsed.subscriptionId, parsed.resourceGroupName, parsed.provisioningServiceName)
        ),
    },
    {
      name: "get_certificate",
      description: "Get a certificate from a provisioning service, optionally guarded by an ETag.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
      operationId: "DpsCertificate_Get",
      inputSchema: certificateGetSchema,
      handler: (input) =>
        run(certificateGetSchema, input, async (parsed): Promise<CertificateResponse> =>
          client.certificatesGet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.certificateName,
            parsed.ifMatch
          )
        ),
    },
    {
      name: "create_or_update_certificate",
      description: "Upload a new certificate or update an existing one on a provisioning service.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
      operationId: "DpsCertificate_CreateOrUpdate",
      inputSchema: certificatePutSchema,
      handler: (input) =>
        run(certificatePutSchema, input, async (parsed): Promise<CertificateResponse> =>
          client.certificatesCreateOrUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.certificateName,
            parsed.body as CertificateBodyDescription,
            parsed.ifMatch
          )
        ),
    },
    {
      name: "delete_certificate",
      description: "Delete a certificate associated with a provisioning service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
      operationId: "DpsCertificate_Delete",
      inputSchema: certificateDeleteSchema,
      handler: (input) =>
        run(certificateDeleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.certificatesDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.certificateName,
            parsed.ifMatch,
            (parsed.query ?? {}) as CertificateQuery
          );
          return { deleted: true };
        }),
    },
    {
      name: "generate_verification_code",
      description: "Generate a proof-of-possession verification code for a certificate.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/generateVerificationCode",
      operationId: "DpsCertificate_GenerateVerificationCode",
      inputSchema: certificateCodeSchema,
      handler: (input) =>
        run(certificateCodeSchema, input, async (parsed): Promise<VerificationCodeResponse> =>
          client.certificatesGenerateVerificationCode(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.certificateName,
            parsed.ifMatch,
            (parsed.query ?? {}) as CertificateQuery
          )
        ),
    },
    {
      name: "verify_certificate",
      description: "Verify certificate private-key possession using a leaf certificate issued by the uploaded CA.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/verify",
      operationId: "DpsCertificate_VerifyCertificate",
      inputSchema: certificateVerifySchema,
      handler: (input) =>
        run(certificateVerifySchema, input, async (parsed): Promise<CertificateResponse> =>
          client.certificatesVerifyCertificate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.certificateName,
            parsed.ifMatch,
            parsed.body as VerificationCodeRequest,
            (parsed.query ?? {}) as CertificateQuery
          )
        ),
    },
    {
      name: "list_keys",
      description: "List the primary and secondary shared access keys of a provisioning service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/listkeys",
      operationId: "IotDpsResource_ListKeys",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<SharedAccessSignatureAuthorizationRuleListResult> =>
          client.listKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.provisioningServiceName)
        ),
    },
    {
      name: "list_keys_for_key_name",
      description: "List primary and secondary keys for one logical key name of a provisioning service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/keys/{keyName}/listkeys",
      operationId: "IotDpsResource_ListKeysForKeyName",
      inputSchema: keyNameSchema,
      handler: (input) =>
        run(keyNameSchema, input, async (parsed): Promise<SharedAccessSignatureAuthorizationRule> =>
          client.listKeysForKeyName(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.keyName
          )
        ),
    },
    {
      name: "get_operation_result",
      description: "Poll the status of a long running provisioning service operation (create, update, delete).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/operationresults/{operationId}",
      operationId: "IotDpsResource_GetOperationResult",
      inputSchema: operationResultSchema,
      handler: (input) =>
        run(operationResultSchema, input, async (parsed): Promise<AsyncOperationResult> =>
          client.getOperationResult(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.provisioningServiceName,
            parsed.operationId,
            parsed.asyncinfo
          )
        ),
    },
    {
      name: "list_valid_skus",
      description: "Get the list of valid SKUs and tiers for a provisioning service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/skus",
      operationId: "IotDpsResource_listValidSkus",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<IotDpsSkuDefinitionListResult> =>
          client.listValidSkus(parsed.subscriptionId, parsed.resourceGroupName, parsed.provisioningServiceName)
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
