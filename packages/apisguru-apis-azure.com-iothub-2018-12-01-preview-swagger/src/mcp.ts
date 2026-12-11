import { z } from "zod";
import { boundedString, boundedUnknown, safeRecord } from "./limits";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type CertificateBodyDescription,
  type CertificateDescription,
  type CertificateListDescription,
  type CertificateVerificationDescription,
  type ClientOptions,
  type EndpointHealthDataListResult,
  type EventHubConsumerGroupInfo,
  type EventHubConsumerGroupsListResult,
  type ExportDevicesRequest,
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
  type TagsResource,
  type TestAllRoutesInput,
  type TestAllRoutesResult,
  type TestRouteInput,
  type TestRouteResult,
  type UserSubscriptionQuotaListResult,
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

/** Semantic MCP server exposing every operation of the Azure IoT Hub RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2018-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS = "/providers/Microsoft.Devices/operations";
const SUBSCRIPTION_HUBS = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs";
const CHECK_NAME_AVAILABILITY =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability";
const USAGES = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages";
const RESOURCE_GROUP_HUBS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
const HUB = `${RESOURCE_GROUP_HUBS}/{resourceName}`;
const NAMED_HUB = `${RESOURCE_GROUP_HUBS}/{iotHubName}`;
const TEST_ALL_ROUTES = `${NAMED_HUB}/routing/routes/$testall`;
const TEST_ROUTE = `${NAMED_HUB}/routing/routes/$testnew`;
const ROUTING_ENDPOINTS_HEALTH = `${NAMED_HUB}/routingEndpointsHealth`;
const HUB_KEYS = `${HUB}/IotHubKeys/{keyName}/listkeys`;
const HUB_STATS = `${HUB}/IotHubStats`;
const CERTIFICATES = `${HUB}/certificates`;
const CERTIFICATE = `${CERTIFICATES}/{certificateName}`;
const CERTIFICATE_VERIFICATION_CODE = `${CERTIFICATE}/generateVerificationCode`;
const CERTIFICATE_VERIFY = `${CERTIFICATE}/verify`;
const CONSUMER_GROUPS = `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
const CONSUMER_GROUP = `${CONSUMER_GROUPS}/{name}`;
const EXPORT_DEVICES = `${HUB}/exportDevices`;
const IMPORT_DEVICES = `${HUB}/importDevices`;
const JOBS = `${HUB}/jobs`;
const JOB = `${JOBS}/{jobId}`;
const LIST_KEYS = `${HUB}/listkeys`;
const QUOTA_METRICS = `${HUB}/quotaMetrics`;
const SKUS = `${HUB}/skus`;

/** Longest ARM resource name accepted (the API rejects anything longer). */
const MAX_RESOURCE_NAME = 256;

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/, "Must look like 2018-12-01-preview")
  .optional()
  .describe("Client API version query parameter, e.g. 2018-12-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(MAX_RESOURCE_NAME)
  .describe("The subscription identifier that uniquely identifies the Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(MAX_RESOURCE_NAME)
  .describe("The name of the resource group that contains the IoT hub");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(MAX_RESOURCE_NAME)
  .describe("The name of the IoT hub");

const iotHubNameSchema = z
  .string()
  .min(1)
  .max(MAX_RESOURCE_NAME)
  .describe("The IoT hub to be tested");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => !/[\r\n\0]/.test(value), "Must not contain control characters")
  .optional()
  .describe("ETag of the resource sent as the If-Match header");

const subscriptionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupScopeSchema = subscriptionScopeSchema.extend({
  resourceGroupName: resourceGroupNameSchema,
});

const hubScopeSchema = groupScopeSchema.extend({
  resourceName: resourceNameSchema,
});

const namedHubScopeSchema = groupScopeSchema.extend({
  iotHubName: iotHubNameSchema,
});

const tagsSchema = safeRecord(z.string().max(1024), "Resource tags");

const routePropertiesSchema = z
  .object({
    name: z.string().min(1).max(64),
    source: z.string().min(1).max(64),
    endpointNames: z.array(z.string().max(64)).max(20),
    isEnabled: z.boolean(),
    condition: boundedString().optional(),
  })
  .strict();

const routingMessageSchema = z
  .object({
    body: boundedString().optional(),
    appProperties: safeRecord(z.string().max(1024)).optional(),
    systemProperties: safeRecord(z.string().max(1024)).optional(),
  })
  .strict();

const routingTwinSchema = z
  .object({
    tags: safeRecord(boundedUnknown).optional(),
    properties: safeRecord(boundedUnknown).optional(),
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const listBySubscriptionSchema = subscriptionScopeSchema;

const checkNameAvailabilitySchema = subscriptionScopeSchema.extend({
  body: z
    .object({ name: z.string().min(1).max(MAX_RESOURCE_NAME) })
    .strict()
    .describe("Set the name parameter to the name of the IoT hub to check"),
});

const subscriptionQuotaSchema = subscriptionScopeSchema;

const listByResourceGroupSchema = groupScopeSchema;

const testAllRoutesSchema = namedHubScopeSchema.extend({
  body: z
    .object({
      routingSource: z.string().max(64).optional(),
      message: routingMessageSchema.optional(),
      twin: routingTwinSchema.optional(),
    })
    .strict()
    .describe("Input for testing all routes"),
});

const testRouteSchema = namedHubScopeSchema.extend({
  body: z
    .object({
      message: routingMessageSchema.optional(),
      twin: routingTwinSchema.optional(),
      route: routePropertiesSchema,
    })
    .strict()
    .describe("Route that needs to be tested"),
});

const endpointHealthSchema = namedHubScopeSchema;

const deleteHubSchema = hubScopeSchema;

const getHubSchema = hubScopeSchema;

const updateHubSchema = hubScopeSchema.extend({
  body: z
    .object({ tags: tagsSchema.optional() })
    .strict()
    .describe("Updated tag information to set into the IoT hub instance"),
});

const createOrUpdateHubSchema = hubScopeSchema.extend({
  ifMatch: ifMatchSchema,
  body: z
    .object({
      location: z.string().min(1).max(64),
      sku: z
        .object({
          name: z.string().min(1).max(32),
          tier: z.string().max(32).optional(),
          capacity: z.number().int().min(0).max(200).optional(),
        })
        .strict(),
      tags: tagsSchema.optional(),
      etag: z.string().max(256).optional(),
      properties: safeRecord(boundedUnknown).optional(),
    })
    .strict()
    .describe("The IoT hub metadata and security metadata"),
});

const getKeysForKeyNameSchema = hubScopeSchema.extend({
  keyName: z.string().min(1).max(64).describe("The name of the shared access policy"),
});

const getStatsSchema = hubScopeSchema;

const certificatesListSchema = hubScopeSchema;

const certificateScopeSchema = hubScopeSchema.extend({
  certificateName: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9-._]{1,64}$/, "Must match ^[A-Za-z0-9-._]{1,64}$")
    .describe("The name of the certificate"),
  ifMatch: ifMatchSchema,
});

const certificateBodySchema = z
  .object({
    certificate: boundedString(
      "base-64 representation of the X509 leaf certificate .cer file or .pem content"
    ).optional(),
  })
  .strict();

const certificatesCreateOrUpdateSchema = certificateScopeSchema.extend({
  body: certificateBodySchema.describe("The certificate body"),
});

const certificatesGenerateVerificationCodeSchema = certificateScopeSchema;

const certificatesVerifySchema = certificateScopeSchema.extend({
  body: certificateBodySchema.describe("The leaf certificate issued by the verifying certificate"),
});

const consumerGroupsListSchema = hubScopeSchema.extend({
  eventHubEndpointName: z
    .string()
    .min(1)
    .max(64)
    .describe("The name of the Event Hub-compatible endpoint"),
});

const consumerGroupSchema = consumerGroupsListSchema.extend({
  name: z.string().min(1).max(64).describe("The name of the consumer group"),
});

const exportDevicesSchema = hubScopeSchema.extend({
  body: z
    .object({
      exportBlobContainerUri: boundedString().min(1),
      excludeKeys: z.boolean(),
    })
    .strict()
    .describe("The parameters that specify the export devices operation"),
});

const importDevicesSchema = hubScopeSchema.extend({
  body: z
    .object({
      inputBlobContainerUri: boundedString().min(1),
      outputBlobContainerUri: boundedString().min(1),
    })
    .strict()
    .describe("The parameters that specify the import devices operation"),
});

const listJobsSchema = hubScopeSchema;

const getJobSchema = hubScopeSchema.extend({
  jobId: z.string().min(1).max(64).describe("The job identifier"),
});

const listKeysSchema = hubScopeSchema;

const quotaMetricsSchema = hubScopeSchema;

const validSkusSchema = hubScopeSchema;

/**
 * Serialize a handler result. Strings are scrubbed of credential shapes and a
 * value that cannot be serialized degrades to a marker instead of leaking an
 * internal error.
 */
function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = redactSecrets(data);
  } else {
    try {
      text = JSON.stringify(data) ?? "null";
    } catch {
      text = "null";
    }
  }
  return { content: [{ type: "text", text }] };
}

/**
 * Convert any failure into a redacted tool result. Validation issues are
 * summarized by path, and transport/API messages are scrubbed so a bearer
 * token can never appear in the MCP output.
 */
function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues
      .slice(0, 8)
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${redactSecrets(detail.join("; "))}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
      description: `Lists all of the available IoT Hub REST API operations from GET ${OPERATIONS}.`,
      method: "GET",
      path: OPERATIONS,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_list_by_subscription",
      description: `Get all the IoT hubs in a subscription from GET ${SUBSCRIPTION_HUBS}.`,
      method: "GET",
      path: SUBSCRIPTION_HUBS,
      operationId: "IotHubResource_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<IotHubDescriptionListResult> =>
          client.iotHubResourceListBySubscription(parsed)
        ),
    },
    {
      name: "iot_hub_resource_check_name_availability",
      description: `Check if an IoT hub name is available from POST ${CHECK_NAME_AVAILABILITY}.`,
      method: "POST",
      path: CHECK_NAME_AVAILABILITY,
      operationId: "IotHubResource_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<IotHubNameAvailabilityInfo> =>
          client.iotHubResourceCheckNameAvailability({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            body: { name: parsed.body.name } satisfies OperationInputs,
          })
        ),
    },
    {
      name: "resource_provider_common_get_subscription_quota",
      description: `Get the number of free and paid IoT hubs in the subscription from GET ${USAGES}.`,
      method: "GET",
      path: USAGES,
      operationId: "ResourceProviderCommon_GetSubscriptionQuota",
      inputSchema: subscriptionQuotaSchema,
      handler: (input) =>
        run(subscriptionQuotaSchema, input, async (parsed): Promise<UserSubscriptionQuotaListResult> =>
          client.resourceProviderCommonGetSubscriptionQuota(parsed)
        ),
    },
    {
      name: "iot_hub_resource_list_by_resource_group",
      description: `Get all the IoT hubs in a resource group from GET ${RESOURCE_GROUP_HUBS}.`,
      method: "GET",
      path: RESOURCE_GROUP_HUBS,
      operationId: "IotHubResource_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<IotHubDescriptionListResult> =>
          client.iotHubResourceListByResourceGroup(parsed)
        ),
    },
    {
      name: "iot_hub_resource_test_all_routes",
      description: `Test all routes configured in this IoT hub from POST ${TEST_ALL_ROUTES}.`,
      method: "POST",
      path: TEST_ALL_ROUTES,
      operationId: "IotHubResource_TestAllRoutes",
      inputSchema: testAllRoutesSchema,
      handler: (input) =>
        run(testAllRoutesSchema, input, async (parsed): Promise<TestAllRoutesResult> =>
          client.iotHubResourceTestAllRoutes({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            iotHubName: parsed.iotHubName,
            apiVersion: parsed.apiVersion,
            body: parsed.body satisfies TestAllRoutesInput,
          })
        ),
    },
    {
      name: "iot_hub_resource_test_route",
      description: `Test the new route for this IoT hub from POST ${TEST_ROUTE}.`,
      method: "POST",
      path: TEST_ROUTE,
      operationId: "IotHubResource_TestRoute",
      inputSchema: testRouteSchema,
      handler: (input) =>
        run(testRouteSchema, input, async (parsed): Promise<TestRouteResult> =>
          client.iotHubResourceTestRoute({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            iotHubName: parsed.iotHubName,
            apiVersion: parsed.apiVersion,
            body: parsed.body satisfies TestRouteInput,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_endpoint_health",
      description: `Get the health for routing endpoints from GET ${ROUTING_ENDPOINTS_HEALTH}.`,
      method: "GET",
      path: ROUTING_ENDPOINTS_HEALTH,
      operationId: "IotHubResource_GetEndpointHealth",
      inputSchema: endpointHealthSchema,
      handler: (input) =>
        run(endpointHealthSchema, input, async (parsed): Promise<EndpointHealthDataListResult> =>
          client.iotHubResourceGetEndpointHealth(parsed)
        ),
    },
    {
      name: "iot_hub_resource_delete",
      description: `Delete an IoT hub with DELETE ${HUB}.`,
      method: "DELETE",
      path: HUB,
      operationId: "IotHubResource_Delete",
      inputSchema: deleteHubSchema,
      handler: (input) =>
        run(deleteHubSchema, input, async (parsed): Promise<IotHubDescription | undefined> =>
          client.iotHubResourceDelete(parsed)
        ),
    },
    {
      name: "iot_hub_resource_get",
      description: `Get the non-security related metadata of an IoT hub from GET ${HUB}.`,
      method: "GET",
      path: HUB,
      operationId: "IotHubResource_Get",
      inputSchema: getHubSchema,
      handler: (input) =>
        run(getHubSchema, input, async (parsed): Promise<IotHubDescription> =>
          client.iotHubResourceGet(parsed)
        ),
    },
    {
      name: "iot_hub_resource_update",
      description: `Update an existing IoT Hub tags with PATCH ${HUB}. To update other fields use the create or update operation.`,
      method: "PATCH",
      path: HUB,
      operationId: "IotHubResource_Update",
      inputSchema: updateHubSchema,
      handler: (input) =>
        run(updateHubSchema, input, async (parsed): Promise<IotHubDescription> =>
          client.iotHubResourceUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: { tags: parsed.body.tags } satisfies TagsResource,
          })
        ),
    },
    {
      name: "iot_hub_resource_create_or_update",
      description: `Create or update the metadata of an IoT hub with PUT ${HUB}.`,
      method: "PUT",
      path: HUB,
      operationId: "IotHubResource_CreateOrUpdate",
      inputSchema: createOrUpdateHubSchema,
      handler: (input) =>
        run(createOrUpdateHubSchema, input, async (parsed): Promise<IotHubDescription> =>
          client.iotHubResourceCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            body: parsed.body satisfies IotHubDescription,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_keys_for_key_name",
      description: `Get a shared access policy by name from an IoT hub from POST ${HUB_KEYS}.`,
      method: "POST",
      path: HUB_KEYS,
      operationId: "IotHubResource_GetKeysForKeyName",
      inputSchema: getKeysForKeyNameSchema,
      handler: (input) =>
        run(
          getKeysForKeyNameSchema,
          input,
          async (parsed): Promise<SharedAccessSignatureAuthorizationRule> =>
            client.iotHubResourceGetKeysForKeyName({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              keyName: parsed.keyName,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_stats",
      description: `Get the statistics from an IoT hub from GET ${HUB_STATS}.`,
      method: "GET",
      path: HUB_STATS,
      operationId: "IotHubResource_GetStats",
      inputSchema: getStatsSchema,
      handler: (input) =>
        run(getStatsSchema, input, async (parsed): Promise<RegistryStatistics> =>
          client.iotHubResourceGetStats(parsed)
        ),
    },
    {
      name: "certificates_list_by_iot_hub",
      description: `Returns the list of certificates from GET ${CERTIFICATES}.`,
      method: "GET",
      path: CERTIFICATES,
      operationId: "Certificates_ListByIotHub",
      inputSchema: certificatesListSchema,
      handler: (input) =>
        run(certificatesListSchema, input, async (parsed): Promise<CertificateListDescription> =>
          client.certificatesListByIotHub(parsed)
        ),
    },
    {
      name: "certificates_delete",
      description: `Deletes an existing X509 certificate or does nothing if it does not exist with DELETE ${CERTIFICATE}.`,
      method: "DELETE",
      path: CERTIFICATE,
      operationId: "Certificates_Delete",
      inputSchema: certificateScopeSchema,
      handler: (input) =>
        run(certificateScopeSchema, input, async (parsed): Promise<void> =>
          client.certificatesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            certificateName: parsed.certificateName,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "certificates_get",
      description: `Returns the certificate from GET ${CERTIFICATE}.`,
      method: "GET",
      path: CERTIFICATE,
      operationId: "Certificates_Get",
      inputSchema: certificateScopeSchema,
      handler: (input) =>
        run(certificateScopeSchema, input, async (parsed): Promise<CertificateDescription> =>
          client.certificatesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            certificateName: parsed.certificateName,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "certificates_create_or_update",
      description: `Adds new or replaces existing certificate with PUT ${CERTIFICATE}.`,
      method: "PUT",
      path: CERTIFICATE,
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: certificatesCreateOrUpdateSchema,
      handler: (input) =>
        run(certificatesCreateOrUpdateSchema, input, async (parsed): Promise<CertificateDescription> =>
          client.certificatesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            certificateName: parsed.certificateName,
            ifMatch: parsed.ifMatch,
            body: parsed.body satisfies CertificateBodyDescription,
          })
        ),
    },
    {
      name: "certificates_generate_verification_code",
      description: `Generates verification code for the proof of possession flow from POST ${CERTIFICATE_VERIFICATION_CODE}.`,
      method: "POST",
      path: CERTIFICATE_VERIFICATION_CODE,
      operationId: "Certificates_GenerateVerificationCode",
      inputSchema: certificatesGenerateVerificationCodeSchema,
      handler: (input) =>
        run(
          certificatesGenerateVerificationCodeSchema,
          input,
          async (parsed): Promise<CertificateDescription> =>
            client.certificatesGenerateVerificationCode({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              certificateName: parsed.certificateName,
              ifMatch: parsed.ifMatch,
            })
        ),
    },
    {
      name: "certificates_verify",
      description: `Verifies the certificate's private key possession by providing the leaf cert from POST ${CERTIFICATE_VERIFY}.`,
      method: "POST",
      path: CERTIFICATE_VERIFY,
      operationId: "Certificates_Verify",
      inputSchema: certificatesVerifySchema,
      handler: (input) =>
        run(certificatesVerifySchema, input, async (parsed): Promise<CertificateDescription> =>
          client.certificatesVerify({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            certificateName: parsed.certificateName,
            ifMatch: parsed.ifMatch,
            body: parsed.body satisfies CertificateVerificationDescription,
          })
        ),
    },
    {
      name: "iot_hub_resource_list_event_hub_consumer_groups",
      description: `Get a list of the consumer groups in the Event Hub-compatible endpoint from GET ${CONSUMER_GROUPS}.`,
      method: "GET",
      path: CONSUMER_GROUPS,
      operationId: "IotHubResource_ListEventHubConsumerGroups",
      inputSchema: consumerGroupsListSchema,
      handler: (input) =>
        run(
          consumerGroupsListSchema,
          input,
          async (parsed): Promise<EventHubConsumerGroupsListResult> =>
            client.iotHubResourceListEventHubConsumerGroups({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              eventHubEndpointName: parsed.eventHubEndpointName,
            })
        ),
    },
    {
      name: "iot_hub_resource_delete_event_hub_consumer_group",
      description: `Delete a consumer group from an Event Hub-compatible endpoint with DELETE ${CONSUMER_GROUP}.`,
      method: "DELETE",
      path: CONSUMER_GROUP,
      operationId: "IotHubResource_DeleteEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<void> =>
          client.iotHubResourceDeleteEventHubConsumerGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            eventHubEndpointName: parsed.eventHubEndpointName,
            name: parsed.name,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_event_hub_consumer_group",
      description: `Get a consumer group from the Event Hub-compatible endpoint from GET ${CONSUMER_GROUP}.`,
      method: "GET",
      path: CONSUMER_GROUP,
      operationId: "IotHubResource_GetEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<EventHubConsumerGroupInfo> =>
          client.iotHubResourceGetEventHubConsumerGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            eventHubEndpointName: parsed.eventHubEndpointName,
            name: parsed.name,
          })
        ),
    },
    {
      name: "iot_hub_resource_create_event_hub_consumer_group",
      description: `Add a consumer group to an Event Hub-compatible endpoint with PUT ${CONSUMER_GROUP}.`,
      method: "PUT",
      path: CONSUMER_GROUP,
      operationId: "IotHubResource_CreateEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<EventHubConsumerGroupInfo> =>
          client.iotHubResourceCreateEventHubConsumerGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            eventHubEndpointName: parsed.eventHubEndpointName,
            name: parsed.name,
          })
        ),
    },
    {
      name: "iot_hub_resource_export_devices",
      description: `Exports all the device identities in the IoT hub identity registry to an Azure Storage blob container from POST ${EXPORT_DEVICES}.`,
      method: "POST",
      path: EXPORT_DEVICES,
      operationId: "IotHubResource_ExportDevices",
      inputSchema: exportDevicesSchema,
      handler: (input) =>
        run(exportDevicesSchema, input, async (parsed): Promise<JobResponse> =>
          client.iotHubResourceExportDevices({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body satisfies ExportDevicesRequest,
          })
        ),
    },
    {
      name: "iot_hub_resource_import_devices",
      description: `Import, update, or delete device identities in the IoT hub identity registry from a blob with POST ${IMPORT_DEVICES}.`,
      method: "POST",
      path: IMPORT_DEVICES,
      operationId: "IotHubResource_ImportDevices",
      inputSchema: importDevicesSchema,
      handler: (input) =>
        run(importDevicesSchema, input, async (parsed): Promise<JobResponse> =>
          client.iotHubResourceImportDevices({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body satisfies ImportDevicesRequest,
          })
        ),
    },
    {
      name: "iot_hub_resource_list_jobs",
      description: `Get a list of all the jobs in an IoT hub from GET ${JOBS}.`,
      method: "GET",
      path: JOBS,
      operationId: "IotHubResource_ListJobs",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed): Promise<JobResponseListResult> =>
          client.iotHubResourceListJobs(parsed)
        ),
    },
    {
      name: "iot_hub_resource_get_job",
      description: `Get the details of a job from an IoT hub from GET ${JOB}.`,
      method: "GET",
      path: JOB,
      operationId: "IotHubResource_GetJob",
      inputSchema: getJobSchema,
      handler: (input) =>
        run(getJobSchema, input, async (parsed): Promise<JobResponse> =>
          client.iotHubResourceGetJob({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            jobId: parsed.jobId,
          })
        ),
    },
    {
      name: "iot_hub_resource_list_keys",
      description: `Get the security metadata for an IoT hub from POST ${LIST_KEYS}.`,
      method: "POST",
      path: LIST_KEYS,
      operationId: "IotHubResource_ListKeys",
      inputSchema: listKeysSchema,
      handler: (input) =>
        run(
          listKeysSchema,
          input,
          async (parsed): Promise<SharedAccessSignatureAuthorizationRuleListResult> =>
            client.iotHubResourceListKeys(parsed)
        ),
    },
    {
      name: "iot_hub_resource_get_quota_metrics",
      description: `Get the quota metrics for an IoT hub from GET ${QUOTA_METRICS}.`,
      method: "GET",
      path: QUOTA_METRICS,
      operationId: "IotHubResource_GetQuotaMetrics",
      inputSchema: quotaMetricsSchema,
      handler: (input) =>
        run(quotaMetricsSchema, input, async (parsed): Promise<IotHubQuotaMetricInfoListResult> =>
          client.iotHubResourceGetQuotaMetrics(parsed)
        ),
    },
    {
      name: "iot_hub_resource_get_valid_skus",
      description: `Get the list of valid SKUs for an IoT hub from GET ${SKUS}.`,
      method: "GET",
      path: SKUS,
      operationId: "IotHubResource_GetValidSkus",
      inputSchema: validSkusSchema,
      handler: (input) =>
        run(validSkusSchema, input, async (parsed): Promise<IotHubSkuDescriptionListResult> =>
          client.iotHubResourceGetValidSkus(parsed)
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
        return {
          content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name.slice(0, 64))}` }],
          isError: true,
        };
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
