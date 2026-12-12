/**
 * Strict Zod request-body schemas of the Event Hubs write operations, keyed by
 * operation id. They live here (not in the package) so the generated package
 * stays a thin surface while the MCP tools keep rejecting malformed bodies.
 */
import { z } from "zod";

const authorizationRuleBody = z
  .object({
    properties: z
      .object({
        rights: z.array(z.enum(["Manage", "Send", "Listen"])).max(3).describe("The rights associated with the rule."),
      })
      .strict()
      .describe("Properties supplied to create or update AuthorizationRule"),
  })
  .strict()
  .describe("The shared access AuthorizationRule.");

const regenerateKeyBody = z
  .object({
    key: z.string().max(256).optional().describe("Optional key value; auto-generated when omitted."),
    keyType: z.enum(["PrimaryKey", "SecondaryKey"]).describe("The access key to regenerate."),
  })
  .strict()
  .describe("Parameters supplied to the regenerate Authorization Rule operation.");

const nameAvailabilityBody = z
  .object({
    name: z.string().min(1).max(256).describe("Name to check the namespace name availability."),
  })
  .strict()
  .describe("Parameters supplied to check Namespace name availability.");

const skuSchema = z
  .object({
    capacity: z.number().int().min(0).max(20).optional().describe("The Event Hubs throughput units."),
    name: z.enum(["Basic", "Standard"]).optional().describe("Name of this SKU."),
    tier: z.enum(["Basic", "Standard"]).optional().describe("The billing tier of this particular SKU."),
  })
  .strict();

const namespaceBody = z
  .object({
    location: z.string().max(256).optional().describe("Resource location."),
    tags: z.record(z.string().max(256)).optional().describe("Resource tags."),
    sku: skuSchema.optional(),
    properties: z
      .object({
        isAutoInflateEnabled: z.boolean().optional().describe("Whether AutoInflate is enabled."),
        kafkaEnabled: z.boolean().optional().describe("Whether Kafka is enabled."),
        maximumThroughputUnits: z
          .number()
          .int()
          .min(0)
          .max(20)
          .optional()
          .describe("Upper limit of throughput units when AutoInflate is enabled."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to create or update a namespace.");

const captureDescriptionSchema = z
  .object({
    enabled: z.boolean().optional().describe("Whether capture description is enabled."),
    encoding: z.enum(["Avro", "AvroDeflate"]).optional(),
    intervalInSeconds: z.number().int().min(60).max(900).optional(),
    sizeLimitInBytes: z.number().int().min(10485760).max(524288000).optional(),
    skipEmptyArchives: z.boolean().optional(),
    destination: z
      .object({
        name: z.string().max(256).optional(),
        properties: z
          .object({
            archiveNameFormat: z.string().max(1024).optional(),
            blobContainer: z.string().max(256).optional(),
            storageAccountResourceId: z.string().max(2048).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const eventHubBody = z
  .object({
    properties: z
      .object({
        captureDescription: captureDescriptionSchema.optional(),
        messageRetentionInDays: z.number().int().min(1).optional(),
        partitionCount: z.number().int().min(1).optional(),
        status: z
          .enum([
            "Active",
            "Disabled",
            "Restoring",
            "SendDisabled",
            "ReceiveDisabled",
            "Creating",
            "Deleting",
            "Renaming",
            "Unknown",
          ])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to create an Event Hub resource.");

const consumerGroupBody = z
  .object({
    properties: z
      .object({
        userMetadata: z
          .string()
          .max(1024)
          .optional()
          .describe("User-defined metadata placeholder with maximum length 1024."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to create or update a consumer group resource.");

const disasterRecoveryBody = z
  .object({
    properties: z
      .object({
        alternateName: z.string().max(50).optional().describe("Alternate name when alias and namespace names are the same."),
        partnerNamespace: z.string().max(2048).optional().describe("ARM id of the partner namespace."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters to create or update an Alias(Disaster Recovery configuration).");

const networkRuleSetBody = z
  .object({
    properties: z
      .object({
        defaultAction: z.enum(["Allow", "Deny"]).optional().describe("Default action for the network rule set."),
        ipRules: z
          .array(
            z.object({ action: z.enum(["Allow"]).optional(), ipMask: z.string().max(64).optional() }).strict()
          )
          .max(128)
          .optional()
          .describe("List of IP rules."),
        virtualNetworkRules: z
          .array(
            z
              .object({
                ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
                subnet: z.object({ id: z.string().min(1).max(2048) }).strict().optional(),
              })
              .strict()
          )
          .max(128)
          .optional()
          .describe("List of virtual network rules."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Description of a NetworkRuleSet resource.");

/** Strict body schema per operation id; operations absent here take a JSON object. */
export const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Namespaces_CheckNameAvailability: nameAvailabilityBody,
  Namespaces_Update: namespaceBody,
  Namespaces_CreateOrUpdate: namespaceBody,
  Namespaces_CreateOrUpdateAuthorizationRule: authorizationRuleBody,
  Namespaces_RegenerateKeys: regenerateKeyBody,
  DisasterRecoveryConfigs_CheckNameAvailability: nameAvailabilityBody,
  DisasterRecoveryConfigs_CreateOrUpdate: disasterRecoveryBody,
  EventHubs_CreateOrUpdate: eventHubBody,
  EventHubs_CreateOrUpdateAuthorizationRule: authorizationRuleBody,
  EventHubs_RegenerateKeys: regenerateKeyBody,
  ConsumerGroups_CreateOrUpdate: consumerGroupBody,
  Namespaces_CreateOrUpdateNetworkRuleSet: networkRuleSetBody,
};
