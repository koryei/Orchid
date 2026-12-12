import { z } from "zod";

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SAFE_SEGMENT_PATTERN = /^(?!.*\.\.)(?!\.$)[0-9A-Za-z._:-]+$/;
const MAX_INPUT_DEPTH = 24;
const MAX_INPUT_NODES = 2_000;
const MAX_INPUT_CHARS = 262_144;

export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

function isSafeQueryValue(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      return false;
    }
  }
  return true;
}

function pathSegment(schema: z.ZodString, label: string): z.ZodString {
  return schema.regex(SAFE_SEGMENT_PATTERN, {
    message: `${label} must be a single path segment without traversal sequences`,
  });
}

/** Reject hostile tool input before it reaches the Zod schemas. */
export function inspectInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  let chars = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { value, depth } = entry;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input rejected: too many values";
    }
    if (depth > MAX_INPUT_DEPTH) {
      return "Input rejected: nesting too deep";
    }
    if (typeof value === "string") {
      chars += value.length;
      if (chars > MAX_INPUT_CHARS) {
        return "Input rejected: payload too large";
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const key of Object.keys(value)) {
        if (isUnsafeKey(key)) {
          return `Input rejected: unsafe key ${key}`;
        }
        chars += key.length;
        stack.push({ value: (value as Record<string, unknown>)[key], depth: depth + 1 });
      }
    }
  }
  if (chars > MAX_INPUT_CHARS) {
    return "Input rejected: payload too large";
  }
  return null;
}

export const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .refine(isSafeQueryValue, { message: "apiVersion must not contain control characters" })
  .optional()
  .describe("Client API version override (defaults to 2014-09-01)");

const PATH_PARAMS: Readonly<Record<string, z.ZodString>> = {
  subscriptionId: pathSegment(z.string().min(1).max(256), "subscriptionId").describe(
    "Subscription credentials which uniquely identify a Microsoft Azure subscription"
  ),
  resourceGroupName: pathSegment(z.string().min(1).max(90), "resourceGroupName").describe(
    "Name of the resource group within the azure subscription"
  ),
  namespaceName: pathSegment(z.string().min(6).max(50), "namespaceName").describe("The Namespace name"),
  authorizationRuleName: pathSegment(z.string().min(1).max(50), "authorizationRuleName").describe(
    "The authorization rule name"
  ),
  eventHubName: pathSegment(z.string().min(1).max(50), "eventHubName").describe("The Event Hub name"),
  consumerGroupName: pathSegment(z.string().min(1).max(50), "consumerGroupName").describe(
    "The consumer group name"
  ),
};

/** Schema of one path placeholder, with a strict fallback for unknown names. */
export function pathParamSchema(name: string): z.ZodString {
  return PATH_PARAMS[name] ?? pathSegment(z.string().min(1).max(256), name).describe(name);
}

export const nameToCheckSchema = pathSegment(z.string().min(1).max(50), "name").describe(
  "Name to check the namespace name availability"
);

const rightsSchema = z
  .array(z.enum(["Manage", "Send", "Listen"]))
  .min(1)
  .max(3)
  .describe("The rights associated with the rule");

const tagsSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).every((key) => !isUnsafeKey(key) && key.length <= 128), {
    message: "Tag keys must be safe identifiers",
  })
  .describe("Resource tags");

const skuSchema = z
  .object({
    capacity: z.number().int().min(0).max(20).optional().describe("The Event Hubs throughput units"),
    name: z.enum(["Basic", "Standard"]).optional().describe("Name of this SKU"),
    tier: z.enum(["Basic", "Standard", "Premium"]).describe("The billing tier of this particular SKU"),
  })
  .strict();

const namespacePropertiesSchema = z
  .object({
    createdAt: z.string().max(64).optional().describe("The time the Namespace was created"),
    enabled: z.boolean().optional().describe("Specifies whether this instance is enabled"),
    metricId: z.string().max(256).optional().describe("Identifier for Azure Insights metrics"),
    provisioningState: z.string().max(64).optional().describe("Provisioning state of the Namespace"),
    serviceBusEndpoint: z
      .string()
      .max(256)
      .optional()
      .describe("Endpoint used to perform Service Bus operations"),
    status: z
      .enum([
        "Unknown",
        "Creating",
        "Created",
        "Activating",
        "Enabling",
        "Active",
        "Disabling",
        "Disabled",
        "SoftDeleting",
        "SoftDeleted",
        "Removing",
        "Removed",
        "Failed",
      ])
      .optional()
      .describe("State of the Namespace"),
    updatedAt: z.string().max(64).optional().describe("The time the Namespace was updated"),
  })
  .strict();

export const namespaceCreateSchema = z
  .object({
    location: z.string().min(1).max(64).describe("Namespace location"),
    properties: namespacePropertiesSchema.optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

export const namespaceUpdateSchema = z
  .object({
    sku: skuSchema.optional(),
    tags: tagsSchema.optional().describe("Resource tags"),
  })
  .strict();

const rulePropertiesSchema = z.object({ rights: rightsSchema }).strict();

export const ruleCreateSchema = z
  .object({
    location: z.string().max(64).optional().describe("Data center location"),
    name: z.string().max(50).optional().describe("Name of the AuthorizationRule"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const eventHubPropertiesSchema = z
  .object({
    createdAt: z.string().max(64).optional().describe("Exact time the Event Hub was created"),
    messageRetentionInDays: z
      .number()
      .int()
      .min(1)
      .max(7)
      .optional()
      .describe("Number of days to retain the events"),
    partitionCount: z
      .number()
      .int()
      .min(1)
      .max(32)
      .optional()
      .describe("Number of partitions created for the Event Hub"),
    partitionIds: z
      .array(z.string().max(32))
      .max(32)
      .optional()
      .describe("Current number of shards on the Event Hub"),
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
      .optional()
      .describe("Enumerates the possible values for the status of the Event Hub"),
    updatedAt: z.string().max(64).optional().describe("The exact time the message was updated"),
  })
  .strict();

export const eventHubCreateSchema = z
  .object({
    location: z.string().min(1).max(64).describe("Location of the resource"),
    name: z.string().max(50).optional().describe("Name of the Event Hub"),
    properties: eventHubPropertiesSchema.optional(),
    type: z.string().max(128).optional().describe("ARM type of the Namespace"),
  })
  .strict();

const consumerGroupPropertiesSchema = z
  .object({
    createdAt: z.string().max(64).optional().describe("Exact time the message was created"),
    eventHubPath: z.string().max(512).optional().describe("The path of the Event Hub"),
    updatedAt: z.string().max(64).optional().describe("The exact time the message was updated"),
    userMetadata: z.string().max(1024).optional().describe("The user metadata"),
  })
  .strict();

export const consumerGroupCreateSchema = z
  .object({
    location: z.string().min(1).max(64).describe("Location of the resource"),
    name: z.string().max(50).optional().describe("Name of the consumer group"),
    properties: consumerGroupPropertiesSchema.optional(),
    type: z.string().max(128).optional().describe("ARM type of the Namespace"),
  })
  .strict();
