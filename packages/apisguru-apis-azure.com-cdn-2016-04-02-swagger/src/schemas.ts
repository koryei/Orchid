/**
 * Strict, bounded Zod schemas for the CDN MCP server.
 * Every string is length-capped and every free-form value is rejected when it
 * would enable path traversal, SSRF, CRLF injection or prototype pollution.
 */
import { z } from "zod";
import { sanitizeHostName, sanitizePathParam } from "./guard.js";

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Path parameter that is safe to interpolate into an OpenAPI path template. */
export const pathParam = (label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(256)
    .refine(
      (value) => {
        try {
          sanitizePathParam(value);
          return true;
        } catch {
          return false;
        }
      },
      { message: `${label} contains an unsafe path sequence` }
    );

/** Public DNS host name that is not loopback, link-local or RFC1918. */
export const hostName = (label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(253)
    .refine(
      (value) => {
        try {
          sanitizeHostName(value);
          return true;
        } catch {
          return false;
        }
      },
      { message: `${label} must be a public host name` }
    );

/** Bounded tag map without prototype-polluting keys. */
export const tags: z.ZodType<Record<string, string>> = z
  .record(z.string().max(256))
  .refine((value) => Object.keys(value).length <= 32, { message: "Too many tags" })
  .refine((value) => Object.keys(value).every((key) => !UNSAFE_KEYS.has(key)), {
    message: "Unsafe tag key",
  });

const subscriptionId = pathParam("subscriptionId").describe("The Azure subscription ID.");
const resourceGroupName = pathParam("resourceGroupName").describe("Name of the resource group within the Azure subscription.");
const profileName = pathParam("profileName").describe("Name of the CDN profile within the resource group.");
const endpointName = pathParam("endpointName").describe("Name of the endpoint within the CDN profile.");
const customDomainName = pathParam("customDomainName").describe("Name of the custom domain within an endpoint.");
const originName = pathParam("originName").describe("Name of the origin, unique within the endpoint.");

const skuSchema = z
  .object({
    name: z
      .enum(["Standard_Verizon", "Premium_Verizon", "Custom_Verizon", "Standard_Akamai"])
      .optional()
      .describe("Name of the pricing tier."),
  })
  .strict();

const port = z.number().int().min(1).max(65535);

const deepCreatedOriginSchema = z
  .object({
    name: z.string().min(1).max(256).describe("Origin name."),
    properties: z
      .object({
        hostName: hostName("hostName").describe("The address of the origin."),
        httpPort: port.optional().describe("The HTTP port."),
        httpsPort: port.optional().describe("The HTTPS port."),
      })
      .strict()
      .optional(),
  })
  .strict();

const queryStringCachingBehavior = z.enum(["IgnoreQueryString", "BypassCaching", "UseQueryString", "NotSet"]);

const contentTypes = z.array(z.string().min(1).max(256)).max(64);

const profileCreateBody = z
  .object({
    location: z.string().min(1).max(128).describe("Profile location."),
    sku: skuSchema,
    tags: tags.optional(),
  })
  .strict();

const profileUpdateBody = z.object({ tags }).strict();

const endpointPropertiesCreate = z
  .object({
    contentTypesToCompress: contentTypes.optional(),
    isCompressionEnabled: z.boolean().optional(),
    isHttpAllowed: z.boolean().optional(),
    isHttpsAllowed: z.boolean().optional(),
    originHostHeader: hostName("originHostHeader").optional(),
    originPath: z.string().max(512).optional(),
    origins: z.array(deepCreatedOriginSchema).min(1).max(50).describe("The set of origins for the CDN endpoint."),
    queryStringCachingBehavior: queryStringCachingBehavior.optional(),
  })
  .strict();

const endpointPropertiesUpdate = z
  .object({
    contentTypesToCompress: contentTypes.optional(),
    isCompressionEnabled: z.boolean().optional(),
    isHttpAllowed: z.boolean().optional(),
    isHttpsAllowed: z.boolean().optional(),
    originHostHeader: hostName("originHostHeader").optional(),
    originPath: z.string().max(512).optional(),
    queryStringCachingBehavior: queryStringCachingBehavior.optional(),
  })
  .strict();

const endpointCreateBody = z
  .object({
    location: z.string().min(1).max(128).describe("Endpoint location."),
    properties: endpointPropertiesCreate.optional(),
    tags: tags.optional(),
  })
  .strict();

const endpointUpdateBody = z
  .object({
    properties: endpointPropertiesUpdate.optional(),
    tags: tags.optional(),
  })
  .strict();

const customDomainBody = z
  .object({
    properties: z
      .object({ hostName: hostName("hostName").describe("The host name of the custom domain.") })
      .strict()
      .optional(),
  })
  .strict();

const originBody = z
  .object({
    properties: z
      .object({
        hostName: hostName("hostName").describe("The address of the origin."),
        httpPort: port.optional(),
        httpsPort: port.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const contentPathsBody = z
  .object({
    contentPaths: z.array(z.string().min(1).max(1024)).min(1).max(100).describe("Content paths."),
  })
  .strict();

const validateCustomDomainBody = z
  .object({ hostName: hostName("hostName").describe("The host name of the custom domain.") })
  .strict();

export const NameAvailabilityInput = z
  .object({
    name: z.string().min(1).max(256).describe("The resource name to validate."),
    type: z.literal("Microsoft.Cdn/Profiles/Endpoints").describe("Type of CDN resource used in CheckNameAvailability."),
  })
  .strict();
export const OperationsListInput = z.object({}).strict();
export const ProfilesListBySubscriptionInput = z.object({ subscriptionId }).strict();
export const ProfilesListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ProfilesGetInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const ProfilesCreateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, body: profileCreateBody })
  .strict();
export const ProfilesUpdateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, body: profileUpdateBody })
  .strict();
export const ProfilesDeleteInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const ProfilesGenerateSsoUriInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const EndpointsListInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const EndpointsGetInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const EndpointsCreateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: endpointCreateBody })
  .strict();
export const EndpointsUpdateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: endpointUpdateBody })
  .strict();
export const EndpointsDeleteInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const EndpointsStartInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const EndpointsStopInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const EndpointsLoadInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: contentPathsBody })
  .strict();
export const EndpointsPurgeInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: contentPathsBody })
  .strict();
export const EndpointsValidateCustomDomainInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: validateCustomDomainBody })
  .strict();
export const CustomDomainsListInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const CustomDomainsGetInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, customDomainName })
  .strict();
export const CustomDomainsCreateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    profileName,
    endpointName,
    customDomainName,
    body: customDomainBody,
  })
  .strict();
export const CustomDomainsUpdateInput = CustomDomainsCreateInput;
export const CustomDomainsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, customDomainName })
  .strict();
export const OriginsListInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const OriginsGetInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, originName })
  .strict();
export const OriginsCreateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, originName, body: originBody })
  .strict();
export const OriginsUpdateInput = OriginsCreateInput;
export const OriginsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, originName })
  .strict();
