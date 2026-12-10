import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateBodyDescription,
  type CertificateDescription,
  type CertificateListDescription,
  type CertificateVerificationDescription,
  type CertificateWithNonceDescription,
  type EndpointHealthDataListResult,
  type EventHubConsumerGroupInfo,
  type EventHubConsumerGroupsListResult,
  type ExportDevicesRequest,
  type FailoverInput,
  type ImportDevicesRequest,
  type IotHubDescription,
  type IotHubDescriptionListResult,
  type IotHubNameAvailabilityInfo,
  type IotHubQuotaMetricInfoListResult,
  type IotHubSkuDescriptionListResult,
  type JobResponse,
  type JobResponseListResult,
  type OperationInputs,
  type OperationListResult,
  type RegistryStatistics,
  type SharedAccessSignatureAuthorizationRule,
  type SharedAccessSignatureAuthorizationRuleListResult,
  type TestAllRoutesInput,
  type TestAllRoutesResult,
  type TestRouteInput,
  type TestRouteResult,
  type UserSubscriptionQuotaListResult,
} from "./client";
import { inspectJsonShape, isUnsafeKey, MAX_JSON_DEPTH, MAX_JSON_NODES, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the IoT Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2019-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const RG_HUBS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
const HUB = `${RG_HUBS}/{resourceName}`;
const NAMED_HUB = `${RG_HUBS}/{iotHubName}`;
const CERT = `${HUB}/certificates/{certificateName}`;
const CONSUMER_GROUP = `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`;

/** A single path segment: no separators, no traversal, no control characters. */
function pathSegmentSchema(label: string, max: number): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .regex(/^[A-Za-z0-9_$.-]+$/, `${label} must be a single path segment`)
    .refine((value) => !value.includes(".."), { message: `${label} must not contain path traversal` });
}

function noControlChars(value: string): boolean {
  return !/[\u0000-\u001f\u007f]/.test(value);
}

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription identifier.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the IoT hub.");

const resourceNameSchema = pathSegmentSchema("resourceName", 256).describe("The name of the IoT hub.");

const iotHubNameSchema = pathSegmentSchema("iotHubName", 256).describe("IoT hub to operate on.");

const certificateNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9-._]+$/)
  .describe("The name of the certificate.");

const keyNameSchema = pathSegmentSchema("keyName", 256).describe("The name of the shared access policy.");

const jobIdSchema = pathSegmentSchema("jobId", 256).describe("The job identifier.");

const eventHubEndpointNameSchema = pathSegmentSchema("eventHubEndpointName", 256).describe(
  "The name of the Event Hub-compatible endpoint, usually `events`."
);

const consumerGroupNameSchema = pathSegmentSchema("consumerGroupName", 256).describe(
  "The name of the consumer group."
);

const ifMatchSchema = z
  .string()
  .min(1)
  .max(512)
  .refine(noControlChars, { message: "ifMatch must not contain control characters" })
  .describe("ETag sent as the `If-Match` header.");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2019-07-01-preview).");

const tagsSchema = z
  .record(z.string().max(256))
  .superRefine((value, ctx) => {
    const keys = Object.keys(value);
    if (keys.length > 64) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Too many tags (max 64)" });
    }
    for (const key of keys) {
      if (isUnsafeKey(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe key rejected: ${key}`, path: [key] });
      }
    }
  })
  .describe("Resource tags.");

const jsonRecordSchema = z
  .record(z.unknown())
  .superRefine((value, ctx) => {
    for (const key of Object.keys(value)) {
      if (isUnsafeKey(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe key rejected: ${key}`, path: [key] });
      }
    }
    const problem = inspectJsonShape(value, MAX_JSON_DEPTH, MAX_JSON_NODES);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  });

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namedHubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    iotHubName: iotHubNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const certificateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    certificateName: certificateNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventHubEndpointSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    eventHubEndpointName: eventHubEndpointNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const consumerGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    eventHubEndpointName: eventHubEndpointNameSchema,
    consumerGroupName: consumerGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubDescriptionSchema = z
  .object({
    location: z.string().min(1).max(64).describe("The resource location."),
    sku: z
      .object({
        name: z.enum(["F1", "S1", "S2", "S3", "B1", "B2", "B3"]).describe("The name of the SKU."),
        capacity: z.number().int().min(1).optional().describe("The number of provisioned IoT Hub units."),
        tier: z.enum(["Free", "Standard", "Basic"]).optional().describe("The billing tier."),
      })
      .strict(),
    tags: tagsSchema.optional(),
    etag: z.string().max(256).optional(),
    properties: jsonRecordSchema.optional().describe("The properties of an IoT hub."),
  })
  .strict();

const nameAvailabilitySchema = z
  .object({ name: z.string().min(1).max(256).describe("The name of the IoT hub to check.") })
  .strict();

const failoverSchema = z
  .object({ failoverRegion: z.string().min(1).max(64).describe("Region the hub will be failed over to.") })
  .strict();

const stringRecordSchema = z
  .record(z.string().max(1024))
  .superRefine((value, ctx) => {
    const keys = Object.keys(value);
    if (keys.length > 128) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Too many record entries (max 128)" });
    }
    for (const key of keys) {
      if (isUnsafeKey(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe key rejected: ${key}`, path: [key] });
      }
    }
  });

const routingMessageSchema = z
  .object({
    body: z.string().max(65_536).optional(),
    appProperties: stringRecordSchema.optional(),
    systemProperties: stringRecordSchema.optional(),
  })
  .strict();

const routingTwinSchema = z
  .object({ tags: jsonRecordSchema.optional(), properties: jsonRecordSchema.optional() })
  .strict();

const routingSourceSchema = z.enum([
  "Invalid",
  "DeviceMessages",
  "TwinChangeEvents",
  "DeviceLifecycleEvents",
  "DeviceJobLifecycleEvents",
  "DigitalTwinChangeEvents",
]);

const testAllRoutesBodySchema = z
  .object({
    routingSource: routingSourceSchema.optional(),
    message: routingMessageSchema.optional(),
    twin: routingTwinSchema.optional(),
  })
  .strict();

const routePropertiesSchema = z
  .object({
    name: z.string().min(1).max(64),
    source: routingSourceSchema,
    endpointNames: z.array(z.string().max(256)).min(1).max(1),
    isEnabled: z.boolean(),
    condition: z.string().max(512).optional(),
  })
  .strict();

const testRouteBodySchema = z
  .object({
    route: routePropertiesSchema,
    message: routingMessageSchema.optional(),
    twin: routingTwinSchema.optional(),
  })
  .strict();

const exportDevicesBodySchema = z
  .object({ exportBlobContainerUri: z.string().min(1).max(2048), excludeKeys: z.boolean() })
  .strict();

const importDevicesBodySchema = z
  .object({
    inputBlobContainerUri: z.string().min(1).max(2048),
    outputBlobContainerUri: z.string().min(1).max(2048),
  })
  .strict();

const tagsBodySchema = z.object({ tags: tagsSchema.optional() }).strict();

const certificateBodySchema = z.object({ certificate: z.string().max(65_536).optional() }).strict();

const certificateVerifyBodySchema = z
  .object({
    certificate: z
      .string()
      .max(65_536)
      .optional()
      .describe("base-64 representation of the leaf certificate."),
  })
  .strict();

const noParamsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const hubBodySchema = <Body extends z.ZodTypeAny>(body: Body) =>
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      body,
      apiVersion: apiVersionSchema,
    })
    .strict();

const namedHubBodySchema = <Body extends z.ZodTypeAny>(body: Body) =>
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      iotHubName: iotHubNameSchema,
      body,
      apiVersion: apiVersionSchema,
    })
    .strict();

const certificateOptionalIfMatchSchema = <Body extends z.ZodTypeAny>(body: Body) =>
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      certificateName: certificateNameSchema,
      body,
      ifMatch: ifMatchSchema.optional(),
      apiVersion: apiVersionSchema,
    })
    .strict();

const certificateWithIfMatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    certificateName: certificateNameSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const certificateVerifySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    certificateName: certificateNameSchema,
    body: certificateVerifyBodySchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
  const shapeProblem = inspectJsonShape(input, MAX_JSON_DEPTH, MAX_JSON_NODES);
  if (shapeProblem !== null) {
    return errorResult(new Error(shapeProblem));
  }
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

interface HubRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly resourceName: string;
}

interface NamedHubRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly iotHubName: string;
}

function hubRef(parsed: HubRef): HubRef {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    resourceName: parsed.resourceName,
  };
}

function namedHubRef(parsed: NamedHubRef): NamedHubRef {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    iotHubName: parsed.iotHubName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available IoT Hub REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Devices/operations",
      operationId: "Operations_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_list_by_subscription",
      description: "Get all the IoT hubs in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
      operationId: "IotHubResource_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<IotHubDescriptionListResult> =>
          client.iotHubResourceListBySubscription(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "iot_hub_resource_check_name_availability",
      description: "Check if an IoT hub name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
      operationId: "IotHubResource_CheckNameAvailability",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, body: nameAvailabilitySchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              body: nameAvailabilitySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<IotHubNameAvailabilityInfo> =>
            client.iotHubResourceCheckNameAvailability(
              { subscriptionId: parsed.subscriptionId },
              parsed.body as OperationInputs,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "resource_provider_common_get_subscription_quota",
      description: "Get the number of free and paid iot hubs in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages",
      operationId: "ResourceProviderCommon_GetSubscriptionQuota",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<UserSubscriptionQuotaListResult> =>
          client.resourceProviderCommonGetSubscriptionQuota(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "iot_hub_resource_list_by_resource_group",
      description: "Get all the IoT hubs in a resource group.",
      method: "GET",
      path: RG_HUBS,
      operationId: "IotHubResource_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<IotHubDescriptionListResult> =>
          client.iotHubResourceListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "iot_hub_manual_failover",
      description: "Perform manual fail over of the given hub.",
      method: "POST",
      path: `${NAMED_HUB}/failover`,
      operationId: "IotHub_ManualFailover",
      inputSchema: namedHubBodySchema(failoverSchema),
      handler: (input) =>
        run(namedHubBodySchema(failoverSchema), input, async (parsed): Promise<void> =>
          client.iotHubManualFailover(namedHubRef(parsed), parsed.body as FailoverInput, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_test_all_routes",
      description: "Test all routes configured in this IoT Hub.",
      method: "POST",
      path: `${NAMED_HUB}/routing/routes/$testall`,
      operationId: "IotHubResource_TestAllRoutes",
      inputSchema: namedHubBodySchema(testAllRoutesBodySchema),
      handler: (input) =>
        run(namedHubBodySchema(testAllRoutesBodySchema), input, async (parsed): Promise<TestAllRoutesResult> =>
          client.iotHubResourceTestAllRoutes(namedHubRef(parsed), parsed.body as TestAllRoutesInput, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_test_route",
      description: "Test the new route for this IoT Hub.",
      method: "POST",
      path: `${NAMED_HUB}/routing/routes/$testnew`,
      operationId: "IotHubResource_TestRoute",
      inputSchema: namedHubBodySchema(testRouteBodySchema),
      handler: (input) =>
        run(namedHubBodySchema(testRouteBodySchema), input, async (parsed): Promise<TestRouteResult> =>
          client.iotHubResourceTestRoute(namedHubRef(parsed), parsed.body as TestRouteInput, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_endpoint_health",
      description: "Get the health for routing endpoints.",
      method: "GET",
      path: `${NAMED_HUB}/routingEndpointsHealth`,
      operationId: "IotHubResource_GetEndpointHealth",
      inputSchema: namedHubSchema,
      handler: (input) =>
        run(namedHubSchema, input, async (parsed): Promise<EndpointHealthDataListResult> =>
          client.iotHubResourceGetEndpointHealth(namedHubRef(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_delete",
      description: "Delete an IoT hub.",
      method: "DELETE",
      path: HUB,
      operationId: "IotHubResource_Delete",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<IotHubDescription | undefined> =>
          client.iotHubResourceDelete(hubRef(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_get",
      description: "Get the non-security related metadata of an IoT hub.",
      method: "GET",
      path: HUB,
      operationId: "IotHubResource_Get",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<IotHubDescription> =>
          client.iotHubResourceGet(hubRef(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_update",
      description: "Update an existing IoT Hub tags.",
      method: "PATCH",
      path: HUB,
      operationId: "IotHubResource_Update",
      inputSchema: hubBodySchema(tagsBodySchema),
      handler: (input) =>
        run(hubBodySchema(tagsBodySchema), input, async (parsed): Promise<IotHubDescription> =>
          client.iotHubResourceUpdate(hubRef(parsed), parsed.body, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_create_or_update",
      description: "Create or update the metadata of an IoT hub.",
      method: "PUT",
      path: HUB,
      operationId: "IotHubResource_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          resourceName: resourceNameSchema,
          body: hubDescriptionSchema,
          ifMatch: ifMatchSchema.optional(),
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              resourceName: resourceNameSchema,
              body: hubDescriptionSchema,
              ifMatch: ifMatchSchema.optional(),
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<IotHubDescription> =>
            client.iotHubResourceCreateOrUpdate(
              hubRef(parsed),
              parsed.body as IotHubDescription,
              { apiVersion: parsed.apiVersion },
              parsed.ifMatch
            )
        ),
    },
    {
      name: "iot_hub_resource_get_keys_for_key_name",
      description: "Get a shared access policy by name from an IoT hub.",
      method: "POST",
      path: `${HUB}/IotHubKeys/{keyName}/listkeys`,
      operationId: "IotHubResource_GetKeysForKeyName",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          resourceName: resourceNameSchema,
          keyName: keyNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              resourceName: resourceNameSchema,
              keyName: keyNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<SharedAccessSignatureAuthorizationRule> =>
            client.iotHubResourceGetKeysForKeyName(
              { ...hubRef(parsed), keyName: parsed.keyName },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "iot_hub_resource_get_stats",
      description: "Get the statistics from an IoT hub.",
      method: "GET",
      path: `${HUB}/IotHubStats`,
      operationId: "IotHubResource_GetStats",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<RegistryStatistics> =>
          client.iotHubResourceGetStats(hubRef(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "certificates_list_by_iot_hub",
      description: "Returns the list of certificates.",
      method: "GET",
      path: `${HUB}/certificates`,
      operationId: "Certificates_ListByIotHub",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<CertificateListDescription> =>
          client.certificatesListByIotHub(hubRef(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "certificates_delete",
      description: "Deletes an existing X509 certificate or does nothing if it does not exist.",
      method: "DELETE",
      path: CERT,
      operationId: "Certificates_Delete",
      inputSchema: certificateWithIfMatchSchema,
      handler: (input) =>
        run(certificateWithIfMatchSchema, input, async (parsed): Promise<void> =>
          client.certificatesDelete(
            { ...hubRef(parsed), certificateName: parsed.certificateName },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "certificates_get",
      description: "Returns the certificate.",
      method: "GET",
      path: CERT,
      operationId: "Certificates_Get",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<CertificateDescription> =>
          client.certificatesGet(
            { ...hubRef(parsed), certificateName: parsed.certificateName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "certificates_create_or_update",
      description: "Adds new or replaces existing certificate.",
      method: "PUT",
      path: CERT,
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: certificateOptionalIfMatchSchema(certificateBodySchema),
      handler: (input) =>
        run(
          certificateOptionalIfMatchSchema(certificateBodySchema),
          input,
          async (parsed): Promise<CertificateDescription> =>
            client.certificatesCreateOrUpdate(
              { ...hubRef(parsed), certificateName: parsed.certificateName },
              parsed.body as CertificateBodyDescription,
              { apiVersion: parsed.apiVersion },
              parsed.ifMatch
            )
        ),
    },
    {
      name: "certificates_generate_verification_code",
      description: "Generates verification code for proof of possession flow.",
      method: "POST",
      path: `${CERT}/generateVerificationCode`,
      operationId: "Certificates_GenerateVerificationCode",
      inputSchema: certificateWithIfMatchSchema,
      handler: (input) =>
        run(certificateWithIfMatchSchema, input, async (parsed): Promise<CertificateWithNonceDescription> =>
          client.certificatesGenerateVerificationCode(
            { ...hubRef(parsed), certificateName: parsed.certificateName },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "certificates_verify",
      description: "Verifies the certificate's private key possession.",
      method: "POST",
      path: `${CERT}/verify`,
      operationId: "Certificates_Verify",
      inputSchema: certificateVerifySchema,
      handler: (input) =>
        run(certificateVerifySchema, input, async (parsed): Promise<CertificateDescription> =>
          client.certificatesVerify(
            { ...hubRef(parsed), certificateName: parsed.certificateName },
            parsed.body as CertificateVerificationDescription,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "iot_hub_resource_list_event_hub_consumer_groups",
      description: "Get a list of the consumer groups in the Event Hub-compatible endpoint in an IoT hub.",
      method: "GET",
      path: `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`,
      operationId: "IotHubResource_ListEventHubConsumerGroups",
      inputSchema: eventHubEndpointSchema,
      handler: (input) =>
        run(eventHubEndpointSchema, input, async (parsed): Promise<EventHubConsumerGroupsListResult> =>
          client.iotHubResourceListEventHubConsumerGroups(
            { ...hubRef(parsed), eventHubEndpointName: parsed.eventHubEndpointName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "iot_hub_resource_delete_event_hub_consumer_group",
      description: "Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub.",
      method: "DELETE",
      path: CONSUMER_GROUP,
      operationId: "IotHubResource_DeleteEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<void> =>
          client.iotHubResourceDeleteEventHubConsumerGroup(
            {
              ...hubRef(parsed),
              eventHubEndpointName: parsed.eventHubEndpointName,
              consumerGroupName: parsed.consumerGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "iot_hub_resource_get_event_hub_consumer_group",
      description: "Get a consumer group from the Event Hub-compatible endpoint for an IoT hub.",
      method: "GET",
      path: CONSUMER_GROUP,
      operationId: "IotHubResource_GetEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<EventHubConsumerGroupInfo> =>
          client.iotHubResourceGetEventHubConsumerGroup(
            {
              ...hubRef(parsed),
              eventHubEndpointName: parsed.eventHubEndpointName,
              consumerGroupName: parsed.consumerGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "iot_hub_resource_create_event_hub_consumer_group",
      description: "Add a consumer group to an Event Hub-compatible endpoint in an IoT hub.",
      method: "PUT",
      path: CONSUMER_GROUP,
      operationId: "IotHubResource_CreateEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<EventHubConsumerGroupInfo> =>
          client.iotHubResourceCreateEventHubConsumerGroup(
            {
              ...hubRef(parsed),
              eventHubEndpointName: parsed.eventHubEndpointName,
              consumerGroupName: parsed.consumerGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "iot_hub_resource_export_devices",
      description: "Exports all the device identities in the IoT hub identity registry to a blob container.",
      method: "POST",
      path: `${HUB}/exportDevices`,
      operationId: "IotHubResource_ExportDevices",
      inputSchema: hubBodySchema(exportDevicesBodySchema),
      handler: (input) =>
        run(hubBodySchema(exportDevicesBodySchema), input, async (parsed): Promise<JobResponse> =>
          client.iotHubResourceExportDevices(hubRef(parsed), parsed.body as ExportDevicesRequest, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_import_devices",
      description: "Import, update, or delete device identities in the IoT hub identity registry from a blob.",
      method: "POST",
      path: `${HUB}/importDevices`,
      operationId: "IotHubResource_ImportDevices",
      inputSchema: hubBodySchema(importDevicesBodySchema),
      handler: (input) =>
        run(hubBodySchema(importDevicesBodySchema), input, async (parsed): Promise<JobResponse> =>
          client.iotHubResourceImportDevices(hubRef(parsed), parsed.body as ImportDevicesRequest, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_list_jobs",
      description: "Get a list of all the jobs in an IoT hub.",
      method: "GET",
      path: `${HUB}/jobs`,
      operationId: "IotHubResource_ListJobs",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<JobResponseListResult> =>
          client.iotHubResourceListJobs(hubRef(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_get_job",
      description: "Get the details of a job from an IoT hub.",
      method: "GET",
      path: `${HUB}/jobs/{jobId}`,
      operationId: "IotHubResource_GetJob",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          resourceName: resourceNameSchema,
          jobId: jobIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              resourceName: resourceNameSchema,
              jobId: jobIdSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<JobResponse> =>
            client.iotHubResourceGetJob({ ...hubRef(parsed), jobId: parsed.jobId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_list_keys",
      description: "Get the security metadata for an IoT hub.",
      method: "POST",
      path: `${HUB}/listkeys`,
      operationId: "IotHubResource_ListKeys",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<SharedAccessSignatureAuthorizationRuleListResult> =>
          client.iotHubResourceListKeys(hubRef(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_get_quota_metrics",
      description: "Get the quota metrics for an IoT hub.",
      method: "GET",
      path: `${HUB}/quotaMetrics`,
      operationId: "IotHubResource_GetQuotaMetrics",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<IotHubQuotaMetricInfoListResult> =>
          client.iotHubResourceGetQuotaMetrics(hubRef(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_get_valid_skus",
      description: "Get the list of valid SKUs for an IoT hub.",
      method: "GET",
      path: `${HUB}/skus`,
      operationId: "IotHubResource_GetValidSkus",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<IotHubSkuDescriptionListResult> =>
          client.iotHubResourceGetValidSkus(hubRef(parsed), { apiVersion: parsed.apiVersion })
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
