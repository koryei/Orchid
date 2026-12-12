/**
 * Zod input schemas and input-hardening helpers of the Azure CDN MCP server.
 * Every tool input is bounded, traversal-checked and prototype-pollution
 * checked before the strict object schema parses it.
 */
import { z } from "zod";
import { FORBIDDEN_KEYS } from "./guards";

/** Longest accepted string value in any tool input. */
export const MAX_TEXT_LENGTH = 4096;
/** Longest accepted ARM path segment (names, ids). */
export const MAX_SEGMENT_LENGTH = 256;
/** Maximum number of entries accepted in an array input. */
export const MAX_ARRAY_LENGTH = 256;
/** Maximum number of keys accepted in a record input. */
export const MAX_RECORD_KEYS = 64;
/** Maximum accepted JSON nesting depth for tool inputs. */
export const MAX_INPUT_DEPTH = 16;
/** Maximum accepted serialized tool input size in bytes. */
export const MAX_INPUT_BYTES = 262_144;

const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;

function decodeRepeatedly(value: string): string {
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return decoded;
    }
  }
  return decoded;
}

function containsTraversal(value: string): boolean {
  const segments = decodeRepeatedly(value).replace(/\\/g, "/").split("/");
  return segments.some((segment) => segment === ".." || segment === ".");
}

/** Measure the depth and key safety of an untrusted value before Zod parses it. */
export function assertBounded(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Tool input nesting is too deep");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      throw new Error("Tool input array is too long");
    }
    for (const item of value) {
      assertBounded(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length > MAX_RECORD_KEYS) {
    throw new Error("Tool input object has too many keys");
  }
  for (const key of keys) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution attempt detected: ${key}`);
    }
    assertBounded(record[key], depth + 1);
  }
}

/** Byte length of the serialized input, rejecting unserializable values. */
export function serializedSize(input: unknown): number {
  try {
    const text = JSON.stringify(input);
    return text === undefined ? 0 : new TextEncoder().encode(text).length;
  } catch {
    throw new Error("Tool input must be JSON serializable");
  }
}

/* ------------------------------------------------------------------ */
/* Shared Zod schema fragments                                        */
/* ------------------------------------------------------------------ */

/** Plain text accepted anywhere in a request body or query value. */
function safeText(label: string, base: z.ZodString = z.string()): z.ZodType<string> {
  return base.max(MAX_TEXT_LENGTH).refine((value) => !CONTROL_CHARACTER.test(value), {
    message: `${label} must not contain control characters`,
  });
}

/** A single ARM path segment: bounded, no control characters, no traversal. */
export function pathSegment(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_SEGMENT_LENGTH)
    .refine((value) => !CONTROL_CHARACTER.test(value), {
      message: `${label} must not contain control characters`,
    })
    .refine((value) => !containsTraversal(value), {
      message: `${label} must not contain path traversal sequences`,
    });
}

export const apiVersionSchema = z
  .string()
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, {
    message: "apiVersion must look like 2015-06-01",
  })
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2015-06-01");

export const subscriptionIdSchema = pathSegment("subscriptionId").describe("Azure Subscription ID");

export const resourceGroupNameSchema = pathSegment("resourceGroupName").describe(
  "Name of the resource group within the Azure subscription"
);

export const profileNameSchema = pathSegment("profileName").describe(
  "Name of the CDN profile within the resource group"
);

export const endpointNameSchema = pathSegment("endpointName").describe(
  "Name of the endpoint within the CDN profile"
);

export const customDomainNameSchema = pathSegment("customDomainName").describe(
  "Name of the custom domain within an endpoint"
);

export const originNameSchema = pathSegment("originName").describe(
  "Name of the origin, unique within the endpoint"
);

export const profilePathFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  profileName: profileNameSchema,
};

export const endpointPathFields = { ...profilePathFields, endpointName: endpointNameSchema };
export const customDomainPathFields = {
  ...endpointPathFields,
  customDomainName: customDomainNameSchema,
};
export const originPathFields = { ...endpointPathFields, originName: originNameSchema };

const skuSchema = z
  .object({
    name: z.enum(["Standard", "Premium"]).optional().describe("Name of the pricing tier"),
  })
  .strict();

const tagsSchema = z
  .record(
    z
      .string()
      .max(128)
      .refine((key) => !FORBIDDEN_KEYS.has(key), { message: "forbidden tag key" }),
    safeText("tag value", z.string().max(256))
  )
  .refine((tags) => Object.keys(tags).length <= MAX_RECORD_KEYS, { message: "too many tags" })
  .describe("Resource tags as key/value string pairs");

function hostNameSchema(label: string): z.ZodType<string> {
  return safeText(label, z.string().min(1)).refine((value) => !/\s/.test(value), {
    message: `${label} must not contain whitespace`,
  });
}

const portSchema = z.number().int().min(1).max(65535);

const deepCreatedOriginSchema = z
  .object({
    name: pathSegment("origin name"),
    properties: z
      .object({
        hostName: hostNameSchema("hostName"),
        httpPort: portSchema.optional().describe("HTTP port, between 1 and 65535"),
        httpsPort: portSchema.optional().describe("HTTPS port, between 1 and 65535"),
      })
      .strict()
      .optional(),
  })
  .strict();

const contentTypesSchema = z.array(safeText("content type", z.string().max(128))).max(MAX_ARRAY_LENGTH);

export const endpointPropertiesUpdateSchema = z
  .object({
    contentTypesToCompress: contentTypesSchema.optional(),
    isCompressionEnabled: z.boolean().optional(),
    isHttpAllowed: z.boolean().optional(),
    isHttpsAllowed: z.boolean().optional(),
    originHostHeader: safeText("originHostHeader").optional(),
    originPath: safeText("originPath").optional(),
    queryStringCachingBehavior: z
      .enum(["IgnoreQueryString", "BypassCaching", "UseQueryString", "NotSet"])
      .optional(),
  })
  .strict();

export const profileCreateBodySchema = z
  .object({
    location: pathSegment("location").describe("Profile location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        sku: skuSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const profileUpdateBodySchema = z
  .object({
    tags: tagsSchema,
  })
  .strict();

export const endpointCreateBodySchema = z
  .object({
    location: pathSegment("location").describe("Endpoint location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        origins: z
          .array(deepCreatedOriginSchema)
          .min(1)
          .max(MAX_ARRAY_LENGTH)
          .describe("Origins served by the endpoint"),
        contentTypesToCompress: contentTypesSchema.optional(),
        isCompressionEnabled: z.boolean().optional(),
        isHttpAllowed: z.boolean().optional(),
        isHttpsAllowed: z.boolean().optional(),
        originHostHeader: safeText("originHostHeader").optional(),
        originPath: safeText("originPath").optional(),
        queryStringCachingBehavior: z
          .enum(["IgnoreQueryString", "BypassCaching", "UseQueryString", "NotSet"])
          .optional(),
      })
      .strict(),
  })
  .strict();

export const endpointUpdateBodySchema = z
  .object({
    tags: tagsSchema.optional(),
    properties: endpointPropertiesUpdateSchema.optional(),
  })
  .strict();

export const customDomainBodySchema = z
  .object({
    properties: z
      .object({
        hostName: hostNameSchema("hostName").describe("Host name of the custom domain"),
      })
      .strict()
      .optional(),
  })
  .strict();

export const originBodySchema = z
  .object({
    properties: z
      .object({
        hostName: hostNameSchema("hostName").describe("Address of the origin"),
        httpPort: portSchema.optional(),
        httpsPort: portSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const contentPathsSchema = z
  .object({
    contentPaths: z
      .array(safeText("content path"))
      .min(1)
      .max(MAX_ARRAY_LENGTH)
      .describe("Content paths to act upon"),
  })
  .strict();

export const checkNameAvailabilityBodySchema = z
  .object({
    name: pathSegment("name").describe("The resource name to validate"),
    type: z
      .literal("Microsoft.Cdn/Profiles/Endpoints")
      .describe("Type of CDN resource used in CheckNameAvailability"),
  })
  .strict();

export const validateCustomDomainBodySchema = z
  .object({
    hostName: hostNameSchema("hostName").describe("Host name of the custom domain to validate"),
  })
  .strict();
