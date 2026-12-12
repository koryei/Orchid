/**
 * Strict Zod input schemas for the MCP tools of the Azure Network Watcher
 * package: the path-parameter primitives, the request-body schemas (mirroring
 * the OpenAPI definitions) and the schema builder that derives a tool's input
 * shape from its path template.
 */
import { z } from "zod";
import type { TagsObject } from "./types";

const MAX_STRING_LENGTH = 2048;
const MAX_MAP_KEY_LENGTH = 128;
const CONTROL_CHARS = /[\r\n\0]/;
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

function stringSchema(minLength: number, description: string): z.ZodType<string> {
  return z
    .string()
    .min(minLength)
    .max(MAX_STRING_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed")
    .describe(description);
}

function boundedString(description: string): z.ZodType<string> {
  return stringSchema(0, description);
}

function requiredString(description: string): z.ZodType<string> {
  return stringSchema(1, description);
}

function stringMap(description: string): z.ZodType<Record<string, string>> {
  const key = z
    .string()
    .max(MAX_MAP_KEY_LENGTH)
    .refine((value) => !DANGEROUS_KEYS.has(value), "Prototype-polluting key rejected")
    .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed");
  return z.record(key, z.string().max(MAX_STRING_LENGTH)).describe(description);
}

const subscriptionIdSchema = requiredString(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription."
);
const resourceGroupNameSchema = requiredString("The name of the resource group.");
const networkWatcherNameSchema = requiredString("The name of the network watcher resource.");
const packetCaptureNameSchema = requiredString("The name of the packet capture session.");

/** Path placeholder schemas, keyed by placeholder name. */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodType<string>>> = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  networkWatcherName: networkWatcherNameSchema,
  packetCaptureName: packetCaptureNameSchema,
};

/** Build the strict input schema for a path template (+ optional body). */
export function inputSchemaFor(path: string, body: z.ZodTypeAny | null): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = PARAM_SCHEMAS[name] ?? requiredString(name);
  }
  if (body !== null) {
    shape["body"] = body;
  }
  return z.object(shape).strict();
}

/** Tags object accepted by the PATCH operation. */
export const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({ tags: stringMap("Resource tags.").optional() })
  .strict();

/** Network watcher resource body. */
export const networkWatcherSchema = z
  .object({
    etag: boundedString("A unique read-only string that changes whenever the resource is updated.").optional(),
    id: boundedString("Resource ID.").optional(),
    location: boundedString("Resource location.").optional(),
    name: boundedString("Resource name.").optional(),
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
    tags: stringMap("Resource tags.").optional(),
    type: boundedString("Resource type.").optional(),
  })
  .strict();

/** Constraints that scope the available providers list. */
export const availableProvidersListParametersSchema = z
  .object({
    azureLocations: z.array(boundedString("A list of Azure regions.")).max(64).optional(),
    city: boundedString("The city or town for available providers list.").optional(),
    country: boundedString("The country for available providers list.").optional(),
    state: boundedString("The state for available providers list.").optional(),
  })
  .strict();

/** Geographic and time constraints of the reachability report. */
export const azureReachabilityReportParametersSchema = z
  .object({
    azureLocations: z.array(boundedString("Optional Azure regions to scope the query to.")).max(64).optional(),
    endTime: requiredString("The end time for the Azure reachability report (date-time)."),
    providerLocation: z
      .object({
        city: boundedString("The name of the city or town.").optional(),
        country: requiredString("The name of the country."),
        state: boundedString("The name of the state.").optional(),
      })
      .strict(),
    providers: z.array(boundedString("List of Internet service providers.")).max(64).optional(),
    startTime: requiredString("The start time for the Azure reachability report (date-time)."),
  })
  .strict();

/** Flow log configuration body. */
export const flowLogInformationSchema = z
  .object({
    properties: z
      .object({
        enabled: z.boolean(),
        retentionPolicy: z
          .object({
            days: z.number().int().min(0).max(365).optional(),
            enabled: z.boolean().optional(),
          })
          .strict()
          .optional(),
        storageId: requiredString("ID of the storage account which is used to store the flow log."),
      })
      .strict(),
    targetResourceId: requiredString("The ID of the resource to configure for flow logging."),
  })
  .strict();

/** Body that only names a target resource. */
export const targetResourceIdSchema = z
  .object({ targetResourceId: requiredString("The ID of the target resource.") })
  .strict();

/** Source and destination of a connectivity check. */
export const connectivityParametersSchema = z
  .object({
    destination: z
      .object({
        address: boundedString("The IP address or URI the connection attempt targets.").optional(),
        port: z.number().int().min(0).max(65535).optional(),
        resourceId: boundedString("The ID of the resource to which a connection attempt will be made.").optional(),
      })
      .strict(),
    source: z
      .object({
        port: z.number().int().min(0).max(65535).optional(),
        resourceId: requiredString("The ID of the resource from which a connectivity check will be initiated."),
      })
      .strict(),
  })
  .strict();

/** IP flow to verify against the NSG rules. */
export const verificationIpFlowParametersSchema = z
  .object({
    direction: z.enum(["Inbound", "Outbound"]),
    localIPAddress: requiredString("The local IP address (IPv4)."),
    localPort: requiredString("The local port, a single integer in the range (0-65535) or *."),
    protocol: z.enum(["TCP", "UDP"]),
    remoteIPAddress: requiredString("The remote IP address (IPv4)."),
    remotePort: requiredString("The remote port, a single integer in the range (0-65535) or *."),
    targetNicResourceId: boundedString("The NIC ID.").optional(),
    targetResourceId: requiredString("The ID of the target resource to perform next-hop on."),
  })
  .strict();

/** Source and destination endpoint of a next-hop query. */
export const nextHopParametersSchema = z
  .object({
    destinationIPAddress: requiredString("The destination IP address."),
    sourceIPAddress: requiredString("The source IP address."),
    targetNicResourceId: boundedString("The NIC ID.").optional(),
    targetResourceId: requiredString("The resource identifier of the target resource."),
  })
  .strict();

/** Packet capture creation body. */
export const packetCaptureSchema = z
  .object({
    properties: z
      .object({
        bytesToCapturePerPacket: z.number().int().min(0).optional(),
        filters: z
          .array(
            z
              .object({
                localIPAddress: boundedString("Local IP Address to be filtered on.").optional(),
                localPort: boundedString("Local port to be filtered on.").optional(),
                protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
                remoteIPAddress: boundedString("Remote IP Address to be filtered on.").optional(),
                remotePort: boundedString("Remote port to be filtered on.").optional(),
              })
              .strict()
          )
          .max(32)
          .optional(),
        storageLocation: z
          .object({
            filePath: boundedString("A valid local path on the targeting VM.").optional(),
            storageId: boundedString("The ID of the storage account to save the capture.").optional(),
            storagePath: boundedString("The URI of the storage path to save the packet capture.").optional(),
          })
          .strict(),
        target: requiredString("The ID of the targeted resource, only VM is currently supported."),
        timeLimitInSeconds: z.number().int().min(0).optional(),
        totalBytesPerSession: z.number().int().min(0).optional(),
      })
      .strict(),
  })
  .strict();

/** Resource to troubleshoot plus the storage location of the result. */
export const troubleshootingParametersSchema = z
  .object({
    properties: z
      .object({
        storageId: requiredString("The ID for the storage account to save the troubleshoot result."),
        storagePath: requiredString("The path to the blob to save the troubleshoot result in."),
      })
      .strict(),
    targetResourceId: requiredString("The target resource to troubleshoot."),
  })
  .strict();

/** Topology query scope. */
export const topologyParametersSchema = z
  .object({ targetResourceGroupName: requiredString("The name of the target resource group.") })
  .strict();
