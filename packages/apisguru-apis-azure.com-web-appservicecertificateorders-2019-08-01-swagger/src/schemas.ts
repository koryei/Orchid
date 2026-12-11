import { z } from "zod";
import { isSafePathSegment } from "./security";

/**
 * Strict Zod schemas for the certificate orders MCP surface.
 *
 * Every free-form string is length-bounded and every identifier must also be
 * safe as a single URL path segment, so hostile input is rejected before it can
 * reach the SDK or be evaluated by a backtracking pattern.
 */

/** Longest free-form string accepted from an MCP caller. */
export const MAX_STRING = 8_192;

/** Longest resource identifier accepted from an MCP caller. */
export const MAX_IDENTIFIER = 256;

const TRAVERSAL_MESSAGE = "must not contain path traversal, separators or control characters";

/** Bounded string that must also be safe as one URL path segment. */
export const pathIdentifier = (description: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER)
    .refine((value) => isSafePathSegment(value), { message: TRAVERSAL_MESSAGE })
    .describe(description);

/** Bounded free-form string. */
export const text = (description?: string): z.ZodString => {
  const schema = z.string().max(MAX_STRING);
  return description === undefined ? schema : schema.describe(description);
};

export const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("ARM API version query parameter, e.g. 2019-08-01");

export const subscriptionIdSchema = pathIdentifier("Your Azure subscription ID (GUID-formatted string)");

export const resourceGroupNameSchema = pathIdentifier(
  "Name of the resource group to which the resource belongs"
);

export const certificateOrderNameSchema = pathIdentifier("Name of the certificate order");

export const certificateNameSchema = pathIdentifier("Name of the certificate");

export const orderNameSchema = pathIdentifier("Name of the certificate order");

const certificateDetailsSchema = z
  .object({
    issuer: text().optional(),
    notAfter: text().optional(),
    notBefore: text().optional(),
    rawData: text().optional(),
    serialNumber: text().optional(),
    signatureAlgorithm: text().optional(),
    subject: text().optional(),
    thumbprint: text().optional(),
    version: z.number().int().optional(),
  })
  .strict();

const appServiceCertificateSchema = z
  .object({
    keyVaultId: text().optional().describe("Key Vault resource Id"),
    keyVaultSecretName: text().optional().describe("Key Vault secret name"),
    provisioningState: z
      .enum([
        "Initialized",
        "WaitingOnCertificateOrder",
        "Succeeded",
        "CertificateOrderFailed",
        "OperationNotPermittedOnKeyVault",
        "AzureServiceUnauthorizedToAccessKeyVault",
        "KeyVaultDoesNotExist",
        "KeyVaultSecretDoesNotExist",
        "UnknownError",
        "ExternalPrivateKey",
        "Unknown",
      ])
      .optional()
      .describe("Status of the Key Vault secret"),
  })
  .strict();

const orderPropertiesSchema = z
  .object({
    appServiceCertificateNotRenewableReasons: z
      .array(
        z.enum([
          "RegistrationStatusNotSupportedForRenewal",
          "ExpirationNotInRenewalTimeRange",
          "SubscriptionNotActive",
        ])
      )
      .max(64)
      .optional(),
    autoRenew: z.boolean().optional(),
    certificates: z.record(appServiceCertificateSchema).optional(),
    csr: text().optional(),
    distinguishedName: text().optional(),
    domainVerificationToken: text().optional(),
    expirationTime: text().optional(),
    intermediate: certificateDetailsSchema.optional(),
    isPrivateKeyExternal: z.boolean().optional(),
    keySize: z.number().int().optional(),
    lastCertificateIssuanceTime: text().optional(),
    nextAutoRenewalTimeStamp: text().optional(),
    productType: z.enum(["StandardDomainValidatedSsl", "StandardDomainValidatedWildCardSsl"]).optional(),
    provisioningState: z.enum(["Succeeded", "Failed", "Canceled", "InProgress", "Deleting"]).optional(),
    root: certificateDetailsSchema.optional(),
    serialNumber: text().optional(),
    signedCertificate: certificateDetailsSchema.optional(),
    status: z
      .enum([
        "Pendingissuance",
        "Issued",
        "Revoked",
        "Canceled",
        "Denied",
        "Pendingrevocation",
        "PendingRekey",
        "Unused",
        "Expired",
        "NotSubmitted",
      ])
      .optional(),
    validityInYears: z.number().int().min(1).max(3).optional(),
  })
  .strict();

const resourceFields = {
  id: text().optional(),
  kind: text().optional(),
  name: text().optional(),
  type: text().optional(),
};

export const orderSchema = z
  .object({
    ...resourceFields,
    location: text("Resource location"),
    tags: z.record(z.string().max(MAX_STRING)).optional(),
    properties: orderPropertiesSchema.optional(),
  })
  .strict();

export const orderPatchSchema = z
  .object({
    ...resourceFields,
    properties: orderPropertiesSchema.optional(),
  })
  .strict();

export const certificateResourceSchema = z
  .object({
    ...resourceFields,
    location: text("Resource location"),
    tags: z.record(z.string().max(MAX_STRING)).optional(),
    properties: appServiceCertificateSchema.optional(),
  })
  .strict();

export const certificatePatchSchema = z
  .object({
    ...resourceFields,
    properties: appServiceCertificateSchema.optional(),
  })
  .strict();

export const reissueSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        csr: text().optional(),
        delayExistingRevokeInHours: z.number().int().optional(),
        isPrivateKeyExternal: z.boolean().optional(),
        keySize: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const renewSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        csr: text().optional(),
        isPrivateKeyExternal: z.boolean().optional(),
        keySize: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const siteSealRequestSchema = z
  .object({
    lightTheme: z.boolean().optional().describe("Use the light color theme for the site seal"),
    locale: z.string().max(64).optional().describe("Locale of the site seal"),
  })
  .strict();

export const emailRequestSchema = z
  .object({ name: z.string().max(320).optional().describe("Email address") })
  .strict();

export const subscriptionInput = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

export const resourceGroupInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const orderInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    certificateOrderName: certificateOrderNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const orderNameInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: orderNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const certificateInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    certificateOrderName: certificateOrderNameSchema,
    name: certificateNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const orderBodyInput = (body: z.ZodTypeAny): z.ZodTypeAny =>
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      certificateOrderName: certificateOrderNameSchema,
      apiVersion: apiVersionSchema,
      body,
    })
    .strict();

export const certificateBodyInput = (body: z.ZodTypeAny): z.ZodTypeAny =>
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      certificateOrderName: certificateOrderNameSchema,
      name: certificateNameSchema,
      apiVersion: apiVersionSchema,
      body,
    })
    .strict();
