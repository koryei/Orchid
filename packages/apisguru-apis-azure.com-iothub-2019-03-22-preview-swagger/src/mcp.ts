import { z } from "zod";
import {
  ApiError,
  IotHubClient,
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

/** Semantic MCP server exposing every operation of the Azure IoT Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2019-03-22-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription identifier.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the IoT hub.");
const resourceNameSchema = z.string().min(1).describe("The name of the IoT hub.");
const iotHubNameSchema = z.string().min(1).describe("The IoT Hub to operate on.");
const certificateNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9-._]{1,64}$/)
  .describe("The name of the certificate.");
const eventHubEndpointNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Event Hub-compatible endpoint.");
const consumerGroupNameSchema = z.string().min(1).describe("The name of the consumer group.");
const ifMatchSchema = z.string().min(1).describe("ETag of the resource.");

/** Fields shared by every subscription scoped operation. */
const subscriptionBase = { subscriptionId: subscriptionIdSchema };
/** Fields shared by every resource-group scoped operation. */
const hubBase = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  resourceName: resourceNameSchema,
};

const routingTwinSchema = z
  .object({
    tags: z.record(z.unknown()).optional().describe("Twin tags."),
    properties: z
      .object({
        desired: z.record(z.unknown()).optional().describe("Twin desired properties."),
        reported: z.record(z.unknown()).optional().describe("Twin reported properties."),
      })
      .strict()
      .optional(),
  })
  .strict();

const routingMessageSchema = z
  .object({
    body: z.string().optional().describe("Body of the routing message."),
    appProperties: z.record(z.string()).optional().describe("Application properties."),
    systemProperties: z.record(z.string()).optional().describe("System properties."),
  })
  .strict();

const routePropertiesSchema = z
  .object({
    name: z.string().min(1).describe("The name of the route."),
    endpointNames: z.array(z.string()).min(1).max(1).describe("The endpoints the route targets."),
    source: z.string().min(1).describe("The source the routing rule applies to."),
    isEnabled: z.boolean().describe("Whether the route is enabled."),
    condition: z.string().optional().describe("The condition evaluated for the route."),
  })
  .strict();

const skuInfoSchema = z
  .object({
    name: z.string().min(1).describe("The name of the SKU."),
    tier: z.string().optional().describe("The billing tier."),
    capacity: z.number().int().optional().describe("The number of provisioned units."),
  })
  .strict();

const iotHubPropertiesSchema = z.record(z.unknown()).describe("The properties of the IoT hub.");

const iotHubDescriptionSchema = z
  .object({
    id: z.string().optional().describe("The resource identifier."),
    name: z.string().optional().describe("The resource name."),
    type: z.string().optional().describe("The resource type."),
    location: z.string().min(1).describe("The resource location."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    etag: z.string().optional().describe("The entity tag of the IoT hub."),
    properties: iotHubPropertiesSchema.optional(),
    sku: skuInfoSchema.describe("The SKU of the IoT hub."),
  })
  .strict();

const tagsResourceSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const operationInputsSchema = z
  .object({ name: z.string().min(1).describe("The name of the IoT hub to check.") })
  .strict();

const failoverInputSchema = z
  .object({
    failoverRegion: z.string().min(1).describe("Region the hub will be failed over to."),
  })
  .strict();

const testAllRoutesInputSchema = z
  .object({
    routingSource: z.string().optional().describe("Routing source."),
    message: routingMessageSchema.optional(),
    twin: routingTwinSchema.optional(),
  })
  .strict();

const testRouteInputSchema = z
  .object({
    route: routePropertiesSchema.describe("The route that needs to be tested."),
    message: routingMessageSchema.optional(),
    twin: routingTwinSchema.optional(),
  })
  .strict();

const exportDevicesSchema = z
  .object({
    exportBlobContainerUri: z.string().min(1).describe("The export blob container URI."),
    excludeKeys: z.boolean().describe("Whether keys should be excluded during export."),
  })
  .strict();

const importDevicesSchema = z
  .object({
    inputBlobContainerUri: z.string().min(1).describe("The input blob container URI."),
    outputBlobContainerUri: z.string().min(1).describe("The output blob container URI."),
  })
  .strict();

const certificateBodySchema = z
  .object({
    certificate: z
      .string()
      .optional()
      .describe("Base-64 representation of the X509 leaf certificate or .pem content."),
  })
  .strict();

const certificateVerificationSchema = z
  .object({
    certificate: z
      .string()
      .optional()
      .describe("Base-64 representation of the leaf certificate or .pem content."),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IotHubClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available IoT Hub REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Devices/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "iothub_list_by_subscription",
      description: "Get all the IoT hubs in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
      operationId: "IotHubResource_ListBySubscription",
      inputSchema: z.object(subscriptionBase).strict(),
      handler: (input) =>
        run(
          z.object(subscriptionBase).strict(),
          input,
          async (parsed): Promise<IotHubDescriptionListResult> =>
            client.listBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "iothub_check_name_availability",
      description: "Check if an IoT hub name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
      operationId: "IotHubResource_CheckNameAvailability",
      inputSchema: z.object({ ...subscriptionBase, body: operationInputsSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...subscriptionBase, body: operationInputsSchema }).strict();
        return run(schema, input, async (parsed): Promise<IotHubNameAvailabilityInfo> =>
          client.checkNameAvailability(parsed.subscriptionId, parsed.body as OperationInputs)
        );
      },
    },
    {
      name: "resource_provider_get_subscription_quota",
      description: "Get the number of free and paid IoT hubs in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages",
      operationId: "ResourceProviderCommon_GetSubscriptionQuota",
      inputSchema: z.object(subscriptionBase).strict(),
      handler: (input) =>
        run(
          z.object(subscriptionBase).strict(),
          input,
          async (parsed): Promise<UserSubscriptionQuotaListResult> =>
            client.getSubscriptionQuota(parsed.subscriptionId)
        ),
    },
    {
      name: "iothub_list_by_resource_group",
      description: "Get all the IoT hubs in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
      operationId: "IotHubResource_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
          .strict();
        return run(schema, input, async (parsed): Promise<IotHubDescriptionListResult> =>
          client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        );
      },
    },
    {
      name: "iothub_manual_failover",
      description: "Perform a manual fail over of the given hub.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/failover",
      operationId: "IotHub_ManualFailover",
      inputSchema: z.object({ ...hubBase, iotHubName: iotHubNameSchema, body: failoverInputSchema }).strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, iotHubName: iotHubNameSchema, body: failoverInputSchema })
          .strict();
        return run(schema, input, async (parsed) => {
          await client.manualFailover(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.iotHubName,
            parsed.body as FailoverInput
          );
          return { status: "accepted" };
        });
      },
    },
    {
      name: "iothub_test_all_routes",
      description: "Test all routes configured in this IoT Hub.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testall",
      operationId: "IotHubResource_TestAllRoutes",
      inputSchema: z
        .object({ ...hubBase, iotHubName: iotHubNameSchema, body: testAllRoutesInputSchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, iotHubName: iotHubNameSchema, body: testAllRoutesInputSchema })
          .strict();
        return run(schema, input, async (parsed): Promise<TestAllRoutesResult> =>
          client.testAllRoutes(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.iotHubName,
            parsed.body as TestAllRoutesInput
          )
        );
      },
    },
    {
      name: "iothub_test_route",
      description: "Test the new route for this IoT Hub.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testnew",
      operationId: "IotHubResource_TestRoute",
      inputSchema: z
        .object({ ...hubBase, iotHubName: iotHubNameSchema, body: testRouteInputSchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, iotHubName: iotHubNameSchema, body: testRouteInputSchema })
          .strict();
        return run(schema, input, async (parsed): Promise<TestRouteResult> =>
          client.testRoute(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.iotHubName,
            parsed.body as TestRouteInput
          )
        );
      },
    },
    {
      name: "iothub_get_endpoint_health",
      description: "Get the health of the routing endpoints.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routingEndpointsHealth",
      operationId: "IotHubResource_GetEndpointHealth",
      inputSchema: z.object({ ...hubBase, iotHubName: iotHubNameSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...hubBase, iotHubName: iotHubNameSchema }).strict();
        return run(schema, input, async (parsed): Promise<EndpointHealthDataListResult> =>
          client.getEndpointHealth(parsed.subscriptionId, parsed.resourceGroupName, parsed.iotHubName)
        );
      },
    },
    {
      name: "iothub_delete",
      description: "Delete an IoT hub.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      operationId: "IotHubResource_Delete",
      inputSchema: z.object(hubBase).strict(),
      handler: (input) =>
        run(z.object(hubBase).strict(), input, async (parsed): Promise<IotHubDescription> =>
          client.deleteIotHub(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "iothub_get",
      description: "Get the non-security related metadata of an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      operationId: "IotHubResource_Get",
      inputSchema: z.object(hubBase).strict(),
      handler: (input) =>
        run(z.object(hubBase).strict(), input, async (parsed): Promise<IotHubDescription> =>
          client.getIotHub(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "iothub_update",
      description: "Update the tags of an existing IoT Hub.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      operationId: "IotHubResource_Update",
      inputSchema: z.object({ ...hubBase, body: tagsResourceSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...hubBase, body: tagsResourceSchema }).strict();
        return run(schema, input, async (parsed): Promise<IotHubDescription> =>
          client.updateIotHub(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.body as TagsResource
          )
        );
      },
    },
    {
      name: "iothub_create_or_update",
      description: "Create or update the metadata of an IoT hub.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      operationId: "IotHubResource_CreateOrUpdate",
      inputSchema: z
        .object({ ...hubBase, body: iotHubDescriptionSchema, ifMatch: z.string().optional() })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, body: iotHubDescriptionSchema, ifMatch: z.string().optional() })
          .strict();
        return run(schema, input, async (parsed): Promise<IotHubDescription> =>
          client.createOrUpdateIotHub(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.body as IotHubDescription,
            parsed.ifMatch
          )
        );
      },
    },
    {
      name: "iothub_get_keys_for_key_name",
      description: "Get a shared access policy by name from an IoT hub.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys",
      operationId: "IotHubResource_GetKeysForKeyName",
      inputSchema: z
        .object({ ...hubBase, keyName: z.string().min(1).describe("The shared access policy name.") })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, keyName: z.string().min(1).describe("The shared access policy name.") })
          .strict();
        return run(schema, input, async (parsed): Promise<SharedAccessSignatureAuthorizationRule> =>
          client.getKeysForKeyName(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.keyName
          )
        );
      },
    },
    {
      name: "iothub_get_stats",
      description: "Get the statistics from an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats",
      operationId: "IotHubResource_GetStats",
      inputSchema: z.object(hubBase).strict(),
      handler: (input) =>
        run(z.object(hubBase).strict(), input, async (parsed): Promise<RegistryStatistics> =>
          client.getStats(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "certificates_list_by_iothub",
      description: "Returns the list of certificates.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates",
      operationId: "Certificates_ListByIotHub",
      inputSchema: z.object(hubBase).strict(),
      handler: (input) =>
        run(z.object(hubBase).strict(), input, async (parsed): Promise<CertificateListDescription> =>
          client.listCertificates(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "certificates_delete",
      description: "Deletes an existing X509 certificate or does nothing if it does not exist.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      operationId: "Certificates_Delete",
      inputSchema: z
        .object({ ...hubBase, certificateName: certificateNameSchema, ifMatch: ifMatchSchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, certificateName: certificateNameSchema, ifMatch: ifMatchSchema })
          .strict();
        return run(schema, input, async (parsed) => {
          await client.deleteCertificate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.certificateName,
            parsed.ifMatch
          );
          return { status: "deleted" };
        });
      },
    },
    {
      name: "certificates_get",
      description: "Returns the certificate.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      operationId: "Certificates_Get",
      inputSchema: z.object({ ...hubBase, certificateName: certificateNameSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...hubBase, certificateName: certificateNameSchema }).strict();
        return run(schema, input, async (parsed): Promise<CertificateDescription> =>
          client.getCertificate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.certificateName
          )
        );
      },
    },
    {
      name: "certificates_create_or_update",
      description: "Adds a new certificate or replaces an existing one.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: z
        .object({
          ...hubBase,
          certificateName: certificateNameSchema,
          body: certificateBodySchema,
          ifMatch: z.string().optional(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...hubBase,
            certificateName: certificateNameSchema,
            body: certificateBodySchema,
            ifMatch: z.string().optional(),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<CertificateDescription> =>
          client.createOrUpdateCertificate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.certificateName,
            parsed.body as CertificateBodyDescription,
            parsed.ifMatch
          )
        );
      },
    },
    {
      name: "certificates_generate_verification_code",
      description: "Generates a verification code for the proof of possession flow.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode",
      operationId: "Certificates_GenerateVerificationCode",
      inputSchema: z
        .object({ ...hubBase, certificateName: certificateNameSchema, ifMatch: ifMatchSchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, certificateName: certificateNameSchema, ifMatch: ifMatchSchema })
          .strict();
        return run(schema, input, async (parsed): Promise<CertificateWithNonceDescription> =>
          client.generateVerificationCode(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.certificateName,
            parsed.ifMatch
          )
        );
      },
    },
    {
      name: "certificates_verify",
      description: "Verifies the certificate's private key possession.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify",
      operationId: "Certificates_Verify",
      inputSchema: z
        .object({
          ...hubBase,
          certificateName: certificateNameSchema,
          body: certificateVerificationSchema,
          ifMatch: ifMatchSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...hubBase,
            certificateName: certificateNameSchema,
            body: certificateVerificationSchema,
            ifMatch: ifMatchSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<CertificateDescription> =>
          client.verifyCertificate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.certificateName,
            parsed.body as CertificateVerificationDescription,
            parsed.ifMatch
          )
        );
      },
    },
    {
      name: "iothub_list_eventhub_consumer_groups",
      description: "Get the consumer groups of the Event Hub-compatible endpoint in an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups",
      operationId: "IotHubResource_ListEventHubConsumerGroups",
      inputSchema: z.object({ ...hubBase, eventHubEndpointName: eventHubEndpointNameSchema }).strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, eventHubEndpointName: eventHubEndpointNameSchema })
          .strict();
        return run(schema, input, async (parsed): Promise<EventHubConsumerGroupsListResult> =>
          client.listEventHubConsumerGroups(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.eventHubEndpointName
          )
        );
      },
    },
    {
      name: "iothub_delete_eventhub_consumer_group",
      description: "Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      operationId: "IotHubResource_DeleteEventHubConsumerGroup",
      inputSchema: z
        .object({
          ...hubBase,
          eventHubEndpointName: eventHubEndpointNameSchema,
          name: consumerGroupNameSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...hubBase,
            eventHubEndpointName: eventHubEndpointNameSchema,
            name: consumerGroupNameSchema,
          })
          .strict();
        return run(schema, input, async (parsed) => {
          await client.deleteEventHubConsumerGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.eventHubEndpointName,
            parsed.name
          );
          return { status: "deleted" };
        });
      },
    },
    {
      name: "iothub_get_eventhub_consumer_group",
      description: "Get a consumer group from the Event Hub-compatible endpoint for an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      operationId: "IotHubResource_GetEventHubConsumerGroup",
      inputSchema: z
        .object({
          ...hubBase,
          eventHubEndpointName: eventHubEndpointNameSchema,
          name: consumerGroupNameSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...hubBase,
            eventHubEndpointName: eventHubEndpointNameSchema,
            name: consumerGroupNameSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<EventHubConsumerGroupInfo> =>
          client.getEventHubConsumerGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.eventHubEndpointName,
            parsed.name
          )
        );
      },
    },
    {
      name: "iothub_create_eventhub_consumer_group",
      description: "Add a consumer group to an Event Hub-compatible endpoint in an IoT hub.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      operationId: "IotHubResource_CreateEventHubConsumerGroup",
      inputSchema: z
        .object({
          ...hubBase,
          eventHubEndpointName: eventHubEndpointNameSchema,
          name: consumerGroupNameSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...hubBase,
            eventHubEndpointName: eventHubEndpointNameSchema,
            name: consumerGroupNameSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<EventHubConsumerGroupInfo> =>
          client.createEventHubConsumerGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.eventHubEndpointName,
            parsed.name
          )
        );
      },
    },
    {
      name: "iothub_export_devices",
      description: "Exports all device identities in the IoT hub identity registry to a blob container.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices",
      operationId: "IotHubResource_ExportDevices",
      inputSchema: z.object({ ...hubBase, body: exportDevicesSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...hubBase, body: exportDevicesSchema }).strict();
        return run(schema, input, async (parsed): Promise<JobResponse> =>
          client.exportDevices(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.body as ExportDevicesRequest
          )
        );
      },
    },
    {
      name: "iothub_import_devices",
      description: "Import, update, or delete device identities in the IoT hub identity registry.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices",
      operationId: "IotHubResource_ImportDevices",
      inputSchema: z.object({ ...hubBase, body: importDevicesSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...hubBase, body: importDevicesSchema }).strict();
        return run(schema, input, async (parsed): Promise<JobResponse> =>
          client.importDevices(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.body as ImportDevicesRequest
          )
        );
      },
    },
    {
      name: "iothub_list_jobs",
      description: "Get a list of all the jobs in an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs",
      operationId: "IotHubResource_ListJobs",
      inputSchema: z.object(hubBase).strict(),
      handler: (input) =>
        run(z.object(hubBase).strict(), input, async (parsed): Promise<JobResponseListResult> =>
          client.listJobs(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "iothub_get_job",
      description: "Get the details of a job from an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}",
      operationId: "IotHubResource_GetJob",
      inputSchema: z.object({ ...hubBase, jobId: z.string().min(1).describe("The job identifier.") }).strict(),
      handler: (input) => {
        const schema = z
          .object({ ...hubBase, jobId: z.string().min(1).describe("The job identifier.") })
          .strict();
        return run(schema, input, async (parsed): Promise<JobResponse> =>
          client.getJob(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.jobId
          )
        );
      },
    },
    {
      name: "iothub_list_keys",
      description: "Get the security metadata for an IoT hub.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys",
      operationId: "IotHubResource_ListKeys",
      inputSchema: z.object(hubBase).strict(),
      handler: (input) =>
        run(
          z.object(hubBase).strict(),
          input,
          async (parsed): Promise<SharedAccessSignatureAuthorizationRuleListResult> =>
            client.listKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "iothub_get_quota_metrics",
      description: "Get the quota metrics for an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics",
      operationId: "IotHubResource_GetQuotaMetrics",
      inputSchema: z.object(hubBase).strict(),
      handler: (input) =>
        run(z.object(hubBase).strict(), input, async (parsed): Promise<IotHubQuotaMetricInfoListResult> =>
          client.getQuotaMetrics(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "iothub_get_valid_skus",
      description: "Get the list of valid SKUs for an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus",
      operationId: "IotHubResource_GetValidSkus",
      inputSchema: z.object(hubBase).strict(),
      handler: (input) =>
        run(z.object(hubBase).strict(), input, async (parsed): Promise<IotHubSkuDescriptionListResult> =>
          client.getValidSkus(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IotHubClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IotHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IotHubClient());
