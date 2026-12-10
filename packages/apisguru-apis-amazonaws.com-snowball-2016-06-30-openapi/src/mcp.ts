/**
 * Semantic MCP server for Amazon Import/Export Snowball (2016-06-30).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { SnowballClient, type SnowballResult, targetPath } from "./client";

const jobIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("39-character job ID, for example JID123e4567-e89b-12d3-a456-426655440000.");

const clusterIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("39-character cluster ID, for example CID123e4567-e89b-12d3-a456-426655440000.");

const addressIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Automatically generated ID of a shipping address, prefixed with ADID.");

const longTermPricingIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("ID of a long-term pricing plan, prefixed with LTPID.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .optional()
  .describe("Pagination limit: maximum number of entries to return.");

const nextTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Pagination token returned by a previous call.");

const jobTypeSchema = z
  .enum(["IMPORT", "EXPORT", "LOCAL_USE"])
  .describe("Whether the job imports, exports or uses data locally.");

const snowballTypeSchema = z
  .enum(["STANDARD", "EDGE", "EDGE_C", "EDGE_CG", "EDGE_S", "SNC1_HDD", "SNC1_SSD", "V3_5C", "V3_5S", "RACK_5U_C"])
  .describe("Type of Snow Family device used for the job or cluster.");

const shippingOptionSchema = z
  .enum(["SECOND_DAY", "NEXT_DAY", "EXPRESS", "STANDARD"])
  .describe("Shipping speed for the device.");

const addressSchema = z
  .object({
    Name: z.string().max(1024).optional().describe("Name of the person receiving the device."),
    Company: z.string().max(1024).optional().describe("Company receiving the device."),
    Street1: z.string().max(1024).optional().describe("First street address line."),
    Street2: z.string().max(1024).optional().describe("Second street address line."),
    Street3: z.string().max(1024).optional().describe("Third street address line."),
    City: z.string().max(1024).optional().describe("City of the address."),
    StateOrProvince: z.string().max(1024).optional().describe("State or province of the address."),
    Country: z.string().max(1024).optional().describe("Country of the address."),
    PostalCode: z.string().max(1024).optional().describe("Postal code of the address."),
    PhoneNumber: z.string().max(1024).optional().describe("Phone number of the address contact."),
    IsRestricted: z.boolean().optional().describe("Marks the address as restricted access."),
    Type: z
      .enum(["CUST_PICKUP", "AWS_SHIP"])
      .optional()
      .describe("Differentiates a delivery address from a pickup address."),
  })
  .strict()
  .describe("Shipping address of a Snow device.");

const keyRangeSchema = z
  .object({
    BeginMarker: z.string().optional().describe("Inclusive start key of an export range."),
    EndMarker: z.string().optional().describe("Inclusive end key of an export range."),
  })
  .strict()
  .describe("Optional UTF-8 sorted key range of an S3 resource.");

const targetOnDeviceServiceSchema = z
  .object({
    ServiceName: z.enum(["NFS_ON_DEVICE_SERVICE", "S3_ON_DEVICE_SERVICE"]).optional(),
    TransferOption: z.enum(["IMPORT", "EXPORT", "LOCAL_USE"]).optional(),
  })
  .strict()
  .describe("Service on the device that the transferred data belongs to.");

const s3ResourceSchema = z
  .object({
    BucketArn: z.string().min(1).optional().describe("ARN of the S3 bucket."),
    KeyRange: keyRangeSchema.optional(),
    TargetOnDeviceServices: z
      .array(targetOnDeviceServiceSchema)
      .optional()
      .describe("Services on the device used by this bucket."),
  })
  .strict()
  .describe("One S3 bucket associated with a job.");

const eventTriggerSchema = z
  .object({ EventResourceARN: z.string().min(1).optional().describe("ARN of the triggering S3 resource.") })
  .strict()
  .describe("Event trigger of a Lambda function.");

const lambdaResourceSchema = z
  .object({
    LambdaArn: z.string().min(1).optional().describe("ARN of the Lambda function to invoke."),
    EventTriggers: z.array(eventTriggerSchema).optional().describe("Resources that trigger the function."),
  })
  .strict()
  .describe("Lambda function associated with a job.");

const ec2AmiResourceSchema = z
  .object({
    AmiId: z.string().min(1).describe("ID of the AMI in Amazon EC2."),
    SnowballAmiId: z.string().optional().describe("ID of the AMI on the Snow device."),
  })
  .strict()
  .describe("EC2-compatible AMI associated with a job.");

const jobResourceSchema = z
  .object({
    S3Resources: z.array(s3ResourceSchema).optional().describe("S3 buckets transferred by the job."),
    LambdaResources: z.array(lambdaResourceSchema).optional().describe("Lambda functions of the job."),
    Ec2AmiResources: z.array(ec2AmiResourceSchema).optional().describe("AMIs associated with the job."),
  })
  .strict()
  .describe("Resources transferred by or attached to a job.");

const notificationSchema = z
  .object({
    SnsTopicARN: z.string().min(1).optional().describe("ARN of the SNS topic to notify."),
    JobStatesToNotify: z.array(z.string().min(1)).optional().describe("Job states that trigger a notification."),
    NotifyAll: z.boolean().optional().describe("Notify on every job state change."),
    DevicePickupSnsTopicARN: z.string().min(1).optional().describe("SNS topic for device pickup events."),
  })
  .strict()
  .describe("SNS notification settings of a job.");

const taxDocumentsSchema = z
  .object({
    IND: z
      .object({ GSTIN: z.string().min(15).max(15).optional().describe("India GST identification number.") })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Tax documents required in the region.");

const pickupDetailsSchema = z
  .object({
    Name: z.string().optional().describe("Name of the person picking up the device."),
    PhoneNumber: z.string().optional().describe("Phone number of that person."),
    Email: z.string().optional().describe("Email address of that person."),
    IdentificationNumber: z.string().optional().describe("Credential identifying that person."),
    IdentificationExpirationDate: z.string().optional().describe("Expiration date of the credential."),
    IdentificationIssuingOrg: z.string().optional().describe("Organization that issued the credential."),
    DevicePickupId: z.string().optional().describe("Unique ID of the device to pick up."),
  })
  .strict()
  .describe("Information identifying the person picking up a device.");

const onDeviceServiceConfigurationSchema = z
  .object({
    NFSOnDeviceService: z
      .object({
        StorageLimit: z.number().int().min(0).optional().describe("Maximum NFS storage on the device."),
        StorageUnit: z.enum(["TB"]).optional().describe("Scale unit of the NFS storage."),
      })
      .strict()
      .optional(),
    TGWOnDeviceService: z
      .object({
        StorageLimit: z.number().int().min(0).optional().describe("Maximum number of virtual tapes."),
        StorageUnit: z.enum(["TB"]).optional().describe("Scale unit of the virtual tapes."),
      })
      .strict()
      .optional(),
    EKSOnDeviceService: z
      .object({
        KubernetesVersion: z.string().optional().describe("Kubernetes version of EKS Anywhere."),
        EKSAnywhereVersion: z.string().optional().describe("EKS Anywhere version on the device."),
      })
      .strict()
      .optional(),
    S3OnDeviceService: z
      .object({
        StorageLimit: z.number().min(0).optional().describe("S3 storage limit on the device."),
        StorageUnit: z.enum(["TB"]).optional().describe("Storage unit, currently TB only."),
        ServiceSize: z.number().int().min(3).max(16).optional().describe("Nodes needed for S3 storage."),
        FaultTolerance: z.number().int().min(1).max(4).optional().describe("Nodes that may fail safely."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Configuration of the services running on the device.");

const deviceConfigurationSchema = z
  .object({
    SnowconeDeviceConfiguration: z
      .object({
        WirelessConnection: z
          .object({ IsWifiEnabled: z.boolean().optional().describe("Enables the Wi-Fi adapter.") })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Hardware configuration of a Snowcone device.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SnowballClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SnowballClient) => Promise<unknown>;
}

let sharedClient: SnowballClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SnowballClient {
  if (sharedClient === null) {
    sharedClient = new SnowballClient();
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
    handler: (input: unknown, client?: SnowballClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

const paginationShape = { MaxResults: maxResultsSchema, NextToken: nextTokenSchema };

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelCluster",
    description:
      "Cancels a cluster job while it is in the AwaitingQuorum state. After that window the cluster can no longer be cancelled.",
    method: "POST",
    path: targetPath("CancelCluster"),
    inputSchema: z.object({ ClusterId: clusterIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.cancelCluster(input),
  }),
  defineTool({
    name: "CancelJob",
    description:
      "Cancels the specified job. Only possible before the job state changes to PreparingAppliance; check DescribeJob for the current state.",
    method: "POST",
    path: targetPath("CancelJob"),
    inputSchema: z.object({ JobId: jobIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.cancelJob(input),
  }),
  defineTool({
    name: "CreateAddress",
    description:
      "Creates an address for a Snow device to be shipped to. The address must be inside the serviceable area of the region.",
    method: "POST",
    path: targetPath("CreateAddress"),
    inputSchema: z.object({ Address: addressSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.createAddress(input),
  }),
  defineTool({
    name: "CreateCluster",
    description:
      "Creates an empty cluster of up to five nodes. Node jobs are created separately with CreateJob; the cluster ships once they exist.",
    method: "POST",
    path: targetPath("CreateCluster"),
    inputSchema: z
      .object({
        JobType: jobTypeSchema,
        AddressId: addressIdSchema,
        SnowballType: snowballTypeSchema,
        ShippingOption: shippingOptionSchema,
        Resources: jobResourceSchema.optional(),
        OnDeviceServiceConfiguration: onDeviceServiceConfigurationSchema.optional(),
        Description: z.string().max(1024).optional().describe("Optional cluster description."),
        KmsKeyARN: z.string().max(255).optional().describe("KMS key ARN associated with the cluster."),
        RoleARN: z.string().max(255).optional().describe("IAM role ARN associated with the cluster."),
        Notification: notificationSchema.optional(),
        ForwardingAddressId: addressIdSchema.optional(),
        TaxDocuments: taxDocumentsSchema.optional(),
        RemoteManagement: z
          .enum(["INSTALLED_ONLY", "INSTALLED_AUTOSTART", "NOT_INSTALLED"])
          .optional()
          .describe("Remote management mode of the cluster devices."),
        InitialClusterSize: z
          .number()
          .int()
          .min(0)
          .max(16)
          .optional()
          .describe("Number of node jobs to create with the cluster."),
        ForceCreateJobs: z.boolean().optional().describe("Force creation when over- or under-provisioned."),
        LongTermPricingIds: z
          .array(longTermPricingIdSchema)
          .optional()
          .describe("Long-term pricing plans attached to the node jobs."),
        SnowballCapacityPreference: z
          .enum(["T50", "T80", "T100", "T42", "T98", "T8", "T14", "T32", "NoPreference", "T240", "T13"])
          .optional()
          .describe("Preferred device capacity."),
      })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.createCluster(input),
  }),
  defineTool({
    name: "CreateJob",
    description:
      "Creates a job that imports or exports data between Amazon S3 and on-premises storage. For a cluster node only clusterId is needed.",
    method: "POST",
    path: targetPath("CreateJob"),
    inputSchema: z
      .object({
        JobType: jobTypeSchema.optional(),
        Resources: jobResourceSchema.optional(),
        OnDeviceServiceConfiguration: onDeviceServiceConfigurationSchema.optional(),
        Description: z.string().max(1024).optional().describe("Optional job description."),
        AddressId: addressIdSchema.optional(),
        KmsKeyARN: z.string().max(255).optional().describe("KMS key ARN associated with the job."),
        RoleARN: z.string().max(255).optional().describe("IAM role ARN associated with the job."),
        SnowballCapacityPreference: z
          .enum(["T50", "T80", "T100", "T42", "T98", "T8", "T14", "T32", "NoPreference", "T240", "T13"])
          .optional()
          .describe("Preferred device capacity."),
        ShippingOption: shippingOptionSchema.optional(),
        Notification: notificationSchema.optional(),
        ClusterId: clusterIdSchema.optional(),
        SnowballType: snowballTypeSchema.optional(),
        ForwardingAddressId: addressIdSchema.optional(),
        TaxDocuments: taxDocumentsSchema.optional(),
        DeviceConfiguration: deviceConfigurationSchema.optional(),
        RemoteManagement: z
          .enum(["INSTALLED_ONLY", "INSTALLED_AUTOSTART", "NOT_INSTALLED"])
          .optional()
          .describe("Remote management mode of the device."),
        LongTermPricingId: longTermPricingIdSchema.optional(),
        ImpactLevel: z
          .enum(["IL2", "IL4", "IL5", "IL6", "IL99"])
          .optional()
          .describe("Highest impact level of the data on the device."),
        PickupDetails: pickupDetailsSchema.optional(),
      })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.createJob(input),
  }),
  defineTool({
    name: "CreateLongTermPricing",
    description:
      "Creates a 1-year or 3-year long-term pricing plan for a device. The device is billed upfront at a discounted rate.",
    method: "POST",
    path: targetPath("CreateLongTermPricing"),
    inputSchema: z
      .object({
        LongTermPricingType: z
          .enum(["OneYear", "ThreeYear", "OneMonth"])
          .describe("Length of the long-term pricing plan."),
        SnowballType: snowballTypeSchema,
        IsLongTermPricingAutoRenew: z.boolean().optional().describe("Renew the plan automatically."),
      })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.createLongTermPricing(input),
  }),
  defineTool({
    name: "CreateReturnShippingLabel",
    description: "Creates the shipping label used to return a Snow device to Amazon Web Services.",
    method: "POST",
    path: targetPath("CreateReturnShippingLabel"),
    inputSchema: z
      .object({ JobId: jobIdSchema, ShippingOption: shippingOptionSchema.optional() })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.createReturnShippingLabel(input),
  }),
  defineTool({
    name: "DescribeAddress",
    description: "Returns the details of one address as an Address object, looked up by address ID.",
    method: "POST",
    path: targetPath("DescribeAddress"),
    inputSchema: z.object({ AddressId: addressIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.describeAddress(input),
  }),
  defineTool({
    name: "DescribeAddresses",
    description:
      "Returns the ADDRESS objects of the account, paginated. In US regions the list spans every US region.",
    method: "POST",
    path: targetPath("DescribeAddresses"),
    inputSchema: z.object(paginationShape).strict(),
    handler: (input, client): Promise<SnowballResult> => client.describeAddresses(input),
  }),
  defineTool({
    name: "DescribeCluster",
    description:
      "Returns shipping information, status and metadata of one cluster, including its node configuration.",
    method: "POST",
    path: targetPath("DescribeCluster"),
    inputSchema: z.object({ ClusterId: clusterIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.describeCluster(input),
  }),
  defineTool({
    name: "DescribeJob",
    description:
      "Returns shipping information, status and metadata of one job, plus the metadata of its job parts.",
    method: "POST",
    path: targetPath("DescribeJob"),
    inputSchema: z.object({ JobId: jobIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.describeJob(input),
  }),
  defineTool({
    name: "DescribeReturnShippingLabel",
    description: "Returns the status, expiration date and download URI of a job's return shipping label.",
    method: "POST",
    path: targetPath("DescribeReturnShippingLabel"),
    inputSchema: z.object({ JobId: jobIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.describeReturnShippingLabel(input),
  }),
  defineTool({
    name: "GetJobManifest",
    description:
      "Returns a presigned S3 URL for the manifest of a job. The link is valid for 60 minutes and the job must have reached WithCustomer.",
    method: "POST",
    path: targetPath("GetJobManifest"),
    inputSchema: z.object({ JobId: jobIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.getJobManifest(input),
  }),
  defineTool({
    name: "GetJobUnlockCode",
    description:
      "Returns the 29-character unlock code that decrypts the manifest of a job in the WithCustomer state.",
    method: "POST",
    path: targetPath("GetJobUnlockCode"),
    inputSchema: z.object({ JobId: jobIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.getJobUnlockCode(input),
  }),
  defineTool({
    name: "GetSnowballUsage",
    description:
      "Returns the Snow Family service limit of the account and the number of devices currently in use.",
    method: "POST",
    path: targetPath("GetSnowballUsage"),
    inputSchema: z.object({}).strict(),
    handler: (input, client): Promise<SnowballResult> => client.getSnowballUsage(input),
  }),
  defineTool({
    name: "GetSoftwareUpdates",
    description:
      "Returns a presigned S3 URL for the software update file of a job; the URL stays valid for two days.",
    method: "POST",
    path: targetPath("GetSoftwareUpdates"),
    inputSchema: z.object({ JobId: jobIdSchema }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.getSoftwareUpdates(input),
  }),
  defineTool({
    name: "ListClusterJobs",
    description: "Returns the JobListEntry objects of one cluster, paginated by MaxResults and NextToken.",
    method: "POST",
    path: targetPath("ListClusterJobs"),
    inputSchema: z.object({ ClusterId: clusterIdSchema, ...paginationShape }).strict(),
    handler: (input, client): Promise<SnowballResult> => client.listClusterJobs(input),
  }),
  defineTool({
    name: "ListClusters",
    description: "Returns the ClusterListEntry objects of the account with state, ID and creation date.",
    method: "POST",
    path: targetPath("ListClusters"),
    inputSchema: z.object(paginationShape).strict(),
    handler: (input, client): Promise<SnowballResult> => client.listClusters(input),
  }),
  defineTool({
    name: "ListCompatibleImages",
    description:
      "Returns the EC2-compatible AMIs of the account that can run on a Snow device, such as Amazon Linux 2 or Ubuntu images.",
    method: "POST",
    path: targetPath("ListCompatibleImages"),
    inputSchema: z.object(paginationShape).strict(),
    handler: (input, client): Promise<SnowballResult> => client.listCompatibleImages(input),
  }),
  defineTool({
    name: "ListJobs",
    description:
      "Returns the JobListEntry objects of the account with state, ID and job-part flag, newest first and paginated.",
    method: "POST",
    path: targetPath("ListJobs"),
    inputSchema: z.object(paginationShape).strict(),
    handler: (input, client): Promise<SnowballResult> => client.listJobs(input),
  }),
  defineTool({
    name: "ListLongTermPricing",
    description: "Lists the long-term pricing plans of the account with their status, type and job IDs.",
    method: "POST",
    path: targetPath("ListLongTermPricing"),
    inputSchema: z.object(paginationShape).strict(),
    handler: (input, client): Promise<SnowballResult> => client.listLongTermPricing(input),
  }),
  defineTool({
    name: "ListPickupLocations",
    description: "Lists the locations from which a device can be picked up, paginated.",
    method: "POST",
    path: targetPath("ListPickupLocations"),
    inputSchema: z.object(paginationShape).strict(),
    handler: (input, client): Promise<SnowballResult> => client.listPickupLocations(input),
  }),
  defineTool({
    name: "ListServiceVersions",
    description:
      "Lists the supported versions of an on-device service such as Kubernetes or EKS Anywhere, plus its dependent services.",
    method: "POST",
    path: targetPath("ListServiceVersions"),
    inputSchema: z
      .object({
        ServiceName: z.enum(["KUBERNETES", "EKS_ANYWHERE"]).describe("Service to list versions for."),
        DependentServices: z
          .array(
            z
              .object({
                ServiceName: z.enum(["KUBERNETES", "EKS_ANYWHERE"]).optional(),
                ServiceVersion: z.object({ Version: z.string().optional() }).strict().optional(),
              })
              .strict()
          )
          .optional()
          .describe("Names and versions of dependency services in use."),
        MaxResults: maxResultsSchema,
        NextToken: nextTokenSchema,
      })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.listServiceVersions(input),
  }),
  defineTool({
    name: "UpdateCluster",
    description:
      "Updates a cluster while it is in AwaitingQuorum: role, description, resources, address, shipping speed and notification.",
    method: "POST",
    path: targetPath("UpdateCluster"),
    inputSchema: z
      .object({
        ClusterId: clusterIdSchema,
        RoleARN: z.string().max(255).optional().describe("New IAM role ARN of the cluster."),
        Description: z.string().max(1024).optional().describe("New cluster description."),
        Resources: jobResourceSchema.optional(),
        OnDeviceServiceConfiguration: onDeviceServiceConfigurationSchema.optional(),
        AddressId: addressIdSchema.optional(),
        ShippingOption: shippingOptionSchema.optional(),
        Notification: notificationSchema.optional(),
        ForwardingAddressId: addressIdSchema.optional(),
      })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.updateCluster(input),
  }),
  defineTool({
    name: "UpdateJob",
    description:
      "Updates a job while it is in the New state: role, notification, resources, address, shipping speed, description and pickup details.",
    method: "POST",
    path: targetPath("UpdateJob"),
    inputSchema: z
      .object({
        JobId: jobIdSchema,
        RoleARN: z.string().max(255).optional().describe("New IAM role ARN of the job."),
        Notification: notificationSchema.optional(),
        Resources: jobResourceSchema.optional(),
        OnDeviceServiceConfiguration: onDeviceServiceConfigurationSchema.optional(),
        AddressId: addressIdSchema.optional(),
        ShippingOption: shippingOptionSchema.optional(),
        Description: z.string().max(1024).optional().describe("New job description."),
        SnowballCapacityPreference: z
          .enum(["T50", "T80", "T100", "T42", "T98", "T8", "T14", "T32", "NoPreference", "T240", "T13"])
          .optional()
          .describe("New device capacity preference."),
        ForwardingAddressId: addressIdSchema.optional(),
        PickupDetails: pickupDetailsSchema.optional(),
      })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.updateJob(input),
  }),
  defineTool({
    name: "UpdateJobShipmentState",
    description:
      "Records a shipment state change: RECEIVED when the device arrives, RETURNED when it is sent back to AWS.",
    method: "POST",
    path: targetPath("UpdateJobShipmentState"),
    inputSchema: z
      .object({
        JobId: jobIdSchema,
        ShipmentState: z.enum(["RECEIVED", "RETURNED"]).describe("New state of the shipment."),
      })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.updateJobShipmentState(input),
  }),
  defineTool({
    name: "UpdateLongTermPricing",
    description:
      "Updates a long-term pricing plan: replaces the device with a new job or toggles automatic renewal.",
    method: "POST",
    path: targetPath("UpdateLongTermPricing"),
    inputSchema: z
      .object({
        LongTermPricingId: longTermPricingIdSchema,
        ReplacementJob: jobIdSchema.optional(),
        IsLongTermPricingAutoRenew: z.boolean().optional().describe("Renew the plan automatically."),
      })
      .strict(),
    handler: (input, client): Promise<SnowballResult> => client.updateLongTermPricing(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  client?: SnowballClient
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
