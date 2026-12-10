/**
 * Semantic MCP (Model Context Protocol) server surface for the Android Device
 * Provisioning Partner API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link DeviceProvisioningClient}.
 */
import { z } from "zod";
import { DeviceProvisioningClient } from "./client";

/** A single MCP tool exposing one zero-touch enrollment operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DeviceProvisioningClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DeviceProvisioningClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: DeviceProvisioningClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared schemas ------------------------------------------------------

const partnerId = z.string().min(1).max(128).describe("Reseller partner identifier");
const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Google API resource name, for example `customers/123/configurations/456`");
const pageSize = z.number().int().min(1).max(100).optional().describe("Maximum results per page");
const pageToken = z.string().optional().describe("Opaque token identifying the result page");

const sectionType = z
  .enum(["SECTION_TYPE_UNSPECIFIED", "SECTION_TYPE_SIM_LOCK", "SECTION_TYPE_ZERO_TOUCH"])
  .describe("Provisioning record section type");

const deviceIdentifierSchema = z
  .object({
    chromeOsAttestedDeviceId: z.string().optional().describe("OEM-provided Chrome OS attested device ID"),
    deviceType: z.enum(["DEVICE_TYPE_UNSPECIFIED", "DEVICE_TYPE_ANDROID", "DEVICE_TYPE_CHROME_OS"]).optional(),
    imei: z.string().optional().describe("Device IMEI number"),
    manufacturer: z.string().optional().describe("Device manufacturer name"),
    meid: z.string().optional().describe("Device MEID number"),
    model: z.string().optional().describe("Device model name"),
    serialNumber: z.string().optional().describe("Manufacturer serial number"),
  })
  .strict();

const deviceMetadataSchema = z
  .object({ entries: z.record(z.string(), z.string()).optional().describe("Metadata key-value pairs") })
  .strict();

const deviceReferenceSchema = z
  .object({ deviceId: z.string().optional(), deviceIdentifier: deviceIdentifierSchema.optional() })
  .strict();

const partnerClaimSchema = z
  .object({
    configurationId: z.string().optional(),
    customerId: z.string().optional(),
    deviceIdentifier: deviceIdentifierSchema.optional(),
    deviceMetadata: deviceMetadataSchema.optional(),
    googleWorkspaceCustomerId: z.string().optional(),
    preProvisioningToken: z.string().optional(),
    sectionType: sectionType.optional(),
    simlockProfileId: z.string().optional(),
  })
  .strict();

const partnerUnclaimSchema = z
  .object({
    deviceId: z.string().optional(),
    deviceIdentifier: deviceIdentifierSchema.optional(),
    sectionType: sectionType.optional(),
    vacationModeDays: z.number().int().optional(),
    vacationModeExpireTime: z.string().optional(),
  })
  .strict();

const updateMetadataArgumentsSchema = z
  .object({
    deviceId: z.string().optional(),
    deviceIdentifier: deviceIdentifierSchema.optional(),
    deviceMetadata: deviceMetadataSchema.optional(),
  })
  .strict();

const configurationSchema = z
  .object({
    companyName: z.string().optional().describe("Organization name shown during provisioning"),
    configurationId: z.string().optional(),
    configurationName: z.string().optional(),
    contactEmail: z.string().optional(),
    contactPhone: z.string().optional(),
    customMessage: z.string().optional(),
    dpcExtras: z.string().optional(),
    dpcResourcePath: z.string().optional(),
    forcedResetTime: z.string().optional(),
    isDefault: z.boolean().optional(),
    name: z.string().optional(),
  })
  .strict();

const commonParams = {
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
  fields: z.string().optional().describe("Partial response field selector"),
};

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_customers",
    description: "Lists the customer accounts the calling user is a member of.",
    method: "GET",
    path: "/v1/customers",
    inputSchema: z.object({ pageSize, pageToken, ...commonParams }).strict(),
    handler: (input, client) => client.listCustomers(input),
  }),
  defineTool({
    name: "update_device_metadata",
    description: "Updates the reseller metadata attached to a single device.",
    method: "POST",
    path: "/v1/partners/{metadataOwnerId}/devices/{deviceId}/metadata",
    inputSchema: z
      .object({
        metadataOwnerId: z.string().min(1).describe("Partner ID that owns the metadata"),
        deviceId: z.string().min(1).describe("Device identifier"),
        body: z.object({ deviceMetadata: deviceMetadataSchema.optional() }).strict(),
      })
      .strict(),
    handler: (input, client) =>
      client.updateDeviceMetadata(input.metadataOwnerId, input.deviceId, { deviceMetadata: input.body.deviceMetadata }),
  }),
  defineTool({
    name: "list_partner_customers",
    description: "Lists the customers enrolled to the reseller identified by partnerId.",
    method: "GET",
    path: "/v1/partners/{partnerId}/customers",
    inputSchema: z.object({ partnerId, pageSize, pageToken, ...commonParams }).strict(),
    handler: (input, client) =>
      client.listPartnerCustomers(input.partnerId, {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        prettyPrint: input.prettyPrint,
        quotaUser: input.quotaUser,
        fields: input.fields,
      }),
  }),
  defineTool({
    name: "claim_device",
    description: "Claims a device for a customer and adds it to zero-touch enrollment.",
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:claim",
    inputSchema: z
      .object({
        partnerId,
        body: z
          .object({
            configurationId: z.string().optional(),
            customerId: z.string().optional(),
            deviceIdentifier: deviceIdentifierSchema.optional(),
            deviceMetadata: deviceMetadataSchema.optional(),
            googleWorkspaceCustomerId: z.string().optional(),
            preProvisioningToken: z.string().optional(),
            sectionType: sectionType.optional(),
            simlockProfileId: z.string().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.claimDevice(input.partnerId, input.body),
  }),
  defineTool({
    name: "claim_devices_async",
    description: "Claims a batch of devices for a customer asynchronously, returning an Operation.",
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:claimAsync",
    inputSchema: z
      .object({ partnerId, body: z.object({ claims: z.array(partnerClaimSchema).optional() }).strict() })
      .strict(),
    handler: (input, client) => client.claimDevicesAsync(input.partnerId, input.body),
  }),
  defineTool({
    name: "find_devices_by_identifier",
    description: "Finds devices by hardware identifiers such as IMEI.",
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:findByIdentifier",
    inputSchema: z
      .object({
        partnerId,
        body: z
          .object({
            deviceIdentifier: deviceIdentifierSchema.optional(),
            limit: z.string().optional().describe("Maximum devices per page, 1-100"),
            pageToken: z.string().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.findDevicesByIdentifier(input.partnerId, input.body),
  }),
  defineTool({
    name: "find_devices_by_owner",
    description: "Finds devices claimed for customers of the reseller identified by partnerId.",
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:findByOwner",
    inputSchema: z
      .object({
        partnerId,
        body: z
          .object({
            customerId: z.array(z.string()).optional(),
            googleWorkspaceCustomerId: z.array(z.string()).optional(),
            limit: z.string().optional().describe("Maximum devices per page, 1-100"),
            pageToken: z.string().optional(),
            sectionType: sectionType.optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.findDevicesByOwner(input.partnerId, input.body),
  }),
  defineTool({
    name: "get_device_sim_lock_state",
    description: "Gets a device's SIM lock state.",
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:getSimLockState",
    inputSchema: z
      .object({ partnerId, body: z.object({ deviceIdentifier: deviceIdentifierSchema.optional() }).strict() })
      .strict(),
    handler: (input, client) => client.getDeviceSimLockState(input.partnerId, input.body),
  }),
  defineTool({
    name: "unclaim_device",
    description: "Unclaims a device from a customer and removes it from zero-touch enrollment.",
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:unclaim",
    inputSchema: z
      .object({
        partnerId,
        body: z
          .object({
            deviceId: z.string().optional(),
            deviceIdentifier: deviceIdentifierSchema.optional(),
            sectionType: sectionType.optional(),
            vacationModeDays: z.number().int().optional(),
            vacationModeExpireTime: z.string().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.unclaimDevice(input.partnerId, input.body),
  }),
  defineTool({
    name: "unclaim_devices_async",
    description: "Unclaims a batch of devices asynchronously, returning an Operation.",
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:unclaimAsync",
    inputSchema: z
      .object({ partnerId, body: z.object({ unclaims: z.array(partnerUnclaimSchema).optional() }).strict() })
      .strict(),
    handler: (input, client) => client.unclaimDevicesAsync(input.partnerId, input.body),
  }),
  defineTool({
    name: "update_device_metadata_async",
    description: "Updates reseller metadata for a batch of devices asynchronously.",
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:updateMetadataAsync",
    inputSchema: z
      .object({ partnerId, body: z.object({ updates: z.array(updateMetadataArgumentsSchema).optional() }).strict() })
      .strict(),
    handler: (input, client) => client.updateDeviceMetadataAsync(input.partnerId, input.body),
  }),
  defineTool({
    name: "delete_configuration",
    description: "Deletes an unused configuration; fails if devices still use it.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.deleteConfiguration(input.name),
  }),
  defineTool({
    name: "get_device",
    description: "Gets a device by its `partners/[PARTNER_ID]/devices/[DEVICE_ID]` resource name.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.getDevice(input.name),
  }),
  defineTool({
    name: "update_configuration",
    description: "Updates a configuration's field values using a field mask.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        updateMask: z.string().optional().describe("Field mask applied to the target Configuration"),
        body: configurationSchema.describe("Configuration fields to write"),
      })
      .strict(),
    handler: (input, client) => client.updateConfiguration(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "list_configurations",
    description: "Lists a customer's configurations.",
    method: "GET",
    path: "/v1/{parent}/configurations",
    inputSchema: z.object({ parent: resourceName }).strict(),
    handler: (input, client) => client.listConfigurations(input.parent),
  }),
  defineTool({
    name: "create_configuration",
    description: "Creates a new configuration a customer can apply to devices.",
    method: "POST",
    path: "/v1/{parent}/configurations",
    inputSchema: z.object({ parent: resourceName, body: configurationSchema }).strict(),
    handler: (input, client) => client.createConfiguration(input.parent, input.body),
  }),
  defineTool({
    name: "list_vendor_customers",
    description: "Lists the customers of a vendor.",
    method: "GET",
    path: "/v1/{parent}/customers",
    inputSchema: z.object({ parent: resourceName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listVendorCustomers(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "create_customer",
    description: "Creates a customer for zero-touch enrollment under a reseller.",
    method: "POST",
    path: "/v1/{parent}/customers",
    inputSchema: z
      .object({
        parent: resourceName,
        body: z
          .object({
            customer: z
              .object({
                companyName: z.string().min(1),
                ownerEmails: z.array(z.string()).min(1),
                adminEmails: z.array(z.string()).optional(),
                languageCode: z.string().optional(),
                skipWelcomeEmail: z.boolean().optional(),
              })
              .strict()
              .optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.createCustomer(input.parent, input.body),
  }),
  defineTool({
    name: "list_devices",
    description: "Lists a customer's devices.",
    method: "GET",
    path: "/v1/{parent}/devices",
    inputSchema: z
      .object({ parent: resourceName, pageSize: z.string().optional(), pageToken: z.string().optional() })
      .strict(),
    handler: (input, client) => client.listDevices(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "apply_configuration",
    description: "Applies a configuration to a device so it provisions on next boot.",
    method: "POST",
    path: "/v1/{parent}/devices:applyConfiguration",
    inputSchema: z
      .object({
        parent: resourceName,
        body: z.object({ configuration: z.string().optional(), device: deviceReferenceSchema.optional() }).strict(),
      })
      .strict(),
    handler: (input, client) => client.applyConfiguration(input.parent, input.body),
  }),
  defineTool({
    name: "remove_configuration",
    description: "Removes a configuration from a device.",
    method: "POST",
    path: "/v1/{parent}/devices:removeConfiguration",
    inputSchema: z
      .object({ parent: resourceName, body: z.object({ device: deviceReferenceSchema.optional() }).strict() })
      .strict(),
    handler: (input, client) => client.removeConfiguration(input.parent, input.body),
  }),
  defineTool({
    name: "unclaim_customer_device",
    description: "Unclaims a device on behalf of a customer, removing it from zero-touch enrollment.",
    method: "POST",
    path: "/v1/{parent}/devices:unclaim",
    inputSchema: z
      .object({ parent: resourceName, body: z.object({ device: deviceReferenceSchema.optional() }).strict() })
      .strict(),
    handler: (input, client) => client.unclaimCustomerDevice(input.parent, input.body),
  }),
  defineTool({
    name: "list_dpcs",
    description: "Lists the device policy controllers that support zero-touch enrollment.",
    method: "GET",
    path: "/v1/{parent}/dpcs",
    inputSchema: z.object({ parent: resourceName }).strict(),
    handler: (input, client) => client.listDpcs(input.parent),
  }),
  defineTool({
    name: "list_vendors",
    description: "Lists the vendors of a partner.",
    method: "GET",
    path: "/v1/{parent}/vendors",
    inputSchema: z.object({ parent: resourceName, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listVendors(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DeviceProvisioningClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
