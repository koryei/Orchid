/**
 * Strict Zod input schemas of the MCP tool catalogue.
 *
 * Every tool input is an object with `additionalProperties: false` semantics
 * (`.strict()`), so a typo or an unexpected field is refused instead of being
 * silently forwarded to the API.
 */
import { z } from "zod";

const PATH_NAME = /^[-\w.()]+$/;

/** The Microsoft Azure subscription id. */
export const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

/** The resource group that holds the Time Series Insights resource. */
export const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(PATH_NAME)
  .describe("The name of the resource group to which the Time Series Insights resource belongs");

/** The name of a Time Series Insights environment. */
export const environmentNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(PATH_NAME)
  .describe("The name of the Time Series Insights environment");

/** The name of a Time Series Insights access policy. */
export const accessPolicyNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(PATH_NAME)
  .describe("The name of the Time Series Insights access policy");

/** The name of a Time Series Insights event source. */
export const eventSourceNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(PATH_NAME)
  .describe("The name of the Time Series Insights event source");

/** The name of a Time Series Insights reference data set. */
export const referenceDataSetNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[A-Za-z0-9]/)
  .describe("The name of the Time Series Insights reference data set");

/** Client API version override. */
export const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-08-15-preview)");

/** `Operations_List` input. */
export const providerSchema = z.object({ apiVersion: apiVersionSchema }).strict();

/** `Environments_ListBySubscription` input. */
export const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

/** Input of an operation scoped to one environment. */
export const environmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

/** `Environments_Get` input, which adds the `$expand` query parameter. */
export const environmentGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Set to status to include the status of the environment's internal services"),
    apiVersion: apiVersionSchema,
  })
  .strict();

/** Input of an operation scoped to one access policy. */
export const accessPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    accessPolicyName: accessPolicyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

/** Input of an operation scoped to one event source. */
export const eventSourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    eventSourceName: eventSourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

/** Input of an operation scoped to one reference data set. */
export const referenceDataSetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    referenceDataSetName: referenceDataSetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Key-value pairs of additional properties");

const skuSchema = z
  .object({
    name: z.enum(["S1", "S2", "P1", "L1"]).describe("The name of the SKU"),
    capacity: z
      .number()
      .int()
      .min(1)
      .max(10)
      .describe("The capacity of the SKU; can be scaled out after creation"),
  })
  .strict();

const timeSeriesIdPropertySchema = z
  .object({
    name: z.string().min(1).describe("The name of the property"),
    type: z.enum(["String"]).optional().describe("The type of the property"),
  })
  .strict();

const standardEnvironmentPropertiesSchema = z
  .object({
    dataRetentionTime: z
      .string()
      .min(1)
      .describe("ISO8601 timespan with the minimum number of days events are retained"),
    partitionKeyProperties: z.array(timeSeriesIdPropertySchema).optional(),
    storageLimitExceededBehavior: z.enum(["PurgeOldData", "PauseIngress"]).optional(),
  })
  .strict();

const longTermEnvironmentPropertiesSchema = z
  .object({
    storageConfiguration: z
      .object({
        accountName: z.string().min(1).describe("The storage account holding long term data"),
        managementKey: z.string().min(1).describe("The management key granting write access"),
      })
      .strict(),
    timeSeriesIdProperties: z.array(timeSeriesIdPropertySchema),
    warmStoreConfiguration: z
      .object({ dataRetention: z.string().min(1) })
      .strict()
      .optional(),
  })
  .strict();

const environmentBodySchema = z.discriminatedUnion("kind", [
  z
    .object({
      location: z.string().min(1).describe("The location of the resource"),
      tags: tagsSchema,
      kind: z.literal("Standard"),
      sku: skuSchema,
      properties: standardEnvironmentPropertiesSchema,
    })
    .strict(),
  z
    .object({
      location: z.string().min(1).describe("The location of the resource"),
      tags: tagsSchema,
      kind: z.literal("LongTerm"),
      sku: skuSchema,
      properties: longTermEnvironmentPropertiesSchema,
    })
    .strict(),
]);

/** `Environments_CreateOrUpdate` input. */
export const environmentCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    environment: environmentBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentUpdateBodySchema = z
  .object({
    tags: tagsSchema,
    sku: skuSchema.optional(),
    properties: z
      .object({
        dataRetentionTime: z.string().min(1).optional(),
        partitionKeyProperties: z.array(timeSeriesIdPropertySchema).optional(),
        storageLimitExceededBehavior: z.enum(["PurgeOldData", "PauseIngress"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** `Environments_Update` input. */
export const environmentUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    parameters: environmentUpdateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accessPolicyPropertiesSchema = z
  .object({
    description: z.string().optional().describe("A description of the access policy"),
    roles: z.array(z.enum(["Reader", "Contributor"])).optional(),
    principalObjectId: z.string().min(1).optional().describe("The AAD objectId of the principal"),
  })
  .strict();

/** `AccessPolicies_CreateOrUpdate` input. */
export const accessPolicyCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    accessPolicyName: accessPolicyNameSchema,
    parameters: z.object({ properties: accessPolicyPropertiesSchema }).strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

/** `AccessPolicies_Update` input. */
export const accessPolicyUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    accessPolicyName: accessPolicyNameSchema,
    parameters: z
      .object({
        properties: z
          .object({
            description: z.string().optional(),
            roles: z.array(z.enum(["Reader", "Contributor"])).optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const localTimestampSchema = z
  .object({
    format: z.enum(["Embedded", "Iana", "TimeSpan"]).optional(),
    timeZoneOffset: z.object({ propertyName: z.string().min(1).optional() }).strict().optional(),
  })
  .strict();

const eventHubPropertiesSchema = z
  .object({
    eventSourceResourceId: z.string().min(1).describe("The ARM resource id of the event source"),
    serviceBusNamespace: z.string().min(1),
    eventHubName: z.string().min(1),
    consumerGroupName: z.string().min(1),
    keyName: z.string().min(1),
    sharedAccessKey: z.string().min(1).describe("The SAS key granting read access"),
    timestampPropertyName: z.string().optional(),
  })
  .strict();

const iotHubPropertiesSchema = z
  .object({
    eventSourceResourceId: z.string().min(1).describe("The ARM resource id of the event source"),
    iotHubName: z.string().min(1),
    consumerGroupName: z.string().min(1),
    keyName: z.string().min(1),
    sharedAccessKey: z.string().min(1).describe("The SAS key granting read access"),
    timestampPropertyName: z.string().optional(),
  })
  .strict();

const eventSourceBodySchema = z.discriminatedUnion("kind", [
  z
    .object({
      location: z.string().min(1),
      tags: tagsSchema,
      kind: z.literal("Microsoft.EventHub"),
      properties: eventHubPropertiesSchema,
    })
    .strict(),
  z
    .object({
      location: z.string().min(1),
      tags: tagsSchema,
      kind: z.literal("Microsoft.IoTHub"),
      properties: iotHubPropertiesSchema,
    })
    .strict(),
]);

/** `EventSources_CreateOrUpdate` input. */
export const eventSourceCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    eventSourceName: eventSourceNameSchema,
    eventSource: eventSourceBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventSourceUpdateBodySchema = z
  .object({
    tags: tagsSchema,
    properties: z
      .object({
        sharedAccessKey: z.string().min(1).optional(),
        timestampPropertyName: z.string().optional(),
        localTimestamp: localTimestampSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** `EventSources_Update` input. */
export const eventSourceUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    eventSourceName: eventSourceNameSchema,
    parameters: eventSourceUpdateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const referenceDataSetKeyPropertySchema = z
  .object({
    name: z.string().min(1).describe("The name of the key property"),
    type: z.enum(["String", "Double", "Bool", "DateTime"]).optional(),
  })
  .strict();

const referenceDataSetPropertiesSchema = z
  .object({
    dataStringComparisonBehavior: z.enum(["Ordinal", "OrdinalIgnoreCase"]).optional(),
    keyProperties: z.array(referenceDataSetKeyPropertySchema),
  })
  .strict();

/** `ReferenceDataSets_CreateOrUpdate` input. */
export const referenceDataSetCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    referenceDataSetName: referenceDataSetNameSchema,
    parameters: z
      .object({
        location: z.string().min(1),
        tags: tagsSchema,
        properties: referenceDataSetPropertiesSchema,
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

/** `ReferenceDataSets_Update` input. */
export const referenceDataSetUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    referenceDataSetName: referenceDataSetNameSchema,
    parameters: z.object({ tags: tagsSchema }).strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();
