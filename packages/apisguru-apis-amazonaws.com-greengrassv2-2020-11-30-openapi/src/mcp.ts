/**
 * Semantic MCP server for the AWS IoT Greengrass V2 API (2020-11-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * All input is structurally validated (depth, size, prototype keys) before
 * Zod runs, so hostile payloads are refused instead of parsed.
 */
import { z } from "zod";
import {
  GreengrassV2Client,
  type JsonObject,
} from "./client";
import { guardedParse } from "./mcp-guard";
import { MAX_FIELD_LENGTH } from "./mcp-schema";

const thingNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the core device, which is also the name of the IoT thing.");

const componentArnSchema = z
  .string()
  .min(1)
  .max(MAX_FIELD_LENGTH)
  .describe("ARN of the Greengrass component or component version.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(MAX_FIELD_LENGTH)
  .describe("ARN of the Greengrass resource (component, deployment or core device).");

const deploymentIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The ID of the deployment.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("The maximum number of results to be returned per paginated request.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(MAX_FIELD_LENGTH)
  .describe("The token to be used for the next set of paginated results.");

const tagMapSchema = z
  .record(z.string().max(128), z.string().max(256))
  .refine((value) => Object.keys(value).every((key) => key !== "__proto__" && key !== "constructor"))
  .describe("Key-value metadata attached to the resource.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(200)
  .describe("Keys of the tags to remove from the resource.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Idempotency token for the request.");

const componentPlatformSchema = z
  .object({
    name: z.string().min(1).max(256).describe("Friendly name of the platform."),
    attributes: z
      .record(z.string().max(128), z.string().min(1).max(256))
      .describe("Platform attributes such as os and architecture."),
  })
  .describe("A platform that a component supports.");

const connectivityInfoSchema = z
  .object({
    id: z.string().max(256).describe("ID of the connectivity information."),
    hostAddress: z.string().max(512).describe("IP or DNS address of the MQTT broker."),
    portNumber: z.number().int().min(0).max(65535).describe("Port of the MQTT broker."),
    metadata: z.string().max(1024).describe("Additional metadata for client devices."),
  })
  .describe("Endpoint and port where client devices connect to the core device.");

const componentDependencyMapSchema = z
  .record(
    z.string().max(128),
    z.object({
      versionRequirement: z.string().min(1).max(128).describe("Semantic version requirement."),
      dependencyType: z.enum(["HARD", "SOFT"]).describe("Dependency type."),
    })
  )
  .describe("Map of component name to dependency requirement.");

const lambdaFunctionSchema = z
  .object({
    lambdaArn: z
      .string()
      .min(1)
      .max(MAX_FIELD_LENGTH)
      .describe("ARN of the Lambda function including its version."),
    componentName: z.string().min(1).max(128).describe("Component name."),
    componentVersion: z.string().min(1).max(64).describe("Component version."),
    componentPlatforms: z
      .array(componentPlatformSchema)
      .max(100)
      .describe("Supported platforms."),
    componentDependencies: componentDependencyMapSchema,
  })
  .describe("Lambda function source used to create a component version.");

const componentDeploymentSpecificationSchema = z
  .object({
    componentVersion: z.string().min(1).max(64).describe("Version of the component."),
    configurationUpdate: z
      .object({
        merge: z.string().min(1).max(MAX_FIELD_LENGTH).describe("Serialized JSON configuration to merge."),
        reset: z
          .array(z.string().max(256))
          .max(1000)
          .describe("JSON pointers of configuration nodes to reset."),
      })
      .describe("Configuration update for the component."),
  })
  .describe("Deployment specification of one component.");

const iotJobConfigurationSchema = z
  .object({
    jobExecutionsRolloutConfig: z
      .object({
        exponentialRate: z
          .object({
            baseRatePerMinute: z.number().int().min(1).max(1000),
            incrementFactor: z.number().min(1).max(5),
            rateIncreaseCriteria: z
              .object({
                numberOfNotifiedThings: z.number().int().min(1),
                numberOfSucceededThings: z.number().int().min(1),
              })
              .describe("Criteria to increase the rollout rate."),
          })
          .describe("Exponential rollout rate."),
        maximumPerMinute: z.number().int().min(1).max(1000),
      })
      .describe("Rollout configuration for the job."),
    abortConfig: z
      .object({
        criteriaList: z
          .array(
            z.object({
              failureType: z.enum(["FAILED", "REJECTED", "TIMED_OUT", "ALL"]),
              action: z.enum(["CANCEL"]),
              thresholdPercentage: z.number().max(100),
              minNumberOfExecutedThings: z.number().int().min(1),
            })
          )
          .min(1)
          .max(100),
      })
      .describe("Stop configuration for the job."),
    timeoutConfig: z
      .object({ inProgressTimeoutInMinutes: z.number().int().min(1) })
      .describe("Timeout configuration for the job."),
  })
  .describe("IoT job configuration of the deployment.");

const deploymentPoliciesSchema = z
  .object({
    failureHandlingPolicy: z.enum(["ROLLBACK", "DO_NOTHING"]),
    componentUpdatePolicy: z
      .object({
        timeoutInSeconds: z.number().int().min(0),
        action: z.enum(["NOTIFY_COMPONENTS", "SKIP_NOTIFY_COMPONENTS"]),
      })
      .describe("When it is safe to update components."),
    configurationValidationPolicy: z
      .object({ timeoutInSeconds: z.number().int().min(0) })
      .describe("How long components may validate configuration updates."),
  })
  .describe("Policies that define how a deployment updates components.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: GreengrassV2Client) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: GreengrassV2Client) => Promise<unknown>;
}

let sharedClient: GreengrassV2Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): GreengrassV2Client {
  if (sharedClient === null) {
    sharedClient = new GreengrassV2Client();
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
    handler: (input: unknown, client?: GreengrassV2Client): Promise<unknown> => {
      const parsed = guardedParse(input, (value) => spec.inputSchema.parse(value) as z.infer<S>);
      return spec.run(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateServiceRoleToAccount",
    description: "Associates a Greengrass service role with IoT Greengrass for the account.",
    method: "PUT",
    path: "/greengrass/servicerole",
    inputSchema: z.object({
      RoleArn: z.string().min(1).max(MAX_FIELD_LENGTH).describe("ARN of the service role to associate."),
    }),
    run: (input, client) => client.associateServiceRoleToAccount(input),
  }),
  defineTool({
    name: "DisassociateServiceRoleFromAccount",
    description: "Disassociates the Greengrass service role from the account.",
    method: "DELETE",
    path: "/greengrass/servicerole",
    inputSchema: z.object({}),
    run: (_input, client) => client.disassociateServiceRoleFromAccount(),
  }),
  defineTool({
    name: "GetServiceRoleForAccount",
    description: "Gets the service role associated with IoT Greengrass for the account.",
    method: "GET",
    path: "/greengrass/servicerole",
    inputSchema: z.object({}),
    run: (_input, client) => client.getServiceRoleForAccount(),
  }),
  defineTool({
    name: "BatchAssociateClientDeviceWithCoreDevice",
    description: "Associates a list of client devices with a core device for cloud discovery.",
    method: "POST",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/associateClientDevices",
    inputSchema: z.object({
      coreDeviceThingName: thingNameSchema,
      entries: z
        .array(z.object({ thingName: thingNameSchema }))
        .min(1)
        .max(100)
        .describe("The list of client devices to associate."),
    }),
    run: (input, client) => client.batchAssociateClientDeviceWithCoreDevice(input),
  }),
  defineTool({
    name: "BatchDisassociateClientDeviceFromCoreDevice",
    description: "Disassociates a list of client devices from a core device.",
    method: "POST",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/disassociateClientDevices",
    inputSchema: z.object({
      coreDeviceThingName: thingNameSchema,
      entries: z
        .array(z.object({ thingName: thingNameSchema }))
        .min(1)
        .max(100)
        .describe("The list of client devices to disassociate."),
    }),
    run: (input, client) => client.batchDisassociateClientDeviceFromCoreDevice(input),
  }),
  defineTool({
    name: "CancelDeployment",
    description: "Cancels a deployment for devices that have not yet received it.",
    method: "POST",
    path: "/greengrass/v2/deployments/{deploymentId}/cancel",
    inputSchema: z.object({ deploymentId: deploymentIdSchema }),
    run: (input, client) => client.cancelDeployment(input),
  }),
  defineTool({
    name: "CreateComponentVersion",
    description: "Creates a component version from a recipe or a Lambda function.",
    method: "POST",
    path: "/greengrass/v2/createComponentVersion",
    inputSchema: z.object({
      inlineRecipe: z.string().min(1).max(MAX_FIELD_LENGTH).describe("Recipe that defines the component."),
      lambdaFunction: lambdaFunctionSchema,
      tags: tagMapSchema,
      clientToken: clientTokenSchema,
    }),
    run: (input, client) => client.createComponentVersion(input),
  }),
  defineTool({
    name: "CreateDeployment",
    description: "Creates a continuous deployment for a target core device or thing group.",
    method: "POST",
    path: "/greengrass/v2/deployments",
    inputSchema: z.object({
      targetArn: z.string().min(1).max(MAX_FIELD_LENGTH).describe("ARN of the target IoT thing or thing group."),
      deploymentName: z.string().min(1).max(256).describe("The name of the deployment."),
      components: z.record(z.string(), componentDeploymentSpecificationSchema),
      iotJobConfiguration: iotJobConfigurationSchema,
      deploymentPolicies: deploymentPoliciesSchema,
      parentTargetArn: z.string().min(1).max(MAX_FIELD_LENGTH).describe("Parent deployment target ARN."),
      tags: tagMapSchema,
      clientToken: clientTokenSchema,
    }),
    run: (input, client) => client.createDeployment(input),
  }),
  defineTool({
    name: "ListDeployments",
    description: "Retrieves a paginated list of deployments.",
    method: "GET",
    path: "/greengrass/v2/deployments",
    inputSchema: z.object({
      targetArn: z.string().min(1).max(MAX_FIELD_LENGTH).describe("ARN of the target IoT thing or thing group."),
      historyFilter: z.enum(["ALL", "LATEST_ONLY"]).describe("Deployment history filter."),
      parentTargetArn: z.string().min(1).max(MAX_FIELD_LENGTH).describe("Parent deployment target ARN."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.listDeployments(input),
  }),
  defineTool({
    name: "DeleteComponent",
    description: "Deletes a version of a component and its artifacts from IoT Greengrass.",
    method: "DELETE",
    path: "/greengrass/v2/components/{arn}",
    inputSchema: z.object({ arn: componentArnSchema }),
    run: (input, client) => client.deleteComponent(input),
  }),
  defineTool({
    name: "GetComponent",
    description: "Gets the recipe for a version of a component.",
    method: "GET",
    path: "/greengrass/v2/components/{arn}",
    inputSchema: z.object({
      arn: componentArnSchema,
      recipeOutputFormat: z.enum(["JSON", "YAML"]).describe("The format of the recipe."),
    }),
    run: (input, client) => client.getComponent(input),
  }),
  defineTool({
    name: "DeleteCoreDevice",
    description: "Deletes a Greengrass core device from the list of core devices.",
    method: "DELETE",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}",
    inputSchema: z.object({ coreDeviceThingName: thingNameSchema }),
    run: (input, client) => client.deleteCoreDevice(input),
  }),
  defineTool({
    name: "GetCoreDevice",
    description: "Retrieves metadata for a Greengrass core device.",
    method: "GET",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}",
    inputSchema: z.object({ coreDeviceThingName: thingNameSchema }),
    run: (input, client) => client.getCoreDevice(input),
  }),
  defineTool({
    name: "DeleteDeployment",
    description: "Deletes a deployment that is no longer active.",
    method: "DELETE",
    path: "/greengrass/v2/deployments/{deploymentId}",
    inputSchema: z.object({ deploymentId: deploymentIdSchema }),
    run: (input, client) => client.deleteDeployment(input),
  }),
  defineTool({
    name: "GetDeployment",
    description: "Gets a deployment that defines the components that run on core devices.",
    method: "GET",
    path: "/greengrass/v2/deployments/{deploymentId}",
    inputSchema: z.object({ deploymentId: deploymentIdSchema }),
    run: (input, client) => client.getDeployment(input),
  }),
  defineTool({
    name: "DescribeComponent",
    description: "Retrieves metadata for a version of a component.",
    method: "GET",
    path: "/greengrass/v2/components/{arn}/metadata",
    inputSchema: z.object({ arn: componentArnSchema }),
    run: (input, client) => client.describeComponent(input),
  }),
  defineTool({
    name: "GetComponentVersionArtifact",
    description: "Gets a pre-signed URL to download a component artifact.",
    method: "GET",
    path: "/greengrass/v2/components/{arn}/artifacts/{artifactName}",
    inputSchema: z.object({
      arn: componentArnSchema,
      artifactName: z.string().min(1).max(256).describe("The name of the artifact."),
    }),
    run: (input, client) => client.getComponentVersionArtifact(input),
  }),
  defineTool({
    name: "GetConnectivityInfo",
    description: "Retrieves connectivity information for a Greengrass core device.",
    method: "GET",
    path: "/greengrass/things/{thingName}/connectivityInfo",
    inputSchema: z.object({ thingName: thingNameSchema }),
    run: (input, client) => client.getConnectivityInfo(input),
  }),
  defineTool({
    name: "UpdateConnectivityInfo",
    description: "Updates connectivity information for a Greengrass core device.",
    method: "PUT",
    path: "/greengrass/things/{thingName}/connectivityInfo",
    inputSchema: z.object({
      thingName: thingNameSchema,
      ConnectivityInfo: z
        .array(connectivityInfoSchema)
        .max(100)
        .describe("The connectivity information for the core device."),
    }),
    run: (input, client) => client.updateConnectivityInfo(input),
  }),
  defineTool({
    name: "ListClientDevicesAssociatedWithCoreDevice",
    description: "Retrieves a paginated list of client devices associated with a core device.",
    method: "GET",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/associatedClientDevices",
    inputSchema: z.object({
      coreDeviceThingName: thingNameSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.listClientDevicesAssociatedWithCoreDevice(input),
  }),
  defineTool({
    name: "ListComponentVersions",
    description: "Retrieves a paginated list of all versions for a component.",
    method: "GET",
    path: "/greengrass/v2/components/{arn}/versions",
    inputSchema: z.object({
      arn: componentArnSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.listComponentVersions(input),
  }),
  defineTool({
    name: "ListComponents",
    description: "Retrieves a paginated list of component summaries.",
    method: "GET",
    path: "/greengrass/v2/components",
    inputSchema: z.object({
      scope: z.enum(["PRIVATE", "PUBLIC"]).describe("The scope of the components to list."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.listComponents(input),
  }),
  defineTool({
    name: "ListCoreDevices",
    description: "Retrieves a paginated list of Greengrass core devices.",
    method: "GET",
    path: "/greengrass/v2/coreDevices",
    inputSchema: z.object({
      thingGroupArn: z.string().min(1).max(MAX_FIELD_LENGTH).describe("ARN of the IoT thing group by which to filter."),
      status: z.enum(["HEALTHY", "UNHEALTHY"]).describe("The core device status by which to filter."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.listCoreDevices(input),
  }),
  defineTool({
    name: "ListEffectiveDeployments",
    description: "Retrieves a paginated list of deployment jobs sent to a core device.",
    method: "GET",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/effectiveDeployments",
    inputSchema: z.object({
      coreDeviceThingName: thingNameSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.listEffectiveDeployments(input),
  }),
  defineTool({
    name: "ListInstalledComponents",
    description: "Retrieves a paginated list of the components that a core device runs.",
    method: "GET",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/installedComponents",
    inputSchema: z.object({
      coreDeviceThingName: thingNameSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      topologyFilter: z.enum(["ALL", "ROOT"]).describe("The filter for the list of components."),
    }),
    run: (input, client) => client.listInstalledComponents(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Retrieves the list of tags for an IoT Greengrass resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    run: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to an IoT Greengrass resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    run: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "ResolveComponentCandidates",
    description: "Retrieves the components that meet a deployment's requirements.",
    method: "POST",
    path: "/greengrass/v2/resolveComponentCandidates",
    inputSchema: z.object({
      platform: componentPlatformSchema,
      componentCandidates: z
        .array(
          z.object({
            componentName: z.string().min(1).max(128).describe("The name of the component."),
            componentVersion: z.string().min(1).max(64).describe("The version of the component."),
            versionRequirements: z
              .record(z.string().max(128), z.string().min(1).max(256))
              .describe("Version requirements for the component's dependencies."),
          })
        )
        .max(100)
        .describe("The list of components to resolve."),
    }),
    run: (input, client) => client.resolveComponentCandidates(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from an IoT Greengrass resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeysSchema }),
    run: (input, client) => client.untagResource(input),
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
  client?: GreengrassV2Client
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
