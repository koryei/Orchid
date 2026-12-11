import { z } from "zod";
import {
  ApiError,
  IotDpsClient,
  type AccessRightsDescription,
  type AsyncOperationResult,
  type CertificateBodyDescription,
  type CertificateListDescription,
  type CertificateResponse,
  type ClientOptions,
  type IotDpsSkuDefinitionListResult,
  type NameAvailabilityInfo,
  type OperationListResult,
  type ProvisioningServiceDescription,
  type ProvisioningServiceDescriptionListResult,
  type SharedAccessSignatureAuthorizationRule,
  type SharedAccessSignatureAuthorizationRuleListResult,
  type TagsResource,
  type VerificationCodeRequest,
  type VerificationCodeResponse,
} from "./client";
import { redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the iotDps resource provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-deviceprovisioningservices-iotdps-2017-11-15-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}";
const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates/{certificateName}`;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Bounded, control-character-free string: the base of every schema field. */
function safeText(label: string, max: number): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "Control characters are not allowed" })
    .describe(label);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, "Expected a yyyy-mm-dd api version")
  .optional()
  .describe("Client API version query parameter, defaults to 2017-11-15");

const identifier = (label: string): z.ZodType<string> => safeText(label, 256);

const serviceFields = {
  subscriptionId: identifier("Subscription identifier that owns the provisioning service"),
  resourceGroupName: identifier("Resource group identifier"),
  provisioningServiceName: identifier("Name of the provisioning service"),
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const tagsSchema = z
  .record(z.string().max(64), z.string().max(1024))
  .refine((tags) => Object.keys(tags).every((key) => !RESERVED_KEYS.has(key)), {
    message: "Prototype-polluting tag keys are not allowed",
  })
  .refine((tags) => Object.keys(tags).length <= 128, { message: "Too many tags" })
  .describe("Resource tags as a string map");

const accessRightsSchema = z
  .enum([
    "ServiceConfig",
    "EnrollmentRead",
    "EnrollmentWrite",
    "DeviceConnect",
    "RegistrationStatusRead",
    "RegistrationStatusWrite",
  ])
  .describe("Rights granted by the shared access policy");

const sasRuleSchema = z
  .object({
    keyName: safeText("Name of the key", 128),
    primaryKey: z.string().max(512).optional().describe("Primary SAS key value"),
    secondaryKey: z.string().max(512).optional().describe("Secondary SAS key value"),
    rights: accessRightsSchema,
  })
  .strict();

const iotHubDefinitionSchema = z
  .object({
    allocationWeight: z.number().int().optional().describe("Weight to apply for this IoT hub"),
    applyAllocationPolicy: z.boolean().optional().describe("Apply the allocation policy to this IoT hub"),
    connectionString: safeText("Connection string of the IoT hub", 2048),
    location: safeText("ARM region of the IoT hub", 64),
    name: z.string().max(256).optional().describe("Host name of the IoT hub"),
  })
  .strict();

const iotDpsPropertiesSchema = z
  .object({
    allocationPolicy: z.enum(["Hashed", "GeoLatency", "Static"]).optional(),
    authorizationPolicies: z.array(sasRuleSchema).max(64).optional(),
    deviceProvisioningHostName: z.string().max(256).optional(),
    idScope: z.string().max(64).optional(),
    iotHubs: z.array(iotHubDefinitionSchema).max(64).optional(),
    provisioningState: z.string().max(64).optional(),
    serviceOperationsHostName: z.string().max(256).optional(),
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
  .strict()
  .describe("Service specific properties of the provisioning service");

const iotDpsSkuSchema = z
  .object({
    capacity: z.number().int().optional().describe("The number of units to provision"),
    name: z.literal("S1").optional().describe("SKU name"),
    tier: z.string().max(32).optional().describe("Pricing tier name"),
  })
  .strict();

const provisioningServiceBodySchema = z
  .object({
    location: safeText("The resource location", 64),
    etag: z.string().max(128).optional().describe("The Etag of the resource"),
    id: z.string().max(1024).optional().describe("The resource identifier"),
    name: z.string().max(256).optional().describe("The resource name"),
    type: z.string().max(128).optional().describe("The resource type"),
    tags: tagsSchema.optional(),
    sku: iotDpsSkuSchema.optional(),
    properties: iotDpsPropertiesSchema.optional(),
  })
  .strict()
  .describe("Description of the provisioning service to create or update");

const certificateQuerySchema = z
  .object({
    name: z.string().max(256).optional().describe("Common name of the certificate"),
    rawBytes: z.string().max(4096).optional().describe("Raw data within the certificate"),
    isVerified: z.boolean().optional().describe("Whether the certificate is verified by the private key owner"),
    purpose: z
      .enum(["clientAuthentication", "serverAuthentication"])
      .optional()
      .describe("Purpose of the certificate"),
    created: z.string().max(64).optional().describe("Time the certificate was created"),
    lastUpdated: z.string().max(64).optional().describe("Time the certificate was last updated"),
    hasPrivateKey: z.boolean().optional().describe("Whether the certificate contains a private key"),
    nonce: z.string().max(256).optional().describe("Random number proving possession of the private key"),
  })
  .strict()
  .describe("Certificate metadata forwarded as certificate.* query parameters");

const certificateFields = {
  ...serviceFields,
  certificateName: safeText("Logical name of the certificate", 256),
  ifMatch: z.string().min(1).max(256).optional().describe("ETag of the certificate, sent as the If-Match header"),
  certificate: certificateQuerySchema.optional(),
};

const certificateSchema = z.object(certificateFields).strict();

const certificateBodySchema = z
  .object({
    certificate: z
      .string()
      .max(20_000)
      .optional()
      .describe("Base-64 representation of the X509 leaf certificate .cer file or .pem file content"),
  })
  .strict()
  .describe("The JSON-serialized X509 certificate");

const verificationCodeBodySchema = z
  .object({
    certificate: z
      .string()
      .max(20_000)
      .optional()
      .describe("Base-64 representation of the X509 certificate .cer file or .pem file content"),
  })
  .strict()
  .describe("The JSON-serialized leaf certificate");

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
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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

interface ToolMeta<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
}

type ToolFactory = (client: IotDpsClient) => McpTool;

function makeTool<Schema extends z.ZodTypeAny>(
  meta: ToolMeta<Schema>,
  execute: (client: IotDpsClient, parsed: z.infer<Schema>) => Promise<unknown>
): ToolFactory {
  return (client) => ({
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.inputSchema,
    handler: (input: unknown) => run(meta.inputSchema, input, (parsed) => execute(client, parsed)),
  });
}

const TOOL_FACTORIES: readonly ToolFactory[] = [
  makeTool(
    {
      name: "operations_list",
      description:
        "Lists all of the available Microsoft.Devices REST API operations from GET /providers/Microsoft.Devices/operations.",
      method: "GET",
      path: "/providers/Microsoft.Devices/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
    },
    async (client, p): Promise<OperationListResult> => client.operationsList({ apiVersion: p.apiVersion })
  ),
  makeTool(
    {
      name: "check_provisioning_service_name_availability",
      description:
        "Checks whether a provisioning service name is syntactically valid and usable from POST " +
        "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
      operationId: "IotDpsResource_CheckProvisioningServiceNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: serviceFields.subscriptionId,
          name: safeText("The provisioning service name to check", 256),
          apiVersion: apiVersionSchema,
        })
        .strict(),
    },
    async (client, p): Promise<NameAvailabilityInfo> =>
      client.checkProvisioningServiceNameAvailability({
        subscriptionId: p.subscriptionId,
        apiVersion: p.apiVersion,
        body: { name: p.name },
      })
  ),
  makeTool(
    {
      name: "list_by_subscription",
      description:
        "Lists every provisioning service in a subscription from GET " +
        "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListBySubscription",
      inputSchema: z.object({ subscriptionId: serviceFields.subscriptionId, apiVersion: apiVersionSchema }).strict(),
    },
    async (client, p): Promise<ProvisioningServiceDescriptionListResult> =>
      client.listBySubscription({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
  ),
  makeTool(
    {
      name: "list_by_resource_group",
      description:
        "Lists every provisioning service in a resource group from GET " +
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: serviceFields.subscriptionId,
          resourceGroupName: serviceFields.resourceGroupName,
          apiVersion: apiVersionSchema,
        })
        .strict(),
    },
    async (client, p): Promise<ProvisioningServiceDescriptionListResult> =>
      client.listByResourceGroup({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "get_provisioning_service",
      description: `Gets the non-security metadata of a provisioning service from GET ${SERVICE_PATH}.`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_Get",
      inputSchema: serviceSchema,
    },
    async (client, p): Promise<ProvisioningServiceDescription> =>
      client.getProvisioningService({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "create_or_update_provisioning_service",
      description: `Creates or updates the metadata of a provisioning service from PUT ${SERVICE_PATH}.`,
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_CreateOrUpdate",
      inputSchema: z.object({ ...serviceFields, body: provisioningServiceBodySchema }).strict(),
    },
    async (client, p): Promise<ProvisioningServiceDescription> =>
      client.createOrUpdateProvisioningService({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        apiVersion: p.apiVersion,
        body: p.body,
      })
  ),
  makeTool(
    {
      name: "update_provisioning_service",
      description: `Updates the tags of an existing provisioning service from PATCH ${SERVICE_PATH}.`,
      method: "PATCH",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_Update",
      inputSchema: z.object({ ...serviceFields, tags: tagsSchema }).strict(),
    },
    async (client, p): Promise<ProvisioningServiceDescription> => {
      const body: TagsResource = { tags: p.tags };
      return client.updateProvisioningService({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        apiVersion: p.apiVersion,
        body,
      });
    }
  ),
  makeTool(
    {
      name: "delete_provisioning_service",
      description: `Deletes a provisioning service from DELETE ${SERVICE_PATH}.`,
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_Delete",
      inputSchema: serviceSchema,
    },
    async (client, p): Promise<unknown> =>
      client.deleteProvisioningService({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "list_certificates",
      description: `Gets all certificates tied to a provisioning service from GET ${SERVICE_PATH}/certificates.`,
      method: "GET",
      path: `${SERVICE_PATH}/certificates`,
      operationId: "DpsCertificate_List",
      inputSchema: serviceSchema,
    },
    async (client, p): Promise<CertificateListDescription> =>
      client.listCertificates({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "get_certificate",
      description: `Gets one certificate of a provisioning service from GET ${CERTIFICATE_PATH}.`,
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_Get",
      inputSchema: certificateSchema,
    },
    async (client, p): Promise<CertificateResponse> =>
      client.getCertificate({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        certificateName: p.certificateName,
        ifMatch: p.ifMatch,
        certificate: p.certificate,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "create_or_update_certificate",
      description: `Uploads or updates a certificate of a provisioning service from PUT ${CERTIFICATE_PATH}.`,
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_CreateOrUpdate",
      inputSchema: z.object({ ...certificateFields, body: certificateBodySchema }).strict(),
    },
    async (client, p): Promise<CertificateResponse> => {
      const body: CertificateBodyDescription = p.body;
      return client.createOrUpdateCertificate({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        certificateName: p.certificateName,
        ifMatch: p.ifMatch,
        certificate: p.certificate,
        apiVersion: p.apiVersion,
        body,
      });
    }
  ),
  makeTool(
    {
      name: "delete_certificate",
      description: `Deletes a certificate of a provisioning service from DELETE ${CERTIFICATE_PATH}.`,
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_Delete",
      inputSchema: certificateSchema,
    },
    async (client, p): Promise<unknown> =>
      client.deleteCertificate({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        certificateName: p.certificateName,
        ifMatch: p.ifMatch,
        certificate: p.certificate,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "generate_verification_code",
      description: `Generates the proof-of-possession verification code for a certificate from POST ${CERTIFICATE_PATH}/generateVerificationCode.`,
      method: "POST",
      path: `${CERTIFICATE_PATH}/generateVerificationCode`,
      operationId: "DpsCertificate_GenerateVerificationCode",
      inputSchema: certificateSchema,
    },
    async (client, p): Promise<VerificationCodeResponse> =>
      client.generateVerificationCode({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        certificateName: p.certificateName,
        ifMatch: p.ifMatch,
        certificate: p.certificate,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "verify_certificate",
      description: `Verifies certificate private key possession from POST ${CERTIFICATE_PATH}/verify.`,
      method: "POST",
      path: `${CERTIFICATE_PATH}/verify`,
      operationId: "DpsCertificate_VerifyCertificate",
      inputSchema: z.object({ ...certificateFields, body: verificationCodeBodySchema }).strict(),
    },
    async (client, p): Promise<CertificateResponse> => {
      const body: VerificationCodeRequest = p.body;
      return client.verifyCertificate({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        certificateName: p.certificateName,
        ifMatch: p.ifMatch,
        certificate: p.certificate,
        apiVersion: p.apiVersion,
        body,
      });
    }
  ),
  makeTool(
    {
      name: "list_keys",
      description: `Lists the primary and secondary keys of a provisioning service from POST ${SERVICE_PATH}/listkeys.`,
      method: "POST",
      path: `${SERVICE_PATH}/listkeys`,
      operationId: "IotDpsResource_ListKeys",
      inputSchema: serviceSchema,
    },
    async (client, p): Promise<SharedAccessSignatureAuthorizationRuleListResult> =>
      client.listKeys({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "list_keys_for_key_name",
      description: `Lists the keys of one shared access policy from POST ${SERVICE_PATH}/keys/{keyName}/listkeys.`,
      method: "POST",
      path: `${SERVICE_PATH}/keys/{keyName}/listkeys`,
      operationId: "IotDpsResource_ListKeysForKeyName",
      inputSchema: z
        .object({
          ...serviceFields,
          keyName: safeText("Logical key name to get key-values for", 128),
        })
        .strict(),
    },
    async (client, p): Promise<SharedAccessSignatureAuthorizationRule> =>
      client.listKeysForKeyName({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        keyName: p.keyName,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "get_operation_result",
      description: `Polls the status of a long running operation from GET ${SERVICE_PATH}/operationresults/{operationId}.`,
      method: "GET",
      path: `${SERVICE_PATH}/operationresults/{operationId}`,
      operationId: "IotDpsResource_GetOperationResult",
      inputSchema: z
        .object({
          ...serviceFields,
          operationId: safeText("Operation id of the long running operation", 128),
          asyncinfo: safeText("Async header obtained while creating the operation", 512),
        })
        .strict(),
    },
    async (client, p): Promise<AsyncOperationResult> =>
      client.getOperationResult({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        operationId: p.operationId,
        asyncinfo: p.asyncinfo,
        apiVersion: p.apiVersion,
      })
  ),
  makeTool(
    {
      name: "list_valid_skus",
      description: `Gets the list of valid SKUs and tiers for a provisioning service from GET ${SERVICE_PATH}/skus.`,
      method: "GET",
      path: `${SERVICE_PATH}/skus`,
      operationId: "IotDpsResource_listValidSkus",
      inputSchema: serviceSchema,
    },
    async (client, p): Promise<IotDpsSkuDefinitionListResult> =>
      client.listValidSkus({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        provisioningServiceName: p.provisioningServiceName,
        apiVersion: p.apiVersion,
      })
  ),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IotDpsClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IotDpsClient): McpServer {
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IotDpsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IotDpsClient());

export type { AccessRightsDescription, ClientOptions };
