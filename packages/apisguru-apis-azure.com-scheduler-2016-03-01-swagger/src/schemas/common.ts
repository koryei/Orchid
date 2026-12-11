import { z } from "zod";

/** Longest accepted OData filter expression. */
export const MAX_FILTER_LENGTH = 1_024;

/** Longest accepted free-form identifier (names, ids, enum-like strings). */
export const MAX_IDENTIFIER_LENGTH = 256;

/** Rejects control characters, which could inject a header or query line. */
const noControlChars = (value: string): boolean => !/[\u0000-\u001f\u007f]/.test(value);

/**
 * Bounded identifier schema: rejects empty, oversized and control-character
 * values before they reach a path segment.
 */
export const identifierSchema = (label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .refine(noControlChars, { message: `Invalid ${label}.` })
    .describe(label);

export const subscriptionIdSchema = identifierSchema("The subscription id.");
export const resourceGroupNameSchema = identifierSchema("The resource group name.");
export const jobCollectionNameSchema = identifierSchema("The job collection name.");
export const jobNameSchema = identifierSchema("The job name.");

export const topSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The number of entries to request, in the range of [1..100].");

export const skipSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("The (0-based) index from which to begin requesting entries.");

export const filterSchema = z
  .string()
  .max(MAX_FILTER_LENGTH)
  .refine(noControlChars, { message: "Invalid OData filter." })
  .optional()
  .describe("The OData filter to apply.");

export const httpAuthenticationSchema = z
  .object({
    type: z
      .enum(["NotSpecified", "ClientCertificate", "ActiveDirectoryOAuth", "Basic"])
      .describe("Gets or sets the HTTP authentication type."),
    username: z.string().optional().describe("Basic authentication username."),
    password: z.string().optional().describe("Basic authentication password."),
    tenant: z.string().optional().describe("Active Directory tenant."),
    audience: z.string().optional().describe("Active Directory audience."),
    clientId: z.string().optional().describe("Active Directory client identifier."),
    secret: z.string().optional().describe("Active Directory secret."),
    pfx: z.string().optional().describe("Base64 encoded client certificate."),
    certificateThumbprint: z.string().optional().describe("Client certificate thumbprint."),
    certificateSubjectName: z.string().optional().describe("Client certificate subject name."),
    certificateExpirationDate: z.string().optional().describe("Client certificate expiration date."),
  })
  .strict();

export const retryPolicySchema = z
  .object({
    retryType: z.enum(["None", "Fixed"]).optional().describe("Gets or sets the retry strategy to be used."),
    retryInterval: z
      .string()
      .optional()
      .describe("Gets or sets the retry interval between retries, in ISO 8601 duration format."),
    retryCount: z.number().int().optional().describe("Gets or sets the number of times a retry should be attempted."),
  })
  .strict();

export const httpRequestSchema = z
  .object({
    authentication: httpAuthenticationSchema.optional(),
    uri: z.string().optional().describe("Gets or sets the URI of the request."),
    method: z.string().optional().describe("Gets or sets the method of the request."),
    headers: z.record(z.string()).optional().describe("Gets or sets the headers of the request."),
    body: z.string().optional().describe("Gets or sets the request body."),
  })
  .strict();

export const storageQueueMessageSchema = z
  .object({
    storageAccount: z.string().optional().describe("Gets or sets the storage account name."),
    queueName: z.string().optional().describe("Gets or sets the queue name."),
    sasToken: z.string().optional().describe("Gets or sets the SAS key."),
    message: z.string().optional().describe("Gets or sets the message."),
  })
  .strict();

export const serviceBusMessageFields = {
  authentication: z
    .object({
      sasKey: z.string().optional().describe("Gets or sets the SAS key."),
      sasKeyName: z.string().optional().describe("Gets or sets the SAS key name."),
      type: z.enum(["NotSpecified", "SharedAccessKey"]).optional().describe("Gets or sets the authentication type."),
    })
    .strict()
    .optional(),
  brokeredMessageProperties: z
    .object({
      contentType: z.string().optional(),
      correlationId: z.string().optional(),
      forcePersistence: z.boolean().optional(),
      label: z.string().optional(),
      messageId: z.string().optional(),
      partitionKey: z.string().optional(),
      replyTo: z.string().optional(),
      replyToSessionId: z.string().optional(),
      scheduledEnqueueTimeUtc: z.string().optional(),
      sessionId: z.string().optional(),
      timeToLive: z.string().optional(),
      to: z.string().optional(),
      viaPartitionKey: z.string().optional(),
    })
    .strict()
    .optional(),
  customMessageProperties: z
    .record(z.string())
    .optional()
    .describe("Gets or sets the custom message properties."),
  message: z.string().optional().describe("Gets or sets the message."),
  namespace: z.string().optional().describe("Gets or sets the namespace."),
  transportType: z.enum(["NotSpecified", "NetMessaging", "AMQP"]).optional(),
};

export const serviceBusQueueMessageSchema = z
  .object({ ...serviceBusMessageFields, queueName: z.string().optional() })
  .strict();

export const serviceBusTopicMessageSchema = z
  .object({ ...serviceBusMessageFields, topicPath: z.string().optional() })
  .strict();

export const jobActionTypeSchema = z.enum(["Http", "Https", "StorageQueue", "ServiceBusQueue", "ServiceBusTopic"]);

export const recurrenceFrequencySchema = z.enum(["Minute", "Hour", "Day", "Week", "Month"]);
