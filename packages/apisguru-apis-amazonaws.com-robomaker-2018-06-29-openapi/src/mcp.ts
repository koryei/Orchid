/**
 * Semantic MCP server for the AWS RoboMaker API (2018-06-29).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RoboMakerClient,
  type Arn,
  type Filter,
  type JsonObject,
  type RequestOf,
  type TagKey,
  type TagMap,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(1224)
  .regex(/^arn:.*$/)
  .describe("Amazon Resource Name of the RoboMaker resource, e.g. arn:aws:robomaker:us-east-1:123456789012:simulation-job/sim-123.");

const clientRequestTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_\-=]*$/)
  .describe("Unique idempotency token; reuse it to retry the same request safely.");

const tagMapSchema = z
  .record(z.string().min(0).max(256))
  .describe("Tag key to tag value map applied to the resource.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("Keys of the tags to remove from the resource.");

const filterSchema = z
  .object({
    name: z.string().min(1).max(255).optional().describe("Name of the field to filter on."),
    values: z.array(z.string()).optional().describe("Values accepted for the filter."),
  })
  .describe("One filter narrowing a list request.");

const filtersSchema = z.array(filterSchema).min(1).max(1).optional().describe("Optional filters to limit results.");

const nextTokenBodySchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("Pagination token returned by a previous truncated response.");

const maxResultsBodySchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results returned in one page.");

const maxResultsQuerySchema = z
  .string()
  .optional()
  .describe("Pagination limit passed as a query parameter.");

const nextTokenQuerySchema = z
  .string()
  .optional()
  .describe("Pagination token passed as a query parameter.");

const versionQualifierSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^ALL$/)
  .optional()
  .describe("Version qualifier; ALL lists every version.");

const applicationVersionSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^(\$LATEST)|[0-9]*$/)
  .optional()
  .describe("Application version; defaults to the latest version.");

const pageShape = {
  maxResultsQuery: maxResultsQuerySchema,
  nextTokenQuery: nextTokenQuerySchema,
};

const listBodyShape = {
  nextToken: nextTokenBodySchema,
  maxResults: maxResultsBodySchema,
  filters: filtersSchema,
};

const sourceConfigSchema = z
  .object({
    s3Bucket: z.string().min(3).max(63).optional().describe("S3 bucket holding the source bundle."),
    s3Key: z.string().min(1).max(1024).optional().describe("S3 object key of the source bundle."),
    architecture: z.enum(["X86_64", "ARM64", "ARMHF"]).optional().describe("Target processor architecture."),
  })
  .describe("Source bundle configuration.");

const environmentSchema = z
  .object({ uri: z.string().min(1).max(1024).optional().describe("Docker image URI.") })
  .optional()
  .describe("Container image used by the application.");

const robotSoftwareSuiteSchema = z
  .object({
    name: z.enum(["ROS", "ROS2", "General"]).optional().describe("Name of the robot software suite."),
    version: z.enum(["Kinetic", "Melodic", "Dashing", "Foxy"]).optional().describe("Version of the robot software suite."),
  })
  .describe("Robot software suite (ROS distribution).");

const simulationSoftwareSuiteSchema = z
  .object({
    name: z.enum(["Gazebo", "RosbagPlay", "SimulationRuntime"]).optional().describe("Name of the simulation software suite."),
    version: z.string().min(0).max(1024).optional().describe("Version of the simulation software suite."),
  })
  .describe("Simulation software suite.");

const renderingEngineSchema = z
  .object({
    name: z.enum(["OGRE"]).optional().describe("Name of the rendering engine."),
    version: z.string().min(1).max(4).optional().describe("Version of the rendering engine."),
  })
  .optional()
  .describe("Rendering engine of the simulation application.");

const outputLocationSchema = z
  .object({
    s3Bucket: z.string().min(3).max(63).optional().describe("S3 bucket receiving the output."),
    s3Prefix: z.string().min(1).max(1024).optional().describe("S3 key prefix of the output."),
  })
  .describe("S3 location of the job output.");

const worldCountSchema = z
  .object({
    floorplanCount: z.number().int().optional().describe("Number of unique floorplans."),
    interiorCountPerFloorplan: z.number().int().optional().describe("Number of unique interiors per floorplan."),
  })
  .describe("How many worlds to generate and how they are composed.");

const templateLocationSchema = z
  .object({
    s3Bucket: z.string().min(3).max(63).describe("S3 bucket holding the template."),
    s3Key: z.string().min(1).max(1024).describe("S3 key of the template."),
  })
  .optional()
  .describe("Location of the world template when it is not inlined.");

const vpcConfigSchema = z
  .object({
    subnets: z.array(z.string().min(1).max(255)).min(1).max(16).describe("Subnet IDs in the VPC."),
    securityGroups: z.array(z.string().min(1).max(255)).min(1).max(5).optional().describe("Security group IDs."),
    assignPublicIp: z.boolean().optional().describe("Whether to assign a public IP address."),
  })
  .optional()
  .describe("VPC configuration of the simulation job.");

const computeSchema = z
  .object({
    simulationUnitLimit: z.number().int().min(1).max(15).optional().describe("Simulation unit limit."),
    computeType: z.enum(["CPU", "GPU_AND_CPU"]).optional().describe("Compute type of the job."),
    gpuUnitLimit: z.number().int().min(0).max(1).optional().describe("GPU unit limit."),
  })
  .optional()
  .describe("Compute resources of the simulation job.");

const launchConfigSchema = z
  .object({
    packageName: z.string().min(1).max(1024).optional().describe("ROS package name."),
    launchFile: z.string().min(1).max(1024).optional().describe("Launch file name."),
    environmentVariables: z.record(z.string()).optional().describe("Environment variables of the application."),
  })
  .optional()
  .describe("Launch configuration of an application.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RoboMakerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RoboMakerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: RoboMakerClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: RoboMakerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RoboMakerClient {
  if (sharedClient === null) {
    sharedClient = new RoboMakerClient();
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
    handler: (input: unknown, client?: RoboMakerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchDeleteWorlds",
    description: "Deletes one or more worlds in a batch operation.",
    method: "POST",
    path: "/batchDeleteWorlds",
    inputSchema: z.object({ worlds: z.array(arnSchema).min(1).max(100).describe("ARNs of the worlds to delete.") }),
    handler: (input, client) => client.batchDeleteWorlds(input as RequestOf<"BatchDeleteWorlds">),
  }),
  defineTool({
    name: "BatchDescribeSimulationJob",
    description: "Describes one or more simulation jobs.",
    method: "POST",
    path: "/batchDescribeSimulationJob",
    inputSchema: z.object({ jobs: z.array(arnSchema).min(1).max(100).describe("ARNs of the simulation jobs to describe.") }),
    handler: (input, client) => client.batchDescribeSimulationJob(input as RequestOf<"BatchDescribeSimulationJob">),
  }),
  defineTool({
    name: "CancelDeploymentJob",
    description: "Cancels the specified deployment job.",
    method: "POST",
    path: "/cancelDeploymentJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the deployment job to cancel.") }),
    handler: (input, client) => client.cancelDeploymentJob(input as RequestOf<"CancelDeploymentJob">),
  }),
  defineTool({
    name: "CancelSimulationJob",
    description: "Cancels the specified simulation job.",
    method: "POST",
    path: "/cancelSimulationJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the simulation job to cancel.") }),
    handler: (input, client) => client.cancelSimulationJob(input as RequestOf<"CancelSimulationJob">),
  }),
  defineTool({
    name: "CancelSimulationJobBatch",
    description: "Cancels a simulation job batch and all of its active jobs.",
    method: "POST",
    path: "/cancelSimulationJobBatch",
    inputSchema: z.object({ batch: arnSchema.describe("ARN of the simulation job batch to cancel.") }),
    handler: (input, client) => client.cancelSimulationJobBatch(input as RequestOf<"CancelSimulationJobBatch">),
  }),
  defineTool({
    name: "CancelWorldExportJob",
    description: "Cancels the specified world export job.",
    method: "POST",
    path: "/cancelWorldExportJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the world export job to cancel.") }),
    handler: (input, client) => client.cancelWorldExportJob(input as RequestOf<"CancelWorldExportJob">),
  }),
  defineTool({
    name: "CancelWorldGenerationJob",
    description: "Cancels the specified world generator job.",
    method: "POST",
    path: "/cancelWorldGenerationJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the world generation job to cancel.") }),
    handler: (input, client) => client.cancelWorldGenerationJob(input as RequestOf<"CancelWorldGenerationJob">),
  }),
  defineTool({
    name: "CreateDeploymentJob",
    description: "Deploys a version of a robot application to robots in a fleet.",
    method: "POST",
    path: "/createDeploymentJob",
    inputSchema: z.object({
      clientRequestToken: clientRequestTokenSchema,
      fleet: arnSchema.describe("ARN of the fleet to deploy."),
      deploymentApplicationConfigs: z
        .array(
          z
            .object({
              application: arnSchema.describe("ARN of the robot application."),
              applicationVersion: z.string().min(1).max(255).describe("Version of the application."),
              launchConfig: z
                .object({
                  packageName: z.string().min(1).max(1024).describe("ROS package name."),
                  launchFile: z.string().min(1).max(1024).describe("Launch file name."),
                  preLaunchFile: z.string().optional().describe("Script run before launch."),
                  postLaunchFile: z.string().optional().describe("Script run after launch."),
                  environmentVariables: z.record(z.string()).optional().describe("Environment variables."),
                })
                .describe("Launch configuration of the application."),
            })
            .describe("One deployment application configuration.")
        )
        .min(1)
        .max(1)
        .describe("Applications deployed by this job."),
      deploymentConfig: z
        .object({
          concurrentDeploymentPercentage: z.number().int().min(1).max(100).optional().describe("Robots deployed at the same time, in percent."),
          failureThresholdPercentage: z.number().int().min(1).max(100).optional().describe("Failure percentage that stops the deployment."),
          robotDeploymentTimeoutInSeconds: z.number().int().optional().describe("Timeout for one robot deployment, in seconds."),
          downloadConditionFile: z
            .object({ bucket: z.string(), key: z.string(), etag: z.string().optional() })
            .optional()
            .describe("Download condition file."),
        })
        .optional()
        .describe("Deployment configuration."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createDeploymentJob(input as RequestOf<"CreateDeploymentJob">),
  }),
  defineTool({
    name: "CreateFleet",
    description: "Creates a fleet, a logical group of robots running the same robot application.",
    method: "POST",
    path: "/createFleet",
    inputSchema: z.object({
      name: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9_-]*$/)
        .describe("Name of the fleet."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createFleet(input as RequestOf<"CreateFleet">),
  }),
  defineTool({
    name: "CreateRobot",
    description: "Creates a robot.",
    method: "POST",
    path: "/createRobot",
    inputSchema: z.object({
      name: z.string().min(1).max(255).describe("Name of the robot."),
      architecture: z.enum(["X86_64", "ARM64", "ARMHF"]).describe("Target architecture of the robot."),
      greengrassGroupId: z.string().min(1).max(1224).describe("Greengrass group id."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createRobot(input as RequestOf<"CreateRobot">),
  }),
  defineTool({
    name: "CreateRobotApplication",
    description: "Creates a robot application.",
    method: "POST",
    path: "/createRobotApplication",
    inputSchema: z.object({
      name: z.string().min(1).max(255).describe("Name of the robot application."),
      sources: z.array(sourceConfigSchema).optional().describe("Source bundles of the application."),
      robotSoftwareSuite: robotSoftwareSuiteSchema,
      tags: tagMapSchema.optional(),
      environment: environmentSchema,
    }),
    handler: (input, client) => client.createRobotApplication(input as RequestOf<"CreateRobotApplication">),
  }),
  defineTool({
    name: "CreateRobotApplicationVersion",
    description: "Creates a version of a robot application.",
    method: "POST",
    path: "/createRobotApplicationVersion",
    inputSchema: z.object({
      application: arnSchema.describe("ARN of the robot application."),
      currentRevisionId: z.string().min(1).max(40).optional().describe("Current revision id of the application."),
      s3Etags: z.array(z.string()).optional().describe("S3 etags of the application bundle."),
      imageDigest: z.string().min(0).max(72).optional().describe("SHA256 digest of the Docker image."),
    }),
    handler: (input, client) => client.createRobotApplicationVersion(input as RequestOf<"CreateRobotApplicationVersion">),
  }),
  defineTool({
    name: "CreateSimulationApplication",
    description: "Creates a simulation application.",
    method: "POST",
    path: "/createSimulationApplication",
    inputSchema: z.object({
      name: z.string().min(1).max(255).describe("Name of the simulation application."),
      sources: z.array(sourceConfigSchema).optional().describe("Source bundles of the application."),
      simulationSoftwareSuite: simulationSoftwareSuiteSchema,
      robotSoftwareSuite: robotSoftwareSuiteSchema,
      renderingEngine: renderingEngineSchema,
      tags: tagMapSchema.optional(),
      environment: environmentSchema,
    }),
    handler: (input, client) => client.createSimulationApplication(input as RequestOf<"CreateSimulationApplication">),
  }),
  defineTool({
    name: "CreateSimulationApplicationVersion",
    description: "Creates a version of a simulation application.",
    method: "POST",
    path: "/createSimulationApplicationVersion",
    inputSchema: z.object({
      application: arnSchema.describe("ARN of the simulation application."),
      currentRevisionId: z.string().min(1).max(40).optional().describe("Current revision id of the application."),
      s3Etags: z.array(z.string()).optional().describe("S3 etags of the application bundle."),
      imageDigest: z.string().min(0).max(72).optional().describe("SHA256 digest of the Docker image."),
    }),
    handler: (input, client) => client.createSimulationApplicationVersion(input as RequestOf<"CreateSimulationApplicationVersion">),
  }),
  defineTool({
    name: "CreateSimulationJob",
    description: "Creates a simulation job.",
    method: "POST",
    path: "/createSimulationJob",
    inputSchema: z.object({
      maxJobDurationInSeconds: z.number().int().min(1).describe("Maximum duration of the job, in seconds."),
      iamRole: z.string().min(1).max(255).describe("IAM role assumed by the simulation instance."),
      clientRequestToken: clientRequestTokenSchema.optional(),
      outputLocation: outputLocationSchema.optional(),
      loggingConfig: z
        .object({ recordAllRosTopics: z.boolean().optional().describe("Whether to record all ROS topics.") })
        .optional()
        .describe("Logging configuration."),
      failureBehavior: z.enum(["Fail", "Continue"]).optional().describe("Behavior when the job fails."),
      robotApplications: z
        .array(
          z.object({
            application: arnSchema.describe("ARN of the robot application."),
            applicationVersion: z.string().optional().describe("Version of the application."),
            launchConfig: launchConfigSchema,
            uploadConfigurations: z.array(z.unknown()).optional().describe("Upload configurations."),
            useDefaultUploadConfigurations: z.boolean().optional().describe("Whether to use default upload configurations."),
            tools: z.array(z.unknown()).optional().describe("Tools configured for the application."),
            useDefaultTools: z.boolean().optional().describe("Whether to use the default tools."),
          })
        )
        .min(1)
        .max(1)
        .optional()
        .describe("Robot applications used by the job."),
      simulationApplications: z
        .array(
          z.object({
            application: arnSchema.describe("ARN of the simulation application."),
            applicationVersion: z.string().optional().describe("Version of the application."),
            launchConfig: launchConfigSchema,
            uploadConfigurations: z.array(z.unknown()).optional().describe("Upload configurations."),
            worldConfigs: z.array(z.unknown()).optional().describe("World configurations."),
            useDefaultUploadConfigurations: z.boolean().optional().describe("Whether to use default upload configurations."),
            tools: z.array(z.unknown()).optional().describe("Tools configured for the application."),
            useDefaultTools: z.boolean().optional().describe("Whether to use the default tools."),
          })
        )
        .min(1)
        .max(1)
        .optional()
        .describe("Simulation applications used by the job."),
      dataSources: z
        .array(
          z.object({
            name: z.string().optional().describe("Name of the data source."),
            s3Bucket: z.string().optional().describe("S3 bucket holding the data files."),
            s3Keys: z
              .array(z.object({ s3Key: z.string().optional(), etag: z.string().optional() }))
              .optional()
              .describe("S3 keys of the data source files."),
            type: z.enum(["Prefix", "Archive", "File"]).optional().describe("Data source type."),
            destination: z.string().optional().describe("Mount location inside the job."),
          })
        )
        .min(1)
        .max(6)
        .optional()
        .describe("Read-only data sources mounted into the job."),
      tags: tagMapSchema.optional(),
      vpcConfig: vpcConfigSchema,
      compute: computeSchema,
    }),
    handler: (input, client) => client.createSimulationJob(input as RequestOf<"CreateSimulationJob">),
  }),
  defineTool({
    name: "CreateWorldExportJob",
    description: "Creates a world export job.",
    method: "POST",
    path: "/createWorldExportJob",
    inputSchema: z.object({
      worlds: z.array(arnSchema).min(1).max(100).describe("ARNs of the worlds to export."),
      outputLocation: outputLocationSchema,
      iamRole: z.string().min(1).max(255).describe("IAM role used to write the export."),
      clientRequestToken: clientRequestTokenSchema.optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createWorldExportJob(input as RequestOf<"CreateWorldExportJob">),
  }),
  defineTool({
    name: "CreateWorldGenerationJob",
    description: "Creates worlds using the specified template.",
    method: "POST",
    path: "/createWorldGenerationJob",
    inputSchema: z.object({
      template: arnSchema.describe("ARN of the world template."),
      worldCount: worldCountSchema,
      clientRequestToken: clientRequestTokenSchema.optional(),
      tags: tagMapSchema.optional(),
      worldTags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createWorldGenerationJob(input as RequestOf<"CreateWorldGenerationJob">),
  }),
  defineTool({
    name: "CreateWorldTemplate",
    description: "Creates a world template.",
    method: "POST",
    path: "/createWorldTemplate",
    inputSchema: z.object({
      clientRequestToken: clientRequestTokenSchema.optional(),
      name: z.string().min(0).max(255).optional().describe("Name of the world template."),
      templateBody: z.string().min(1).max(262144).optional().describe("Inline world template body."),
      templateLocation: templateLocationSchema,
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createWorldTemplate(input as RequestOf<"CreateWorldTemplate">),
  }),
  defineTool({
    name: "DeleteFleet",
    description: "Deletes a fleet.",
    method: "POST",
    path: "/deleteFleet",
    inputSchema: z.object({ fleet: arnSchema.describe("ARN of the fleet to delete.") }),
    handler: (input, client) => client.deleteFleet(input as RequestOf<"DeleteFleet">),
  }),
  defineTool({
    name: "DeleteRobot",
    description: "Deletes a robot.",
    method: "POST",
    path: "/deleteRobot",
    inputSchema: z.object({ robot: arnSchema.describe("ARN of the robot to delete.") }),
    handler: (input, client) => client.deleteRobot(input as RequestOf<"DeleteRobot">),
  }),
  defineTool({
    name: "DeleteRobotApplication",
    description: "Deletes a robot application.",
    method: "POST",
    path: "/deleteRobotApplication",
    inputSchema: z.object({
      application: arnSchema.describe("ARN of the robot application."),
      applicationVersion: applicationVersionSchema,
    }),
    handler: (input, client) => client.deleteRobotApplication(input as RequestOf<"DeleteRobotApplication">),
  }),
  defineTool({
    name: "DeleteSimulationApplication",
    description: "Deletes a simulation application.",
    method: "POST",
    path: "/deleteSimulationApplication",
    inputSchema: z.object({
      application: arnSchema.describe("ARN of the simulation application."),
      applicationVersion: applicationVersionSchema,
    }),
    handler: (input, client) => client.deleteSimulationApplication(input as RequestOf<"DeleteSimulationApplication">),
  }),
  defineTool({
    name: "DeleteWorldTemplate",
    description: "Deletes a world template.",
    method: "POST",
    path: "/deleteWorldTemplate",
    inputSchema: z.object({ template: arnSchema.describe("ARN of the world template to delete.") }),
    handler: (input, client) => client.deleteWorldTemplate(input as RequestOf<"DeleteWorldTemplate">),
  }),
  defineTool({
    name: "DeregisterRobot",
    description: "Deregisters a robot from its fleet.",
    method: "POST",
    path: "/deregisterRobot",
    inputSchema: z.object({
      fleet: arnSchema.describe("ARN of the fleet."),
      robot: arnSchema.describe("ARN of the robot."),
    }),
    handler: (input, client) => client.deregisterRobot(input as RequestOf<"DeregisterRobot">),
  }),
  defineTool({
    name: "DescribeDeploymentJob",
    description: "Describes a deployment job.",
    method: "POST",
    path: "/describeDeploymentJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the deployment job.") }),
    handler: (input, client) => client.describeDeploymentJob(input as RequestOf<"DescribeDeploymentJob">),
  }),
  defineTool({
    name: "DescribeFleet",
    description: "Describes a fleet.",
    method: "POST",
    path: "/describeFleet",
    inputSchema: z.object({ fleet: arnSchema.describe("ARN of the fleet.") }),
    handler: (input, client) => client.describeFleet(input as RequestOf<"DescribeFleet">),
  }),
  defineTool({
    name: "DescribeRobot",
    description: "Describes a robot.",
    method: "POST",
    path: "/describeRobot",
    inputSchema: z.object({ robot: arnSchema.describe("ARN of the robot.") }),
    handler: (input, client) => client.describeRobot(input as RequestOf<"DescribeRobot">),
  }),
  defineTool({
    name: "DescribeRobotApplication",
    description: "Describes a robot application.",
    method: "POST",
    path: "/describeRobotApplication",
    inputSchema: z.object({
      application: arnSchema.describe("ARN of the robot application."),
      applicationVersion: applicationVersionSchema,
    }),
    handler: (input, client) => client.describeRobotApplication(input as RequestOf<"DescribeRobotApplication">),
  }),
  defineTool({
    name: "DescribeSimulationApplication",
    description: "Describes a simulation application.",
    method: "POST",
    path: "/describeSimulationApplication",
    inputSchema: z.object({
      application: arnSchema.describe("ARN of the simulation application."),
      applicationVersion: applicationVersionSchema,
    }),
    handler: (input, client) => client.describeSimulationApplication(input as RequestOf<"DescribeSimulationApplication">),
  }),
  defineTool({
    name: "DescribeSimulationJob",
    description: "Describes a simulation job.",
    method: "POST",
    path: "/describeSimulationJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the simulation job.") }),
    handler: (input, client) => client.describeSimulationJob(input as RequestOf<"DescribeSimulationJob">),
  }),
  defineTool({
    name: "DescribeSimulationJobBatch",
    description: "Describes a simulation job batch.",
    method: "POST",
    path: "/describeSimulationJobBatch",
    inputSchema: z.object({ batch: arnSchema.describe("ARN of the simulation job batch.") }),
    handler: (input, client) => client.describeSimulationJobBatch(input as RequestOf<"DescribeSimulationJobBatch">),
  }),
  defineTool({
    name: "DescribeWorld",
    description: "Describes a world.",
    method: "POST",
    path: "/describeWorld",
    inputSchema: z.object({ world: arnSchema.describe("ARN of the world.") }),
    handler: (input, client) => client.describeWorld(input as RequestOf<"DescribeWorld">),
  }),
  defineTool({
    name: "DescribeWorldExportJob",
    description: "Describes a world export job.",
    method: "POST",
    path: "/describeWorldExportJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the world export job.") }),
    handler: (input, client) => client.describeWorldExportJob(input as RequestOf<"DescribeWorldExportJob">),
  }),
  defineTool({
    name: "DescribeWorldGenerationJob",
    description: "Describes a world generation job.",
    method: "POST",
    path: "/describeWorldGenerationJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the world generation job.") }),
    handler: (input, client) => client.describeWorldGenerationJob(input as RequestOf<"DescribeWorldGenerationJob">),
  }),
  defineTool({
    name: "DescribeWorldTemplate",
    description: "Describes a world template.",
    method: "POST",
    path: "/describeWorldTemplate",
    inputSchema: z.object({ template: arnSchema.describe("ARN of the world template.") }),
    handler: (input, client) => client.describeWorldTemplate(input as RequestOf<"DescribeWorldTemplate">),
  }),
  defineTool({
    name: "GetWorldTemplateBody",
    description: "Gets the body of a world template or of a generation job.",
    method: "POST",
    path: "/getWorldTemplateBody",
    inputSchema: z.object({
      template: arnSchema.optional().describe("ARN of the world template."),
      generationJob: arnSchema.optional().describe("ARN of the world generation job."),
    }),
    handler: (input, client) => client.getWorldTemplateBody(input as RequestOf<"GetWorldTemplateBody">),
  }),
  defineTool({
    name: "ListDeploymentJobs",
    description: "Returns a list of deployment jobs for a fleet.",
    method: "POST",
    path: "/listDeploymentJobs",
    inputSchema: z.object({ ...listBodyShape, ...pageShape }),
    handler: (input, client) =>
      client.listDeploymentJobs(input as RequestOf<"ListDeploymentJobs">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListFleets",
    description: "Returns a list of fleets.",
    method: "POST",
    path: "/listFleets",
    inputSchema: z.object({ ...listBodyShape, ...pageShape }),
    handler: (input, client) =>
      client.listFleets(input as RequestOf<"ListFleets">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListRobotApplications",
    description: "Returns a list of robot applications.",
    method: "POST",
    path: "/listRobotApplications",
    inputSchema: z.object({ ...listBodyShape, versionQualifier: versionQualifierSchema, ...pageShape }),
    handler: (input, client) =>
      client.listRobotApplications(input as RequestOf<"ListRobotApplications">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListRobots",
    description: "Returns a list of robots.",
    method: "POST",
    path: "/listRobots",
    inputSchema: z.object({ ...listBodyShape, ...pageShape }),
    handler: (input, client) =>
      client.listRobots(input as RequestOf<"ListRobots">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListSimulationApplications",
    description: "Returns a list of simulation applications.",
    method: "POST",
    path: "/listSimulationApplications",
    inputSchema: z.object({ ...listBodyShape, versionQualifier: versionQualifierSchema, ...pageShape }),
    handler: (input, client) =>
      client.listSimulationApplications(input as RequestOf<"ListSimulationApplications">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListSimulationJobBatches",
    description: "Returns a list of simulation job batches.",
    method: "POST",
    path: "/listSimulationJobBatches",
    inputSchema: z.object({ ...listBodyShape, ...pageShape }),
    handler: (input, client) =>
      client.listSimulationJobBatches(input as RequestOf<"ListSimulationJobBatches">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListSimulationJobs",
    description: "Returns a list of simulation jobs.",
    method: "POST",
    path: "/listSimulationJobs",
    inputSchema: z.object({ ...listBodyShape, ...pageShape }),
    handler: (input, client) =>
      client.listSimulationJobs(input as RequestOf<"ListSimulationJobs">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags on a RoboMaker resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema.describe("ARN of the resource whose tags are listed.") }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or edits tags for a RoboMaker resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource being tagged."),
      tags: tagMapSchema,
    }),
    handler: (input, client) => client.tagResource(input.resourceArn, { tags: input.tags as TagMap }),
  }),
  defineTool({
    name: "ListWorldExportJobs",
    description: "Lists world export jobs.",
    method: "POST",
    path: "/listWorldExportJobs",
    inputSchema: z.object({ ...listBodyShape, ...pageShape }),
    handler: (input, client) =>
      client.listWorldExportJobs(input as RequestOf<"ListWorldExportJobs">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListWorldGenerationJobs",
    description: "Lists world generator jobs.",
    method: "POST",
    path: "/listWorldGenerationJobs",
    inputSchema: z.object({ ...listBodyShape, ...pageShape }),
    handler: (input, client) =>
      client.listWorldGenerationJobs(input as RequestOf<"ListWorldGenerationJobs">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListWorldTemplates",
    description: "Lists world templates.",
    method: "POST",
    path: "/listWorldTemplates",
    inputSchema: z.object({
      nextToken: nextTokenBodySchema,
      maxResults: maxResultsBodySchema,
      ...pageShape,
    }),
    handler: (input, client) =>
      client.listWorldTemplates(input as RequestOf<"ListWorldTemplates">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "ListWorlds",
    description: "Lists worlds.",
    method: "POST",
    path: "/listWorlds",
    inputSchema: z.object({ ...listBodyShape, ...pageShape }),
    handler: (input, client) =>
      client.listWorlds(input as RequestOf<"ListWorlds">, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "RegisterRobot",
    description: "Registers a robot with a fleet.",
    method: "POST",
    path: "/registerRobot",
    inputSchema: z.object({
      fleet: arnSchema.describe("ARN of the fleet."),
      robot: arnSchema.describe("ARN of the robot."),
    }),
    handler: (input, client) => client.registerRobot(input as RequestOf<"RegisterRobot">),
  }),
  defineTool({
    name: "RestartSimulationJob",
    description: "Restarts a running simulation job.",
    method: "POST",
    path: "/restartSimulationJob",
    inputSchema: z.object({ job: arnSchema.describe("ARN of the simulation job.") }),
    handler: (input, client) => client.restartSimulationJob(input as RequestOf<"RestartSimulationJob">),
  }),
  defineTool({
    name: "StartSimulationJobBatch",
    description: "Starts a new simulation job batch.",
    method: "POST",
    path: "/startSimulationJobBatch",
    inputSchema: z.object({
      createSimulationJobRequests: z
        .array(
          z.object({
            maxJobDurationInSeconds: z.number().int().describe("Maximum duration of the job, in seconds."),
            iamRole: z.string().optional().describe("IAM role assumed by the job."),
            outputLocation: outputLocationSchema.optional(),
            failureBehavior: z.enum(["Fail", "Continue"]).optional().describe("Behavior when the job fails."),
            useDefaultApplications: z.boolean().optional().describe("Whether to use the default applications."),
            robotApplications: z.array(z.unknown()).optional().describe("Robot applications of the job."),
            simulationApplications: z.array(z.unknown()).optional().describe("Simulation applications of the job."),
            dataSources: z.array(z.unknown()).optional().describe("Data sources of the job."),
            vpcConfig: vpcConfigSchema,
            compute: computeSchema,
            tags: tagMapSchema.optional(),
          })
        )
        .min(1)
        .max(1000)
        .describe("Simulation job requests to create in the batch."),
      clientRequestToken: clientRequestTokenSchema.optional(),
      batchPolicy: z
        .object({
          timeoutInSeconds: z.number().int().optional().describe("Seconds to wait for the batch to complete."),
          maxConcurrency: z.number().int().optional().describe("Number of active jobs allowed at once."),
        })
        .optional()
        .describe("Batch policy."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.startSimulationJobBatch(input as RequestOf<"StartSimulationJobBatch">),
  }),
  defineTool({
    name: "SyncDeploymentJob",
    description: "Synchronizes robots in a fleet to the latest deployment.",
    method: "POST",
    path: "/syncDeploymentJob",
    inputSchema: z.object({
      clientRequestToken: clientRequestTokenSchema,
      fleet: arnSchema.describe("ARN of the target fleet."),
    }),
    handler: (input, client) => client.syncDeploymentJob(input as RequestOf<"SyncDeploymentJob">),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tags from a RoboMaker resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource losing tags."),
      tagKeys: tagKeyListSchema,
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys as readonly TagKey[]),
  }),
  defineTool({
    name: "UpdateRobotApplication",
    description: "Updates a robot application.",
    method: "POST",
    path: "/updateRobotApplication",
    inputSchema: z.object({
      application: arnSchema.describe("ARN of the robot application."),
      robotSoftwareSuite: robotSoftwareSuiteSchema,
      sources: z.array(sourceConfigSchema).optional().describe("Source bundles of the application."),
      currentRevisionId: z.string().min(1).max(40).optional().describe("Revision id of the application."),
      environment: environmentSchema,
    }),
    handler: (input, client) => client.updateRobotApplication(input as RequestOf<"UpdateRobotApplication">),
  }),
  defineTool({
    name: "UpdateSimulationApplication",
    description: "Updates a simulation application.",
    method: "POST",
    path: "/updateSimulationApplication",
    inputSchema: z.object({
      application: arnSchema.describe("ARN of the simulation application."),
      simulationSoftwareSuite: simulationSoftwareSuiteSchema,
      robotSoftwareSuite: robotSoftwareSuiteSchema,
      sources: z.array(sourceConfigSchema).optional().describe("Source bundles of the application."),
      renderingEngine: renderingEngineSchema,
      currentRevisionId: z.string().min(1).max(40).optional().describe("Revision id of the application."),
      environment: environmentSchema,
    }),
    handler: (input, client) => client.updateSimulationApplication(input as RequestOf<"UpdateSimulationApplication">),
  }),
  defineTool({
    name: "UpdateWorldTemplate",
    description: "Updates a world template.",
    method: "POST",
    path: "/updateWorldTemplate",
    inputSchema: z.object({
      template: arnSchema.describe("ARN of the world template."),
      name: z.string().min(0).max(255).optional().describe("Name of the template."),
      templateBody: z.string().min(1).max(262144).optional().describe("Inline world template body."),
      templateLocation: templateLocationSchema,
    }),
    handler: (input, client) => client.updateWorldTemplate(input as RequestOf<"UpdateWorldTemplate">),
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
  client?: RoboMakerClient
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

/** Public alias for the filter shape accepted by list tools. */
export type ToolFilter = Filter;

/** Public alias for the ARN shape accepted by path parameters. */
export type ToolArn = Arn;
