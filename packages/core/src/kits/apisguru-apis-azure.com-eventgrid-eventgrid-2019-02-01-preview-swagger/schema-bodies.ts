/**
 * Zod schemas of the request and response bodies of the Event Grid RP.
 *
 * Optional members of a body stay optional so a partial PATCH or a minimal PUT
 * is accepted, while every nested object remains strict.
 */
import { z } from "zod";
import { MAX_COLLECTION, MAX_NAME, MAX_TEXT, keyName, tags } from "./schema-params";

/** Makes every member of a shape optional, keeping each schema intact. */
function optional(shape: Record<string, z.ZodTypeAny>): Record<string, z.ZodTypeAny> {
  const out: Record<string, z.ZodTypeAny> = {};
  for (const [key, schema] of Object.entries(shape)) {
    out[key] = schema.optional();
  }
  return out;
}

const inputSchemaMapping = z
  .object({
    inputSchemaMappingType: z.literal("Json").optional().describe("Type of the custom mapping"),
    properties: z
      .object(
        optional({
          dataVersion: z.object(optional({ sourceField: z.string().max(MAX_NAME), defaultValue: z.string().max(MAX_TEXT) })).strict(),
          eventTime: z.object(optional({ sourceField: z.string().max(MAX_NAME) })).strict(),
          eventType: z.object(optional({ sourceField: z.string().max(MAX_NAME), defaultValue: z.string().max(MAX_TEXT) })).strict(),
          id: z.object(optional({ sourceField: z.string().max(MAX_NAME) })).strict(),
          subject: z.object(optional({ sourceField: z.string().max(MAX_NAME), defaultValue: z.string().max(MAX_TEXT) })).strict(),
          topic: z.object(optional({ sourceField: z.string().max(MAX_NAME) })).strict(),
        })
      )
      .strict()
      .optional(),
  })
  .strict();

const resourceProperties = z
  .object(
    optional({
      endpoint: z.string().max(MAX_TEXT).describe("Endpoint for the resource"),
      inputSchema: z
        .enum(["EventGridSchema", "CustomEventSchema", "CloudEventV01Schema"])
        .describe("Format expected for incoming events"),
      inputSchemaMapping,
      provisioningState: z
        .enum(["Creating", "Updating", "Deleting", "Succeeded", "Canceled", "Failed"])
        .describe("Provisioning state of the resource"),
    })
  )
  .strict();

const trackedResource = { location: z.string().min(1).max(MAX_NAME).describe("Location of the resource"), tags };

/** Body of `Topics_CreateOrUpdate`. */
export const topicBody = z
  .object(optional({ ...trackedResource, properties: resourceProperties }))
  .strict()
  .describe("The Event Grid topic definition");

/** Body of `Topics_Update`. */
export const topicUpdateBody = z.object(optional({ tags })).strict().describe("Properties to update on the topic");

/** Body of `Domains_CreateOrUpdate`. */
export const domainBody = z
  .object(optional({ ...trackedResource, properties: resourceProperties }))
  .strict()
  .describe("The Event Grid domain definition");

/** Body of `Domains_Update`. */
export const domainUpdateBody = z.object(optional({ tags })).strict().describe("Properties to update on the domain");

/** Body of `Topics_RegenerateKey`. */
export const topicKeyBody = z.object({ keyName: keyName("topic") }).strict();

/** Body of `Domains_RegenerateKey`. */
export const domainKeyBody = z.object({ keyName: keyName("domain") }).strict();

const advancedFilter = z
  .object(
    optional({
      key: z.string().max(MAX_NAME).describe("Field of the event used for filtering"),
      operatorType: z
        .enum([
          "NumberIn",
          "NumberNotIn",
          "NumberLessThan",
          "NumberGreaterThan",
          "NumberLessThanOrEquals",
          "NumberGreaterThanOrEquals",
          "BoolEquals",
          "StringIn",
          "StringNotIn",
          "StringBeginsWith",
          "StringEndsWith",
          "StringContains",
        ])
        .describe("Operator used for filtering"),
      value: z.union([z.string().max(MAX_TEXT), z.number(), z.boolean()]).describe("Single comparison value"),
      values: z.array(z.union([z.string().max(MAX_TEXT), z.number()])).max(MAX_COLLECTION).describe("Set of comparison values"),
    })
  )
  .strict();

const eventSubscriptionFilter = z
  .object(
    optional({
      advancedFilters: z.array(advancedFilter).max(MAX_COLLECTION),
      includedEventTypes: z.array(z.string().max(MAX_NAME)).max(MAX_COLLECTION),
      isSubjectCaseSensitive: z.boolean(),
      subjectBeginsWith: z.string().max(MAX_TEXT),
      subjectEndsWith: z.string().max(MAX_TEXT),
    })
  )
  .strict();

const retryPolicy = z
  .object(optional({ eventTimeToLiveInMinutes: z.number().int(), maxDeliveryAttempts: z.number().int() }))
  .strict();

const destination = z
  .object({
    endpointType: z.enum(["WebHook", "EventHub", "StorageQueue", "HybridConnection", "ServiceBusQueue"]),
    properties: z
      .object(
        optional({
          endpointUrl: z.string().max(MAX_TEXT),
          queueName: z.string().max(MAX_NAME),
          resourceId: z.string().max(MAX_TEXT),
        })
      )
      .strict()
      .optional(),
  })
  .strict();

const deadLetterDestination = z
  .object({
    endpointType: z.literal("StorageBlob"),
    properties: z
      .object(optional({ blobContainerName: z.string().max(MAX_NAME), resourceId: z.string().max(MAX_TEXT) }))
      .strict()
      .optional(),
  })
  .strict();

const eventDeliverySchema = z.enum(["EventGridSchema", "CloudEventV01Schema", "CustomInputSchema"]);

const subscriptionProperties = optional({
  deadLetterDestination,
  destination,
  eventDeliverySchema,
  expirationTimeUtc: z.string().max(64),
  filter: eventSubscriptionFilter,
  labels: z.array(z.string().max(MAX_NAME)).max(20),
  retryPolicy,
});

/** Body of `EventSubscriptions_CreateOrUpdate`. */
export const eventSubscriptionBody = z
  .object({ properties: z.object(subscriptionProperties).strict().optional() })
  .strict()
  .describe("Event subscription properties containing destination and filter information");

/** Body of `EventSubscriptions_Update`. */
export const eventSubscriptionUpdateBody = z
  .object(subscriptionProperties)
  .strict()
  .describe("Updated event subscription information");
