/**
 * Strict Zod schemas for the JSON request bodies of the IoT Hub operations.
 *
 * The shapes mirror the OpenAPI request definitions: unknown keys are rejected
 * before a request is dispatched, so a typo in a tool call surfaces as a
 * validation error instead of a silently ignored field.
 */
import { z } from "zod";

const routingTwin = z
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

const routingMessage = z
  .object({
    body: z.string().optional().describe("Body of the routing message."),
    appProperties: z.record(z.string()).optional().describe("Application properties."),
    systemProperties: z.record(z.string()).optional().describe("System properties."),
  })
  .strict();

const routeProperties = z
  .object({
    name: z.string().min(1).describe("The name of the route."),
    endpointNames: z.array(z.string()).min(1).describe("The endpoints the route targets."),
    source: z.string().min(1).describe("The source the routing rule applies to."),
    isEnabled: z.boolean().describe("Whether the route is enabled."),
    condition: z.string().optional().describe("The condition evaluated for the route."),
  })
  .strict();

const certificate = z
  .object({
    certificate: z
      .string()
      .optional()
      .describe("Base-64 representation of the X509 leaf certificate or .pem content."),
  })
  .strict();

/** Body schema of every operation that accepts a JSON payload. */
export const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  IotHubResource_CheckNameAvailability: z
    .object({ name: z.string().min(1).describe("The name of the IoT hub to check.") })
    .strict(),
  IotHub_ManualFailover: z
    .object({ failoverRegion: z.string().min(1).describe("Region the hub will be failed over to.") })
    .strict(),
  IotHubResource_TestAllRoutes: z
    .object({
      routingSource: z.string().optional().describe("Routing source."),
      message: routingMessage.optional(),
      twin: routingTwin.optional(),
    })
    .strict(),
  IotHubResource_TestRoute: z
    .object({
      route: routeProperties.describe("The route that needs to be tested."),
      message: routingMessage.optional(),
      twin: routingTwin.optional(),
    })
    .strict(),
  IotHubResource_Update: z
    .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
    .strict(),
  IotHubResource_CreateOrUpdate: z
    .object({
      id: z.string().optional().describe("The resource identifier."),
      name: z.string().optional().describe("The resource name."),
      type: z.string().optional().describe("The resource type."),
      location: z.string().min(1).describe("The resource location."),
      tags: z.record(z.string()).optional().describe("The resource tags."),
      etag: z.string().optional().describe("The entity tag of the IoT hub."),
      properties: z.record(z.unknown()).optional().describe("The properties of the IoT hub."),
      sku: z
        .object({
          name: z.string().min(1).describe("The name of the SKU."),
          tier: z.string().optional().describe("The billing tier."),
          capacity: z.number().int().optional().describe("The number of provisioned units."),
        })
        .strict()
        .describe("The SKU of the IoT hub."),
    })
    .strict(),
  Certificates_CreateOrUpdate: certificate,
  Certificates_Verify: certificate,
  IotHubResource_ExportDevices: z
    .object({
      exportBlobContainerUri: z.string().min(1).describe("The export blob container URI."),
      excludeKeys: z.boolean().describe("Whether keys should be excluded during export."),
    })
    .strict(),
  IotHubResource_ImportDevices: z
    .object({
      inputBlobContainerUri: z.string().min(1).describe("The input blob container URI."),
      outputBlobContainerUri: z.string().min(1).describe("The output blob container URI."),
    })
    .strict(),
};
