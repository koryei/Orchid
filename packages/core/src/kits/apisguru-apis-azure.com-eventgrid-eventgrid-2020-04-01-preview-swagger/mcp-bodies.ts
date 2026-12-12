/**
 * Bounded request-body schemas of the Event Grid MCP tools.
 *
 * Every object is strict (unknown keys are rejected), every array is capped and
 * every free-form map is depth-limited, so a hostile tool call cannot smuggle
 * an unbounded payload, a prototype-pollution key or a path traversal into the
 * SDK.
 */
import { z } from "zod";
import { MAX_COLLECTION_SIZE, MAX_IDENTIFIER_LENGTH } from "./mcp-params";
import { boundedLooseValue, boundedRecord } from "./mcp-schema";

const tags = boundedRecord(z.string().max(MAX_IDENTIFIER_LENGTH))
  .optional()
  .describe("Resource tags as a string map.");

const inboundIpRules = z
  .array(
    z
      .object({ action: z.literal("Allow").optional(), ipMask: z.string().max(64).optional() })
      .strict()
      .refine((rule) => rule.ipMask === undefined || /^[0-9a-fA-F:.\/]+$/.test(rule.ipMask), {
        message: "ipMask must be a CIDR address",
      })
  )
  .max(MAX_COLLECTION_SIZE)
  .optional()
  .describe("Inbound IP filtering rules in CIDR notation.");

const inputSchemaEnum = z.enum(["EventGridSchema", "CustomEventSchema", "CloudEventSchemaV1_0"]);
const eventDeliverySchemaEnum = z.enum(["EventGridSchema", "CustomInputSchema", "CloudEventSchemaV1_0"]);

const propertiesMapping = boundedRecord(boundedLooseValue);

const resourceProperties = z
  .object({
    allowTrafficFromAllIPs: z.boolean().optional(),
    inboundIpRules,
    inputSchema: inputSchemaEnum.optional(),
    inputSchemaMapping: propertiesMapping.optional(),
  })
  .strict()
  .optional();

export const domainBody = z
  .object({
    location: z.string().min(1).max(64).describe("Azure region of the domain."),
    tags,
    properties: resourceProperties,
  })
  .strict();

export const domainUpdateBody = z
  .object({ allowTrafficFromAllIPs: z.boolean().optional(), inboundIpRules, tags })
  .strict();

export const domainRegenerateKeyBody = z
  .object({ keyName: z.enum(["key1", "key2"]).describe("Key to regenerate: key1 or key2.") })
  .strict();

export const topicBody = z
  .object({
    location: z.string().min(1).max(64).describe("Azure region of the topic."),
    tags,
    properties: resourceProperties,
  })
  .strict();

export const topicUpdateBody = z
  .object({ allowTrafficFromAllIPs: z.boolean().optional(), inboundIpRules, tags })
  .strict();

export const topicRegenerateKeyBody = z
  .object({ keyName: z.enum(["key1", "key2"]).describe("Key to regenerate: key1 or key2.") })
  .strict();

const destinationSchema = z
  .object({
    endpointType: z
      .enum([
        "WebHook",
        "EventHub",
        "StorageQueue",
        "HybridConnection",
        "ServiceBusQueue",
        "ServiceBusTopic",
        "AzureFunction",
      ])
      .optional(),
    properties: propertiesMapping.optional(),
  })
  .strict();

const deadLetterSchema = z
  .object({ endpointType: z.literal("StorageBlob").optional(), properties: propertiesMapping.optional() })
  .strict();

const filterSchema = z
  .object({
    advancedFilters: z.array(propertiesMapping).max(MAX_COLLECTION_SIZE).optional(),
    includedEventTypes: z.array(z.string().max(MAX_IDENTIFIER_LENGTH)).max(MAX_COLLECTION_SIZE).optional(),
    isSubjectCaseSensitive: z.boolean().optional(),
    subjectBeginsWith: z.string().max(MAX_IDENTIFIER_LENGTH).optional(),
    subjectEndsWith: z.string().max(MAX_IDENTIFIER_LENGTH).optional(),
  })
  .strict();

const retryPolicySchema = z
  .object({
    eventTimeToLiveInMinutes: z.number().int().min(1).max(1440).optional(),
    maxDeliveryAttempts: z.number().int().min(1).max(30).optional(),
  })
  .strict();

export const eventSubscriptionProperties = z
  .object({
    deadLetterDestination: deadLetterSchema.optional(),
    destination: destinationSchema.optional(),
    eventDeliverySchema: eventDeliverySchemaEnum.optional(),
    expirationTimeUtc: z.string().max(64).optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string().max(MAX_IDENTIFIER_LENGTH)).max(MAX_COLLECTION_SIZE).optional(),
    retryPolicy: retryPolicySchema.optional(),
  })
  .strict();

export const eventSubscriptionBody = z.object({ properties: eventSubscriptionProperties.optional(), tags }).strict();

export const eventSubscriptionUpdateBody = eventSubscriptionProperties;

export const emptySchema = z.object({}).strict();

/** Body schema of every operation that carries a JSON request body. */
export const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Domains_Update: domainUpdateBody,
  Domains_CreateOrUpdate: domainBody,
  Domains_RegenerateKey: domainRegenerateKeyBody,
  Topics_Update: topicUpdateBody,
  Topics_CreateOrUpdate: topicBody,
  Topics_RegenerateKey: topicRegenerateKeyBody,
  EventSubscriptions_Update: eventSubscriptionUpdateBody,
  EventSubscriptions_CreateOrUpdate: eventSubscriptionBody,
};
