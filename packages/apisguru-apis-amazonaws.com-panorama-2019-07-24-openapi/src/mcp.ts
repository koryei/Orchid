/**
 * Semantic MCP server for AWS Panorama (2019-07-24).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PanoramaClient,
  type JsonObject,
  type NetworkPayload,
  type NodeSignal,
  type TagMap,
} from "./client";

/** Identifier constrained to letters, digits, dash and underscore. */
const idSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\-_]+$/)
  .describe("Resource identifier: letters, digits, dash and underscore.");

/** Package identifier, which may embed forward slashes. */
const packageIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\-_/]+$/)
  .describe("Package ID: letters, digits, dash, underscore or forward slash.");

/** Node identifier, which may embed dots. */
const nodeIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\-_.]+$/)
  .describe("Node ID: letters, digits, dash, underscore or dot.");

/** `major.minor` package version. */
const versionSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^([0-9]+)\.([0-9]+)$/)
  .describe("Package version in major.minor form, for example 1.0.");

/** Lowercase alphanumeric patch version. */
const patchSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-z0-9]+$/)
  .describe("Patch version, lowercase alphanumeric.");

/** Twelve character owner account identifier. */
const ownerAccountSchema = z
  .string()
  .min(1)
  .max(12)
  .regex(/^[0-9a-z_]+$/)
  .describe("AWS account ID of the resource owner.");

/** ARN of an AWS resource. */
const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("ARN of the target resource, for example arn:aws:panorama:us-east-1:123456789012:package/name.");

/** Map of tag key to tag value. */
const tagMapSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= 50, {
    message: "at most 50 tags are allowed",
  })
  .describe("Tag map with at most 50 key/value pairs.");

/** Opaque pagination token. */
const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Pagination token returned by a previous truncated response.");

/** Page size between 0 and 25. */
const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(25)
  .describe("Maximum number of items to return in one page (0-25).");

/** Legacy string pagination limit. */
const maxResultsStringSchema = z
  .string()
  .describe("Legacy string-typed pagination limit.");

/** Legacy string pagination token. */
const nextTokenStringSchema = z
  .string()
  .describe("Legacy string-typed pagination token.");

/** Free-form description up to 255 characters. */
const descriptionSchema = z.string().max(255).describe("Human readable description.");

/** Application manifest document, escaped JSON under PayloadData. */
const manifestPayloadSchema = z
  .object({
    PayloadData: z
      .string()
      .min(1)
      .max(51200)
      .describe("Escaped JSON of the application manifest (graph.json)."),
  })
  .describe("The application manifest.");

/** Manifest override document. */
const manifestOverridesSchema = z
  .object({
    PayloadData: z
      .string()
      .max(51200)
      .optional()
      .describe("Escaped JSON of the manifest overrides document."),
  })
  .describe("Parameter overrides for the application manifest.");

/** Networking configuration accepted by ProvisionDevice. */
const networkPayloadSchema = z
  .object({
    Ethernet0: z
      .object({
        ConnectionType: z.enum(["STATIC_IP", "DHCP"]),
        StaticIpConnectionInfo: z
          .object({
            DefaultGateway: z.string().min(1).max(255),
            Dns: z.array(z.string().min(1).max(255)),
            IpAddress: z.string().min(1).max(255),
            Mask: z.string().min(1).max(255),
          })
          .optional(),
      })
      .optional(),
    Ethernet1: z
      .object({
        ConnectionType: z.enum(["STATIC_IP", "DHCP"]),
        StaticIpConnectionInfo: z
          .object({
            DefaultGateway: z.string().min(1).max(255),
            Dns: z.array(z.string().min(1).max(255)),
            IpAddress: z.string().min(1).max(255),
            Mask: z.string().min(1).max(255),
          })
          .optional(),
      })
      .optional(),
    Ntp: z
      .object({
        NtpServers: z.array(z.string().min(1).max(255)).min(0).max(5),
      })
      .optional(),
  })
  .describe("Network configuration for a device.");

/** One pause/resume signal for a node instance. */
const nodeSignalSchema = z.object({
  NodeInstanceId: idSchema.describe("The node instance's ID."),
  Signal: z.enum(["PAUSE", "RESUME"]).describe("Signal to send to the node instance."),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PanoramaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PanoramaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly invoke: (input: z.infer<S>, client: PanoramaClient) => Promise<unknown>;
}

let sharedClient: PanoramaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PanoramaClient {
  if (sharedClient === null) {
    sharedClient = new PanoramaClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: PanoramaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.invoke(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateApplicationInstance",
    description: "Creates an application instance and deploys it to a device.",
    method: "POST",
    path: "/application-instances",
    inputSchema: z.object({
      DefaultRuntimeContextDevice: idSchema.describe("A device's ID."),
      ManifestPayload: manifestPayloadSchema,
      ApplicationInstanceIdToReplace: idSchema.optional(),
      Description: descriptionSchema.optional(),
      ManifestOverridesPayload: manifestOverridesSchema.optional(),
      Name: idSchema.optional(),
      RuntimeRoleArn: z.string().min(1).max(255).optional(),
      Tags: tagMapSchema.optional(),
    }),
    invoke: (input, client) => client.createApplicationInstance(input as JsonObject),
  }),
  defineTool({
    name: "ListApplicationInstances",
    description: "Returns a list of application instances, optionally filtered by device or status.",
    method: "GET",
    path: "/application-instances",
    inputSchema: z.object({
      deviceId: idSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      statusFilter: z
        .enum([
          "DEPLOYMENT_SUCCEEDED",
          "DEPLOYMENT_ERROR",
          "REMOVAL_SUCCEEDED",
          "REMOVAL_FAILED",
          "PROCESSING_DEPLOYMENT",
          "PROCESSING_REMOVAL",
          "DEPLOYMENT_FAILED",
        ])
        .optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
    }),
    invoke: ({ MaxResults, NextToken, ...rest }, client) =>
      client.listApplicationInstances({ ...rest, MaxResults, NextToken }),
  }),
  defineTool({
    name: "CreateJobForDevices",
    description: "Creates a job to run on a device, such as a software update or reboot.",
    method: "POST",
    path: "/jobs",
    inputSchema: z.object({
      DeviceIds: z.array(idSchema).min(1).max(1).describe("ID of the target device."),
      JobType: z.enum(["OTA", "REBOOT"]).describe("The type of job to run."),
      DeviceJobConfig: z
        .object({
          OTAJobConfig: z
            .object({
              AllowMajorVersionUpdate: z.boolean().optional(),
              ImageVersion: z.string().min(1).max(255),
            })
            .optional(),
        })
        .optional(),
    }),
    invoke: (input, client) => client.createJobForDevices(input),
  }),
  defineTool({
    name: "ListDevicesJobs",
    description: "Returns a list of device jobs.",
    method: "GET",
    path: "/jobs",
    inputSchema: z.object({
      DeviceId: idSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    invoke: (input, client) => client.listDevicesJobs(input),
  }),
  defineTool({
    name: "CreateNodeFromTemplateJob",
    description: "Creates a camera stream node from a template.",
    method: "POST",
    path: "/packages/template-job",
    inputSchema: z.object({
      NodeName: z.string().min(1).max(128).regex(/^[a-zA-Z0-9\-_]+$/),
      OutputPackageName: z.string().min(1).max(128).regex(/^[a-zA-Z0-9\-_]+$/),
      OutputPackageVersion: versionSchema,
      TemplateParameters: z
        .record(z.string().min(1).max(255))
        .describe("Template parameters for the node."),
      TemplateType: z.enum(["RTSP_CAMERA_STREAM"]),
      JobTags: z
        .array(
          z.object({
            ResourceType: z.enum(["PACKAGE"]),
            Tags: tagMapSchema,
          })
        )
        .optional(),
      NodeDescription: descriptionSchema.optional(),
    }),
    invoke: (input, client) => client.createNodeFromTemplateJob(input as JsonObject),
  }),
  defineTool({
    name: "ListNodeFromTemplateJobs",
    description: "Returns a list of camera stream node jobs.",
    method: "GET",
    path: "/packages/template-job",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    invoke: (input, client) => client.listNodeFromTemplateJobs(input),
  }),
  defineTool({
    name: "CreatePackage",
    description: "Creates a package and a storage location in an Amazon S3 access point.",
    method: "POST",
    path: "/packages",
    inputSchema: z.object({
      PackageName: z.string().min(1).max(128).regex(/^[a-zA-Z0-9\-_]+$/),
      Tags: tagMapSchema.optional(),
    }),
    invoke: (input, client) => client.createPackage(input),
  }),
  defineTool({
    name: "ListPackages",
    description: "Returns a list of packages.",
    method: "GET",
    path: "/packages",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
    }),
    invoke: (input, client) => client.listPackages(input),
  }),
  defineTool({
    name: "CreatePackageImportJob",
    description: "Imports a node package.",
    method: "POST",
    path: "/packages/import-jobs",
    inputSchema: z.object({
      ClientToken: z.string().min(1).max(64).regex(/^[a-zA-Z0-9\-_]+$/),
      JobType: z.enum(["NODE_PACKAGE_VERSION", "MARKETPLACE_NODE_PACKAGE_VERSION"]),
      InputConfig: z
        .object({
          PackageVersionInputConfig: z
            .object({
              S3Location: z.object({
                BucketName: z.string().min(1).max(255),
                ObjectKey: z.string().min(1).max(255),
                Region: z.string().min(1).max(255).optional(),
              }),
            })
            .optional(),
        })
        .describe("Input configuration for the package import job."),
      OutputConfig: z
        .object({
          PackageVersionOutputConfig: z
            .object({
              MarkLatest: z.boolean().optional(),
              PackageName: z.string().min(1).max(128),
              PackageVersion: versionSchema,
            })
            .optional(),
        })
        .describe("Output configuration for the package import job."),
      JobTags: z
        .array(z.object({ ResourceType: z.enum(["PACKAGE"]), Tags: tagMapSchema }))
        .optional(),
    }),
    invoke: (input, client) => client.createPackageImportJob(input as JsonObject),
  }),
  defineTool({
    name: "ListPackageImportJobs",
    description: "Returns a list of package import jobs.",
    method: "GET",
    path: "/packages/import-jobs",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    invoke: (input, client) => client.listPackageImportJobs(input),
  }),
  defineTool({
    name: "DeleteDevice",
    description: "Deletes a device.",
    method: "DELETE",
    path: "/devices/{DeviceId}",
    inputSchema: z.object({ DeviceId: idSchema.describe("The device's ID.") }),
    invoke: ({ DeviceId }, client) => client.deleteDevice(DeviceId),
  }),
  defineTool({
    name: "DescribeDevice",
    description: "Returns information about a device.",
    method: "GET",
    path: "/devices/{DeviceId}",
    inputSchema: z.object({ DeviceId: idSchema.describe("The device's ID.") }),
    invoke: ({ DeviceId }, client) => client.describeDevice(DeviceId),
  }),
  defineTool({
    name: "UpdateDeviceMetadata",
    description: "Updates a device's metadata.",
    method: "PUT",
    path: "/devices/{DeviceId}",
    inputSchema: z.object({
      DeviceId: idSchema.describe("The device's ID."),
      Description: descriptionSchema.optional(),
    }),
    invoke: ({ DeviceId, Description }, client) =>
      client.updateDeviceMetadata(
        DeviceId,
        Description === undefined ? undefined : { Description }
      ),
  }),
  defineTool({
    name: "DeletePackage",
    description: "Deletes a package.",
    method: "DELETE",
    path: "/packages/{PackageId}",
    inputSchema: z.object({
      PackageId: packageIdSchema,
      ForceDelete: z
        .boolean()
        .optional()
        .describe("Delete the package even if it still has artifacts in its access point."),
    }),
    invoke: ({ PackageId, ForceDelete }, client) =>
      client.deletePackage(PackageId, ForceDelete === undefined ? undefined : { ForceDelete }),
  }),
  defineTool({
    name: "DeregisterPackageVersion",
    description: "Deregisters a package version.",
    method: "DELETE",
    path: "/packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion}",
    inputSchema: z.object({
      PackageId: packageIdSchema,
      PackageVersion: versionSchema,
      PatchVersion: patchSchema,
      OwnerAccount: ownerAccountSchema.optional(),
      UpdatedLatestPatchVersion: patchSchema.optional(),
    }),
    invoke: ({ PackageId, PackageVersion, PatchVersion, OwnerAccount, UpdatedLatestPatchVersion }, client) =>
      client.deregisterPackageVersion(
        { PackageId, PackageVersion, PatchVersion },
        { OwnerAccount, UpdatedLatestPatchVersion }
      ),
  }),
  defineTool({
    name: "RegisterPackageVersion",
    description: "Registers a package version.",
    method: "PUT",
    path: "/packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion}",
    inputSchema: z.object({
      PackageId: packageIdSchema,
      PackageVersion: versionSchema,
      PatchVersion: patchSchema,
      MarkLatest: z.boolean().optional(),
      OwnerAccount: ownerAccountSchema.optional(),
    }),
    invoke: ({ PackageId, PackageVersion, PatchVersion, MarkLatest, OwnerAccount }, client) =>
      client.registerPackageVersion(
        { PackageId, PackageVersion, PatchVersion },
        { MarkLatest, OwnerAccount }
      ),
  }),
  defineTool({
    name: "DescribeApplicationInstance",
    description: "Returns information about an application instance on a device.",
    method: "GET",
    path: "/application-instances/{ApplicationInstanceId}",
    inputSchema: z.object({ ApplicationInstanceId: idSchema }),
    invoke: ({ ApplicationInstanceId }, client) =>
      client.describeApplicationInstance(ApplicationInstanceId),
  }),
  defineTool({
    name: "RemoveApplicationInstance",
    description: "Removes an application instance.",
    method: "DELETE",
    path: "/application-instances/{ApplicationInstanceId}",
    inputSchema: z.object({ ApplicationInstanceId: idSchema }),
    invoke: ({ ApplicationInstanceId }, client) =>
      client.removeApplicationInstance(ApplicationInstanceId),
  }),
  defineTool({
    name: "DescribeApplicationInstanceDetails",
    description: "Returns information about an application instance's configuration manifest.",
    method: "GET",
    path: "/application-instances/{ApplicationInstanceId}/details",
    inputSchema: z.object({ ApplicationInstanceId: idSchema }),
    invoke: ({ ApplicationInstanceId }, client) =>
      client.describeApplicationInstanceDetails(ApplicationInstanceId),
  }),
  defineTool({
    name: "DescribeDeviceJob",
    description: "Returns information about a device job.",
    method: "GET",
    path: "/jobs/{JobId}",
    inputSchema: z.object({ JobId: idSchema }),
    invoke: ({ JobId }, client) => client.describeDeviceJob(JobId),
  }),
  defineTool({
    name: "DescribeNode",
    description: "Returns information about a node.",
    method: "GET",
    path: "/nodes/{NodeId}",
    inputSchema: z.object({
      NodeId: nodeIdSchema,
      OwnerAccount: ownerAccountSchema.optional(),
    }),
    invoke: ({ NodeId, OwnerAccount }, client) =>
      client.describeNode(NodeId, { OwnerAccount }),
  }),
  defineTool({
    name: "DescribeNodeFromTemplateJob",
    description: "Returns information about a job that created a camera stream node.",
    method: "GET",
    path: "/packages/template-job/{JobId}",
    inputSchema: z.object({ JobId: idSchema }),
    invoke: ({ JobId }, client) => client.describeNodeFromTemplateJob(JobId),
  }),
  defineTool({
    name: "DescribePackage",
    description: "Returns information about a package.",
    method: "GET",
    path: "/packages/metadata/{PackageId}",
    inputSchema: z.object({ PackageId: packageIdSchema }),
    invoke: ({ PackageId }, client) => client.describePackage(PackageId),
  }),
  defineTool({
    name: "DescribePackageImportJob",
    description: "Returns information about a package import job.",
    method: "GET",
    path: "/packages/import-jobs/{JobId}",
    inputSchema: z.object({ JobId: idSchema }),
    invoke: ({ JobId }, client) => client.describePackageImportJob(JobId),
  }),
  defineTool({
    name: "DescribePackageVersion",
    description: "Returns information about a package version.",
    method: "GET",
    path: "/packages/metadata/{PackageId}/versions/{PackageVersion}",
    inputSchema: z.object({
      PackageId: packageIdSchema,
      PackageVersion: versionSchema,
      OwnerAccount: ownerAccountSchema.optional(),
      PatchVersion: patchSchema.optional(),
    }),
    invoke: ({ PackageId, PackageVersion, OwnerAccount, PatchVersion }, client) =>
      client.describePackageVersion({ PackageId, PackageVersion }, { OwnerAccount, PatchVersion }),
  }),
  defineTool({
    name: "ListApplicationInstanceDependencies",
    description: "Returns a list of application instance dependencies.",
    method: "GET",
    path: "/application-instances/{ApplicationInstanceId}/package-dependencies",
    inputSchema: z.object({
      ApplicationInstanceId: idSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
    }),
    invoke: ({ ApplicationInstanceId, ...rest }, client) =>
      client.listApplicationInstanceDependencies(ApplicationInstanceId, rest),
  }),
  defineTool({
    name: "ListApplicationInstanceNodeInstances",
    description: "Returns a list of application node instances.",
    method: "GET",
    path: "/application-instances/{ApplicationInstanceId}/node-instances",
    inputSchema: z.object({
      ApplicationInstanceId: idSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
    }),
    invoke: ({ ApplicationInstanceId, ...rest }, client) =>
      client.listApplicationInstanceNodeInstances(ApplicationInstanceId, rest),
  }),
  defineTool({
    name: "ListDevices",
    description: "Returns a list of devices, optionally filtered and sorted.",
    method: "GET",
    path: "/devices",
    inputSchema: z.object({
      DeviceAggregatedStatusFilter: z
        .enum([
          "ERROR",
          "AWAITING_PROVISIONING",
          "PENDING",
          "FAILED",
          "DELETING",
          "ONLINE",
          "OFFLINE",
          "LEASE_EXPIRED",
          "UPDATE_NEEDED",
          "REBOOTING",
        ])
        .optional(),
      MaxResults: maxResultsSchema.optional(),
      NameFilter: z.string().optional(),
      NextToken: nextTokenSchema.optional(),
      SortBy: z
        .enum(["DEVICE_ID", "CREATED_TIME", "NAME", "DEVICE_AGGREGATED_STATUS"])
        .optional(),
      SortOrder: z.enum(["ASCENDING", "DESCENDING"]).optional(),
    }),
    invoke: (input, client) => client.listDevices(input),
  }),
  defineTool({
    name: "ProvisionDevice",
    description:
      "Creates a device and returns a configuration archive containing a short-lived provisioning certificate.",
    method: "POST",
    path: "/devices",
    inputSchema: z.object({
      Name: idSchema.describe("A name for the device."),
      Description: descriptionSchema.optional(),
      NetworkingConfiguration: networkPayloadSchema.optional(),
      Tags: tagMapSchema.optional(),
    }),
    invoke: (input, client) => client.provisionDevice(input as {
      Description?: string;
      Name: string;
      NetworkingConfiguration?: NetworkPayload;
      Tags?: TagMap;
    }),
  }),
  defineTool({
    name: "ListNodes",
    description: "Returns a list of nodes, optionally filtered by category, owner or package.",
    method: "GET",
    path: "/nodes",
    inputSchema: z.object({
      category: z.enum(["BUSINESS_LOGIC", "ML_MODEL", "MEDIA_SOURCE", "MEDIA_SINK"]).optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      ownerAccount: ownerAccountSchema.optional(),
      packageName: z.string().min(1).max(128).optional(),
      packageVersion: versionSchema.optional(),
      patchVersion: patchSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
    }),
    invoke: (input, client) => client.listNodes(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of tags for a resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: arnSchema }),
    invoke: ({ ResourceArn }, client) => client.listTagsForResource(ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags a resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      Tags: tagMapSchema.describe("Tags to add to the resource."),
    }),
    invoke: ({ ResourceArn, Tags }, client) => client.tagResource(ResourceArn, { Tags }),
  }),
  defineTool({
    name: "SignalApplicationInstanceNodeInstances",
    description: "Signals camera nodes to stop or resume processing.",
    method: "PUT",
    path: "/application-instances/{ApplicationInstanceId}/node-signals",
    inputSchema: z.object({
      ApplicationInstanceId: idSchema,
      NodeSignals: z.array(nodeSignalSchema).min(1).describe("A list of signals."),
    }),
    invoke: ({ ApplicationInstanceId, NodeSignals }, client) =>
      client.signalApplicationInstanceNodeInstances(ApplicationInstanceId, {
        NodeSignals: NodeSignals as NodeSignal[],
      }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(50).describe("Tag keys to remove."),
    }),
    invoke: ({ ResourceArn, tagKeys }, client) => client.untagResource(ResourceArn, tagKeys),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: PanoramaClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
