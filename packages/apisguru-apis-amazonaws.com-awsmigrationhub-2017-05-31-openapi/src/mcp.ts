/**
 * Semantic MCP server for the AWS Migration Hub API (2017-05-31).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MigrationHubClient,
  type JsonObject,
  type OperationId,
} from "./client";

const progressUpdateStreamSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[^/:|\u0000-\u001f]+$/)
  .describe("Name of the progress update stream, i.e. the migration tool namespace.");

const migrationTaskNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^:|]+$/)
  .describe("Unique identifier of the migration task. Do not store personal data here.");

const applicationIdSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("Application Discovery Service configuration id of the application.");

const configurationIdSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("Application Discovery Service configuration id of the discovered resource.");

const createdArtifactNameSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("ARN of the AWS resource related to the migration, e.g. arn:aws:ec2:...:image/ami-1234.");

const descriptionSchema = z
  .string()
  .max(500)
  .describe("Free-form description recorded with the artifact or resource.");

const dryRunSchema = z
  .boolean()
  .describe("Check permissions without making the call take effect.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("Pagination token returned by a previous truncated response.");

const maxResultsSchema = (max: number): z.ZodNumber =>
  z.number().int().min(1).max(max).describe(`Maximum number of items to return, between 1 and ${max}.`);

const updateDateTimeSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 timestamp, e.g. 2024-01-31T12:00:00Z.");

const applicationStatusSchema = z
  .enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED"])
  .describe("Status of the application.");

const taskStatusSchema = z
  .enum(["NOT_STARTED", "IN_PROGRESS", "FAILED", "COMPLETED"])
  .describe("Status of the migration task.");

const resourceAttributeTypeSchema = z
  .enum([
    "IPV4_ADDRESS",
    "IPV6_ADDRESS",
    "MAC_ADDRESS",
    "FQDN",
    "VM_MANAGER_ID",
    "VM_MANAGED_OBJECT_REFERENCE",
    "VM_NAME",
    "VM_PATH",
    "BIOS_ID",
    "MOTHERBOARD_SERIAL_NUMBER",
  ])
  .describe("Type of the resource attribute.");

const createdArtifactSchema = z
  .object({
    Name: createdArtifactNameSchema,
    Description: descriptionSchema.optional(),
  })
  .describe("Created artifact associated with the migration task.");

const discoveredResourceSchema = z
  .object({
    ConfigurationId: configurationIdSchema,
    Description: descriptionSchema.optional(),
  })
  .describe("Discovered on-premises resource.");

const taskSchema = z
  .object({
    Status: taskStatusSchema,
    StatusDetail: z
      .string()
      .max(500)
      .describe("Details of the task status as notified by the migration tool.")
      .optional(),
    ProgressPercent: z
      .number()
      .int()
      .min(0)
      .max(100)
      .describe("Percentage completion of the task.")
      .optional(),
  })
  .describe("Progress and status of the migration task.");

const resourceAttributeSchema = z
  .object({
    Type: resourceAttributeTypeSchema,
    Value: z.string().min(1).max(256).describe("Value of the resource attribute."),
  })
  .describe("Attribute associated with the migrated resource.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: OperationId;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MigrationHubClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MigrationHubClient) => Promise<unknown>;
}

let sharedClient: MigrationHubClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MigrationHubClient {
  if (sharedClient === null) {
    sharedClient = new MigrationHubClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MigrationHubClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateCreatedArtifact",
    description: "Associates a created artifact of an AWS cloud resource with a migration task.",
    path: "/#X-Amz-Target=AWSMigrationHub.AssociateCreatedArtifact",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      CreatedArtifact: createdArtifactSchema,
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.associateCreatedArtifact(input),
  }),
  defineTool({
    name: "AssociateDiscoveredResource",
    description: "Associates a discovered resource id from ADS with a migration task.",
    path: "/#X-Amz-Target=AWSMigrationHub.AssociateDiscoveredResource",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      DiscoveredResource: discoveredResourceSchema,
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.associateDiscoveredResource(input),
  }),
  defineTool({
    name: "CreateProgressUpdateStream",
    description:
      "Creates a progress update stream used for access control and as a namespace for migration task names.",
    path: "/#X-Amz-Target=AWSMigrationHub.CreateProgressUpdateStream",
    inputSchema: z.object({
      ProgressUpdateStreamName: progressUpdateStreamSchema,
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.createProgressUpdateStream(input),
  }),
  defineTool({
    name: "DeleteProgressUpdateStream",
    description: "Deletes a progress update stream, including all of its tasks.",
    path: "/#X-Amz-Target=AWSMigrationHub.DeleteProgressUpdateStream",
    inputSchema: z.object({
      ProgressUpdateStreamName: progressUpdateStreamSchema,
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.deleteProgressUpdateStream(input),
  }),
  defineTool({
    name: "DescribeApplicationState",
    description: "Gets the migration status of an application.",
    path: "/#X-Amz-Target=AWSMigrationHub.DescribeApplicationState",
    inputSchema: z.object({ ApplicationId: applicationIdSchema }),
    handler: (input, client) => client.describeApplicationState(input),
  }),
  defineTool({
    name: "DescribeMigrationTask",
    description: "Retrieves a list of all attributes associated with a specific migration task.",
    path: "/#X-Amz-Target=AWSMigrationHub.DescribeMigrationTask",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
    }),
    handler: (input, client) => client.describeMigrationTask(input),
  }),
  defineTool({
    name: "DisassociateCreatedArtifact",
    description: "Disassociates a created artifact of an AWS resource from a migration task.",
    path: "/#X-Amz-Target=AWSMigrationHub.DisassociateCreatedArtifact",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      CreatedArtifactName: createdArtifactNameSchema,
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.disassociateCreatedArtifact(input),
  }),
  defineTool({
    name: "DisassociateDiscoveredResource",
    description: "Disassociates an ADS discovered resource from a migration task.",
    path: "/#X-Amz-Target=AWSMigrationHub.DisassociateDiscoveredResource",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      ConfigurationId: configurationIdSchema,
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.disassociateDiscoveredResource(input),
  }),
  defineTool({
    name: "ImportMigrationTask",
    description: "Registers a new migration task representing a server or database being migrated.",
    path: "/#X-Amz-Target=AWSMigrationHub.ImportMigrationTask",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.importMigrationTask(input),
  }),
  defineTool({
    name: "ListApplicationStates",
    description: "Lists all the migration statuses for your applications.",
    path: "/#X-Amz-Target=AWSMigrationHub.ListApplicationStates",
    inputSchema: z.object({
      ApplicationIds: z
        .array(applicationIdSchema)
        .min(1)
        .max(100)
        .describe("Only return states for these application ids.")
        .optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema(100).optional(),
    }),
    handler: (input, client) => client.listApplicationStates(input),
  }),
  defineTool({
    name: "ListCreatedArtifacts",
    description: "Lists the created artifacts attached to a given migration task.",
    path: "/#X-Amz-Target=AWSMigrationHub.ListCreatedArtifacts",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema(10).optional(),
    }),
    handler: (input, client) => client.listCreatedArtifacts(input),
  }),
  defineTool({
    name: "ListDiscoveredResources",
    description: "Lists discovered resources associated with the given migration task.",
    path: "/#X-Amz-Target=AWSMigrationHub.ListDiscoveredResources",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema(10).optional(),
    }),
    handler: (input, client) => client.listDiscoveredResources(input),
  }),
  defineTool({
    name: "ListMigrationTasks",
    description: "Lists all, or filtered by resource name, migration tasks for the account.",
    path: "/#X-Amz-Target=AWSMigrationHub.ListMigrationTasks",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema(100).optional(),
      ResourceName: z
        .string()
        .min(1)
        .max(1600)
        .describe("Filter migration tasks by discovered resource name.")
        .optional(),
    }),
    handler: (input, client) => client.listMigrationTasks(input),
  }),
  defineTool({
    name: "ListProgressUpdateStreams",
    description: "Lists progress update streams associated with the user account making this call.",
    path: "/#X-Amz-Target=AWSMigrationHub.ListProgressUpdateStreams",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema(100).optional(),
    }),
    handler: (input, client) => client.listProgressUpdateStreams(input),
  }),
  defineTool({
    name: "NotifyApplicationState",
    description: "Sets the migration state of an application.",
    path: "/#X-Amz-Target=AWSMigrationHub.NotifyApplicationState",
    inputSchema: z.object({
      ApplicationId: applicationIdSchema,
      Status: applicationStatusSchema,
      UpdateDateTime: updateDateTimeSchema.optional(),
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.notifyApplicationState(input),
  }),
  defineTool({
    name: "NotifyMigrationTaskState",
    description: "Notifies Migration Hub of the current status, progress or detail of a migration task.",
    path: "/#X-Amz-Target=AWSMigrationHub.NotifyMigrationTaskState",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      Task: taskSchema,
      UpdateDateTime: updateDateTimeSchema,
      NextUpdateSeconds: z
        .number()
        .int()
        .min(0)
        .describe("Seconds after UpdateDateTime within which Migration Hub expects an update."),
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.notifyMigrationTaskState(input),
  }),
  defineTool({
    name: "PutResourceAttributes",
    description: "Provides identifying details of the resource being migrated to Migration Hub.",
    path: "/#X-Amz-Target=AWSMigrationHub.PutResourceAttributes",
    inputSchema: z.object({
      ProgressUpdateStream: progressUpdateStreamSchema,
      MigrationTaskName: migrationTaskNameSchema,
      ResourceAttributeList: z
        .array(resourceAttributeSchema)
        .min(1)
        .max(100)
        .describe("Attributes of the resource being migrated."),
      DryRun: dryRunSchema.optional(),
    }),
    handler: (input, client) => client.putResourceAttributes(input),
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
  client?: MigrationHubClient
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
