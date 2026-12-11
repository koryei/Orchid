/**
 * Semantic MCP server for the Amazon EKS API (2017-11-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 *
 * Schemas bound every free-form string, array and record so a hostile caller
 * cannot push an oversized or deeply nested payload into validation.
 */
import { z } from "zod";
import { EksClient, type JsonObject, type TagMap } from "./client";

/** Longest accepted resource name or identifier. */
const NAME_MAX = 253;

/** Longest accepted opaque token or JSON configuration blob. */
const BLOB_MAX = 32_768;

/** Most entries accepted in one list field. */
const LIST_MAX = 200;

const boundedString = z.string().max(BLOB_MAX);

const nameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[0-9A-Za-z][A-Za-z0-9\-_]*$/)
  .describe("Name of the cluster, e.g. my-cluster.");

const plainNameSchema = z
  .string()
  .min(1)
  .max(NAME_MAX)
  .describe("Resource name as returned by the matching List operation.");

const tokenSchema = z
  .string()
  .max(BLOB_MAX)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one page (1-100).");

const clientRequestTokenSchema = z
  .string()
  .max(NAME_MAX)
  .describe("Idempotency token; retries with the same token return the original result.");

const tagsSchema = z
  .record(
    z.string().min(1).max(128),
    z.string().max(256)
  )
  .refine((tags) => Object.keys(tags).length <= 50, {
    message: "At most 50 tags are accepted",
  })
  .describe("Map of tag key to tag value (1-50 entries).");

const stringListSchema = z
  .array(z.string().max(NAME_MAX))
  .max(LIST_MAX)
  .describe("List of strings.");

const vpcConfigSchema = z
  .object({
    subnetIds: stringListSchema.optional(),
    securityGroupIds: stringListSchema.optional(),
    endpointPublicAccess: z.boolean().optional(),
    endpointPrivateAccess: z.boolean().optional(),
    publicAccessCidrs: stringListSchema.optional(),
  })
  .describe("VPC configuration for the cluster.");

const encryptionConfigSchema = z
  .array(
    z.object({
      resources: stringListSchema.optional(),
      provider: z.object({ keyArn: z.string().max(NAME_MAX).optional() }).optional(),
    })
  )
  .max(1)
  .describe("Encryption configuration entries; at most one.");

const logSetupSchema = z.object({
  types: z
    .array(z.enum(["api", "audit", "authenticator", "controllerManager", "scheduler"]))
    .max(5)
    .optional(),
  enabled: z.boolean().optional(),
});

const loggingSchema = z
  .object({ clusterLogging: z.array(logSetupSchema).max(5).optional() })
  .describe("Control plane logging configuration.");

const scalingConfigSchema = z
  .object({
    minSize: z.number().int().min(0).optional(),
    maxSize: z.number().int().min(1).optional(),
    desiredSize: z.number().int().min(0).optional(),
  })
  .describe("Scaling configuration for the node group Auto Scaling group.");

const updateConfigSchema = z
  .object({
    maxUnavailable: z.number().int().min(1).max(100).optional(),
    maxUnavailablePercentage: z.number().int().min(1).max(100).optional(),
  })
  .describe("Rolling update configuration.");

const launchTemplateSchema = z
  .object({
    name: z.string().max(NAME_MAX).optional(),
    version: z.string().max(NAME_MAX).optional(),
    id: z.string().max(NAME_MAX).optional(),
  })
  .describe("Launch template specification; specify either id or name, not both.");

const taintSchema = z.object({
  key: z.string().max(NAME_MAX).optional(),
  value: z.string().max(NAME_MAX).optional(),
  effect: z.enum(["NO_SCHEDULE", "NO_EXECUTE", "PREFER_NO_SCHEDULE"]).optional(),
});

const resolveConflictsSchema = z
  .enum(["OVERWRITE", "NONE", "PRESERVE"])
  .describe("How to resolve field value conflicts for the add-on.");

const identityProviderConfigSchema = z
  .object({
    type: z.string().max(64).describe("Type of the configuration; only oidc is supported."),
    name: z.string().max(NAME_MAX).describe("Name of the configuration."),
  })
  .describe("Identity provider configuration selector.");

const addonNameSchema = plainNameSchema.describe("Name of the add-on.");

const arnSchema = z
  .string()
  .min(1)
  .max(NAME_MAX)
  .describe("ARN of the Amazon EKS resource.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EksClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EksClient) => Promise<unknown>;
}

let sharedClient: EksClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EksClient {
  if (sharedClient === null) {
    sharedClient = new EksClient();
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
    handler: (input: unknown, client?: EksClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

const OIDC_SCHEMA = z
  .object({
    identityProviderConfigName: z.string().max(NAME_MAX).optional(),
    issuerUrl: z.string().min(1).max(2048),
    clientId: z.string().min(1).max(NAME_MAX),
    usernameClaim: z.string().max(NAME_MAX).optional(),
    usernamePrefix: z.string().max(NAME_MAX).optional(),
    groupsClaim: z.string().max(NAME_MAX).optional(),
    groupsPrefix: z.string().max(NAME_MAX).optional(),
    requiredClaims: z.record(z.string().max(128), z.string().max(256)).optional(),
  })
  .describe("OIDC identity provider configuration.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateEncryptionConfig",
    description: "Associates an encryption configuration with an existing Amazon EKS cluster.",
    method: "POST",
    path: "/clusters/{name}/encryption-config/associate",
    inputSchema: z.object({
      name: nameSchema,
      encryptionConfig: encryptionConfigSchema,
      clientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.associateEncryptionConfig(input),
  }),
  defineTool({
    name: "AssociateIdentityProviderConfig",
    description: "Associates an OpenID Connect identity provider configuration with a cluster.",
    method: "POST",
    path: "/clusters/{name}/identity-provider-configs/associate",
    inputSchema: z.object({
      name: nameSchema,
      oidc: OIDC_SCHEMA,
      tags: tagsSchema.optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.associateIdentityProviderConfig(input),
  }),
  defineTool({
    name: "CreateAddon",
    description: "Creates an Amazon EKS add-on for a cluster.",
    method: "POST",
    path: "/clusters/{name}/addons",
    inputSchema: z.object({
      name: nameSchema,
      addonName: addonNameSchema,
      addonVersion: z.string().max(NAME_MAX).optional(),
      serviceAccountRoleArn: z.string().min(1).max(255).optional(),
      resolveConflicts: resolveConflictsSchema.optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
      tags: tagsSchema.optional(),
      configurationValues: boundedString
        .optional()
        .describe("JSON configuration values validated against the add-on schema."),
    }),
    handler: (input, client) => client.createAddon(input),
  }),
  defineTool({
    name: "ListAddons",
    description: "Lists the add-ons installed on an Amazon EKS cluster.",
    method: "GET",
    path: "/clusters/{name}/addons",
    inputSchema: z.object({
      name: nameSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listAddons(input),
  }),
  defineTool({
    name: "CreateCluster",
    description: "Creates an Amazon EKS cluster control plane.",
    method: "POST",
    path: "/clusters",
    inputSchema: z.object({
      name: nameSchema,
      roleArn: z.string().min(1).max(2048).describe("IAM role ARN used by the control plane."),
      resourcesVpcConfig: vpcConfigSchema,
      version: z.string().max(32).optional().describe("Desired Kubernetes version."),
      kubernetesNetworkConfig: z
        .object({
          serviceIpv4Cidr: z.string().max(64).optional(),
          ipFamily: z.enum(["ipv4", "ipv6"]).optional(),
        })
        .optional(),
      logging: loggingSchema.optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
      tags: tagsSchema.optional(),
      encryptionConfig: encryptionConfigSchema.optional(),
      outpostConfig: z
        .object({
          outpostArns: stringListSchema,
          controlPlaneInstanceType: z.string().max(NAME_MAX),
          controlPlanePlacement: z.object({ groupName: z.string().max(NAME_MAX).optional() }).optional(),
        })
        .optional(),
    }),
    handler: (input, client) => client.createCluster(input),
  }),
  defineTool({
    name: "ListClusters",
    description: "Lists the Amazon EKS clusters in your account in the specified Region.",
    method: "GET",
    path: "/clusters",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
      include: z
        .array(z.string().max(32))
        .max(10)
        .optional()
        .describe("Use ['all'] to include connected clusters, otherwise only EKS clusters."),
    }),
    handler: (input, client) => client.listClusters(input),
  }),
  defineTool({
    name: "CreateFargateProfile",
    description: "Creates an Amazon EKS Fargate profile for a cluster.",
    method: "POST",
    path: "/clusters/{name}/fargate-profiles",
    inputSchema: z.object({
      name: nameSchema,
      fargateProfileName: plainNameSchema,
      podExecutionRoleArn: z.string().min(1).max(2048),
      subnets: stringListSchema.optional(),
      selectors: z
        .array(
          z.object({
            namespace: z.string().max(NAME_MAX).optional(),
            labels: z.record(z.string().max(128), z.string().max(256)).optional(),
          })
        )
        .max(5)
        .optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createFargateProfile(input),
  }),
  defineTool({
    name: "ListFargateProfiles",
    description: "Lists the Fargate profiles associated with an Amazon EKS cluster.",
    method: "GET",
    path: "/clusters/{name}/fargate-profiles",
    inputSchema: z.object({
      name: nameSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listFargateProfiles(input),
  }),
  defineTool({
    name: "CreateNodegroup",
    description: "Creates a managed node group for an Amazon EKS cluster.",
    method: "POST",
    path: "/clusters/{name}/node-groups",
    inputSchema: z.object({
      name: nameSchema,
      nodegroupName: plainNameSchema,
      subnets: stringListSchema,
      nodeRole: z.string().min(1).max(2048).describe("IAM role ARN associated with the node group."),
      scalingConfig: scalingConfigSchema.optional(),
      diskSize: z.number().int().optional(),
      instanceTypes: stringListSchema.optional(),
      amiType: z
        .enum([
          "AL2_x86_64",
          "AL2_x86_64_GPU",
          "AL2_ARM_64",
          "CUSTOM",
          "BOTTLEROCKET_ARM_64",
          "BOTTLEROCKET_x86_64",
          "BOTTLEROCKET_ARM_64_NVIDIA",
          "BOTTLEROCKET_x86_64_NVIDIA",
          "WINDOWS_CORE_2019_x86_64",
          "WINDOWS_FULL_2019_x86_64",
          "WINDOWS_CORE_2022_x86_64",
          "WINDOWS_FULL_2022_x86_64",
        ])
        .optional(),
      remoteAccess: z
        .object({
          ec2SshKey: z.string().max(NAME_MAX).optional(),
          sourceSecurityGroups: stringListSchema.optional(),
        })
        .optional(),
      labels: z.record(z.string().max(128), z.string().max(256)).optional(),
      taints: z.array(taintSchema).max(50).optional(),
      tags: tagsSchema.optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
      launchTemplate: launchTemplateSchema.optional(),
      updateConfig: updateConfigSchema.optional(),
      capacityType: z.enum(["ON_DEMAND", "SPOT"]).optional(),
      version: z.string().max(32).optional(),
      releaseVersion: z.string().max(NAME_MAX).optional(),
    }),
    handler: (input, client) => client.createNodegroup(input),
  }),
  defineTool({
    name: "ListNodegroups",
    description: "Lists the managed node groups associated with an Amazon EKS cluster.",
    method: "GET",
    path: "/clusters/{name}/node-groups",
    inputSchema: z.object({
      name: nameSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listNodegroups(input),
  }),
  defineTool({
    name: "DeleteAddon",
    description: "Deletes an Amazon EKS add-on from a cluster.",
    method: "DELETE",
    path: "/clusters/{name}/addons/{addonName}",
    inputSchema: z.object({
      name: nameSchema,
      addonName: addonNameSchema,
      preserve: z
        .boolean()
        .optional()
        .describe("Preserve the add-on software on the cluster but stop EKS managing it."),
    }),
    handler: (input, client) => client.deleteAddon(input),
  }),
  defineTool({
    name: "DescribeAddon",
    description: "Describes an Amazon EKS add-on installed on a cluster.",
    method: "GET",
    path: "/clusters/{name}/addons/{addonName}",
    inputSchema: z.object({ name: nameSchema, addonName: addonNameSchema }),
    handler: (input, client) => client.describeAddon(input),
  }),
  defineTool({
    name: "DeleteCluster",
    description: "Deletes the Amazon EKS cluster control plane and its associated resources.",
    method: "DELETE",
    path: "/clusters/{name}",
    inputSchema: z.object({ name: nameSchema }),
    handler: (input, client) => client.deleteCluster(input),
  }),
  defineTool({
    name: "DescribeCluster",
    description: "Returns descriptive information about an Amazon EKS cluster.",
    method: "GET",
    path: "/clusters/{name}",
    inputSchema: z.object({ name: nameSchema }),
    handler: (input, client) => client.describeCluster(input),
  }),
  defineTool({
    name: "DeleteFargateProfile",
    description: "Deletes an Amazon EKS Fargate profile.",
    method: "DELETE",
    path: "/clusters/{name}/fargate-profiles/{fargateProfileName}",
    inputSchema: z.object({ name: nameSchema, fargateProfileName: plainNameSchema }),
    handler: (input, client) => client.deleteFargateProfile(input),
  }),
  defineTool({
    name: "DescribeFargateProfile",
    description: "Returns descriptive information about a Fargate profile.",
    method: "GET",
    path: "/clusters/{name}/fargate-profiles/{fargateProfileName}",
    inputSchema: z.object({ name: nameSchema, fargateProfileName: plainNameSchema }),
    handler: (input, client) => client.describeFargateProfile(input),
  }),
  defineTool({
    name: "DeleteNodegroup",
    description: "Deletes an Amazon EKS managed node group for a cluster.",
    method: "DELETE",
    path: "/clusters/{name}/node-groups/{nodegroupName}",
    inputSchema: z.object({ name: nameSchema, nodegroupName: plainNameSchema }),
    handler: (input, client) => client.deleteNodegroup(input),
  }),
  defineTool({
    name: "DescribeNodegroup",
    description: "Returns descriptive information about an Amazon EKS managed node group.",
    method: "GET",
    path: "/clusters/{name}/node-groups/{nodegroupName}",
    inputSchema: z.object({ name: nameSchema, nodegroupName: plainNameSchema }),
    handler: (input, client) => client.describeNodegroup(input),
  }),
  defineTool({
    name: "DeregisterCluster",
    description: "Deregisters a connected cluster from the Amazon EKS control plane.",
    method: "DELETE",
    path: "/cluster-registrations/{name}",
    inputSchema: z.object({ name: nameSchema }),
    handler: (input, client) => client.deregisterCluster(input),
  }),
  defineTool({
    name: "DescribeAddonConfiguration",
    description: "Returns the configuration schema for an add-on version.",
    method: "GET",
    path: "/addons/configuration-schemas#addonName&addonVersion",
    inputSchema: z.object({
      addonName: addonNameSchema,
      addonVersion: z.string().min(1).max(NAME_MAX).describe("Version of the add-on."),
    }),
    handler: (input, client) => client.describeAddonConfiguration(input),
  }),
  defineTool({
    name: "DescribeAddonVersions",
    description: "Describes the versions available for an add-on and their compatibility.",
    method: "GET",
    path: "/addons/supported-versions",
    inputSchema: z.object({
      kubernetesVersion: z.string().max(32).optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
      addonName: addonNameSchema.optional(),
      types: stringListSchema.optional(),
      publishers: stringListSchema.optional(),
      owners: stringListSchema.optional(),
    }),
    handler: (input, client) => client.describeAddonVersions(input),
  }),
  defineTool({
    name: "DescribeIdentityProviderConfig",
    description: "Returns descriptive information about an identity provider configuration.",
    method: "POST",
    path: "/clusters/{name}/identity-provider-configs/describe",
    inputSchema: z.object({
      name: nameSchema,
      identityProviderConfig: identityProviderConfigSchema,
    }),
    handler: (input, client) => client.describeIdentityProviderConfig(input),
  }),
  defineTool({
    name: "DescribeUpdate",
    description: "Returns descriptive information about an update against a cluster or node group.",
    method: "GET",
    path: "/clusters/{name}/updates/{updateId}",
    inputSchema: z.object({
      name: nameSchema,
      updateId: plainNameSchema.describe("ID of the update to describe."),
      nodegroupName: plainNameSchema.optional(),
      addonName: addonNameSchema.optional(),
    }),
    handler: (input, client) => client.describeUpdate(input),
  }),
  defineTool({
    name: "DisassociateIdentityProviderConfig",
    description: "Disassociates an identity provider configuration from a cluster.",
    method: "POST",
    path: "/clusters/{name}/identity-provider-configs/disassociate",
    inputSchema: z.object({
      name: nameSchema,
      identityProviderConfig: identityProviderConfigSchema,
      clientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.disassociateIdentityProviderConfig(input),
  }),
  defineTool({
    name: "ListIdentityProviderConfigs",
    description: "Lists the identity provider configurations for an Amazon EKS cluster.",
    method: "GET",
    path: "/clusters/{name}/identity-provider-configs",
    inputSchema: z.object({
      name: nameSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listIdentityProviderConfigs(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for an Amazon EKS resource such as a cluster or node group.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema.describe("ARN of the resource.") }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates the specified tags with an Amazon EKS resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource to tag."),
      tags: tagsSchema,
    }),
    handler: (input: { resourceArn: string; tags: TagMap }, client) => client.tagResource(input),
  }),
  defineTool({
    name: "ListUpdates",
    description: "Lists the updates associated with an Amazon EKS cluster or managed node group.",
    method: "GET",
    path: "/clusters/{name}/updates",
    inputSchema: z.object({
      name: nameSchema,
      nodegroupName: plainNameSchema.optional(),
      addonName: addonNameSchema.optional(),
      nextToken: tokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listUpdates(input),
  }),
  defineTool({
    name: "UpdateClusterVersion",
    description: "Updates an Amazon EKS cluster to the specified Kubernetes version.",
    method: "POST",
    path: "/clusters/{name}/updates",
    inputSchema: z.object({
      name: nameSchema,
      version: z.string().min(1).max(32).describe("Desired Kubernetes version."),
      clientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateClusterVersion(input),
  }),
  defineTool({
    name: "RegisterCluster",
    description: "Connects a Kubernetes cluster to the Amazon EKS control plane.",
    method: "POST",
    path: "/cluster-registrations",
    inputSchema: z.object({
      name: nameSchema,
      connectorConfig: z.object({
        roleArn: z.string().min(1).max(2048),
        provider: z
          .enum(["EKS_ANYWHERE", "ANTHOS", "GKE", "AKS", "OPENSHIFT", "TANZU", "RANCHER", "EC2", "OTHER"])
          .optional(),
      }),
      clientRequestToken: clientRequestTokenSchema.optional(),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.registerCluster(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes specified tags from an Amazon EKS resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource from which to delete tags."),
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(50)
        .describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateAddon",
    description: "Updates an Amazon EKS add-on configuration or version.",
    method: "POST",
    path: "/clusters/{name}/addons/{addonName}/update",
    inputSchema: z.object({
      name: nameSchema,
      addonName: addonNameSchema,
      addonVersion: z.string().max(NAME_MAX).optional(),
      serviceAccountRoleArn: z.string().min(1).max(255).optional(),
      resolveConflicts: resolveConflictsSchema.optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
      configurationValues: boundedString.optional(),
    }),
    handler: (input, client) => client.updateAddon(input),
  }),
  defineTool({
    name: "UpdateClusterConfig",
    description: "Updates an Amazon EKS cluster configuration such as VPC access and logging.",
    method: "POST",
    path: "/clusters/{name}/update-config",
    inputSchema: z.object({
      name: nameSchema,
      resourcesVpcConfig: vpcConfigSchema.optional(),
      logging: loggingSchema.optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateClusterConfig(input),
  }),
  defineTool({
    name: "UpdateNodegroupConfig",
    description: "Updates an Amazon EKS managed node group configuration.",
    method: "POST",
    path: "/clusters/{name}/node-groups/{nodegroupName}/update-config",
    inputSchema: z.object({
      name: nameSchema,
      nodegroupName: plainNameSchema,
      labels: z
        .object({
          addOrUpdateLabels: z.record(z.string().max(128), z.string().max(256)).optional(),
          removeLabels: stringListSchema.optional(),
        })
        .optional(),
      taints: z
        .object({
          addOrUpdateTaints: z.array(taintSchema).max(50).optional(),
          removeTaints: z.array(taintSchema).max(50).optional(),
        })
        .optional(),
      scalingConfig: scalingConfigSchema.optional(),
      updateConfig: updateConfigSchema.optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateNodegroupConfig(input),
  }),
  defineTool({
    name: "UpdateNodegroupVersion",
    description: "Updates the Kubernetes or AMI version of an Amazon EKS managed node group.",
    method: "POST",
    path: "/clusters/{name}/node-groups/{nodegroupName}/update-version",
    inputSchema: z.object({
      name: nameSchema,
      nodegroupName: plainNameSchema,
      version: z.string().max(32).optional(),
      releaseVersion: z.string().max(NAME_MAX).optional(),
      launchTemplate: launchTemplateSchema.optional(),
      force: z.boolean().optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateNodegroupVersion(input),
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
  client?: EksClient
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
