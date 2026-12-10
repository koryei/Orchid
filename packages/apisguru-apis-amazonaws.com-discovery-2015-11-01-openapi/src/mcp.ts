/**
 * Semantic MCP server for AWS Application Discovery Service (2015-11-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DiscoveryClient,
  SERVICE_TARGET_PREFIX,
  type AssociateConfigurationItemsToApplicationRequest,
  type BatchDeleteImportDataRequest,
  type CreateApplicationRequest,
  type CreateTagsRequest,
  type DeleteApplicationsRequest,
  type DeleteTagsRequest,
  type DescribeAgentsRequest,
  type DescribeConfigurationsRequest,
  type DescribeContinuousExportsRequest,
  type DescribeExportConfigurationsRequest,
  type DescribeExportTasksRequest,
  type DescribeImportTasksRequest,
  type DescribeTagsRequest,
  type DisassociateConfigurationItemsFromApplicationRequest,
  type JsonObject,
  type ListConfigurationsRequest,
  type ListServerNeighborsRequest,
  type StartDataCollectionByAgentIdsRequest,
  type StartExportTaskRequest,
  type StartImportTaskRequest,
  type StopContinuousExportRequest,
  type StopDataCollectionByAgentIdsRequest,
  type UpdateApplicationRequest,
} from "./client";

const configurationIdSchema = z
  .string()
  .max(200)
  .describe("Configuration item ID, for example d-server-0123456789abcdef0.");

const configurationIdListSchema = z
  .array(configurationIdSchema)
  .min(1)
  .describe("One or more configuration item IDs.");

const applicationIdSchema = z
  .string()
  .max(200)
  .describe("Configuration ID of an application, for example d-application-0123456789abcdef0.");

const tagSchema = z
  .object({
    key: z.string().describe("The type of tag, for example serverType."),
    value: z.string().describe("A value for the tag key, for example webServer."),
  })
  .describe("Metadata that helps categorize IT assets.");

const tagSetSchema = z
  .array(tagSchema)
  .min(1)
  .describe("One or more key/value tags applied to configuration items.");

const filterSchema = z
  .object({
    name: z.string().max(1000).describe("The name of the filter."),
    values: z.array(z.string().max(1000)).describe("Values on which to filter."),
    condition: z
      .string()
      .max(200)
      .describe("Conditional operator: EQUALS, NOT_EQUALS, CONTAINS or NOT_CONTAINS."),
  })
  .describe("A filter that can use conditional operators.");

const filtersSchema = z.array(filterSchema).describe("One or more filters combined with AND.");

const tagFilterSchema = z
  .object({
    name: z.string().max(1000).describe("A name of the tag filter."),
    values: z.array(z.string().max(1000)).describe("Values for the tag filter."),
  })
  .describe("The tag filter; valid names are tagKey, tagValue and configurationId.");

const tagFiltersSchema = z.array(tagFilterSchema).describe("One or more tag filters.");

const orderByElementSchema = z
  .object({
    fieldName: z.string().max(1000).describe("The field on which to order."),
    sortOrder: z.enum(["ASC", "DESC"]).optional().describe("Ordering direction."),
  })
  .describe("A field and direction for ordered output.");

const nextTokenSchema = z
  .string()
  .max(10000)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return in one page of output.");

const agentIdSchema = z
  .string()
  .min(10)
  .max(20)
  .regex(/\S+/)
  .describe("Discovery agent or collector ID, for example a-1234567890abcdef0.");

const agentIdsSchema = z
  .array(agentIdSchema)
  .min(1)
  .describe("One or more discovery agent or collector IDs.");

const importTaskIdSchema = z
  .string()
  .max(200)
  .describe("Unique ID of an import task.");

const timestampSchema = z.string().describe("Timestamp in ISO-8601 date-time format.");

const exportPreferencesSchema = z
  .object({
    ec2RecommendationsPreferences: z
      .object({
        enabled: z.boolean().optional().describe("Include EC2 instance type matches."),
        tenancy: z.enum(["DEDICATED", "SHARED"]).optional().describe("Target tenancy."),
        preferredRegion: z
          .string()
          .regex(/[a-z]{2}-[a-z-]+-[0-9]+/)
          .optional()
          .describe("Target AWS Region for the recommendations."),
        excludedInstanceTypes: z.array(z.string()).optional().describe("Instance types to exclude."),
        cpuPerformanceMetricBasis: z
          .object({
            name: z.string().optional().describe("Utilization metric name, for example p95."),
            percentageAdjust: z.number().min(0).max(100).optional().describe("Percent adjustment."),
          })
          .optional(),
        ramPerformanceMetricBasis: z
          .object({
            name: z.string().optional().describe("Utilization metric name, for example p95."),
            percentageAdjust: z.number().min(0).max(100).optional().describe("Percent adjustment."),
          })
          .optional(),
        reservedInstanceOptions: z
          .object({
            purchasingOption: z.enum(["ALL_UPFRONT", "PARTIAL_UPFRONT", "NO_UPFRONT"]),
            offeringClass: z.enum(["STANDARD", "CONVERTIBLE"]),
            termLength: z.enum(["ONE_YEAR", "THREE_YEAR"]),
          })
          .optional(),
      })
      .optional()
      .describe("Exported data includes EC2 instance type matches for on-premises servers."),
  })
  .describe("Indicates the type of data that is being exported.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DiscoveryClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DiscoveryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: DiscoveryClient) => Promise<unknown>;
}

let sharedClient: DiscoveryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DiscoveryClient {
  if (sharedClient === null) {
    sharedClient = new DiscoveryClient();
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
    handler: (input: unknown, client?: DiscoveryClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateConfigurationItemsToApplication",
    description: "Associates one or more configuration items with an application.",
    method: "POST",
    path: targetPath("AssociateConfigurationItemsToApplication"),
    inputSchema: z.object({
      applicationConfigurationId: applicationIdSchema,
      configurationIds: configurationIdListSchema,
    }),
    handler: (input, client) =>
      client.associateConfigurationItemsToApplication(
        input as AssociateConfigurationItemsToApplicationRequest
      ),
  }),
  defineTool({
    name: "BatchDeleteImportData",
    description: "Deletes one or more import tasks, each identified by their import ID.",
    method: "POST",
    path: targetPath("BatchDeleteImportData"),
    inputSchema: z.object({
      importTaskIds: z.array(importTaskIdSchema).min(1).max(10).describe("Import task IDs to delete."),
    }),
    handler: (input, client) => client.batchDeleteImportData(input as BatchDeleteImportDataRequest),
  }),
  defineTool({
    name: "CreateApplication",
    description: "Creates an application with the given name and description.",
    method: "POST",
    path: targetPath("CreateApplication"),
    inputSchema: z.object({
      name: z.string().max(127).describe("Name of the application to be created."),
      description: z
        .string()
        .max(1000)
        .optional()
        .describe("Description of the application to be created."),
    }),
    handler: (input, client) => client.createApplication(input as CreateApplicationRequest),
  }),
  defineTool({
    name: "CreateTags",
    description: "Creates one or more tags for configuration items.",
    method: "POST",
    path: targetPath("CreateTags"),
    inputSchema: z.object({
      configurationIds: configurationIdListSchema,
      tags: tagSetSchema.describe("Tags to associate with the configuration items."),
    }),
    handler: (input, client) => client.createTags(input as CreateTagsRequest),
  }),
  defineTool({
    name: "DeleteApplications",
    description: "Deletes a list of applications and their associations with configuration items.",
    method: "POST",
    path: targetPath("DeleteApplications"),
    inputSchema: z.object({
      configurationIds: z.array(applicationIdSchema).min(1).describe("Application IDs to delete."),
    }),
    handler: (input, client) => client.deleteApplications(input as DeleteApplicationsRequest),
  }),
  defineTool({
    name: "DeleteTags",
    description: "Deletes the association between configuration items and one or more tags.",
    method: "POST",
    path: targetPath("DeleteTags"),
    inputSchema: z.object({
      configurationIds: configurationIdListSchema,
      tags: tagSetSchema.optional().describe("Tags to delete from the configuration items."),
    }),
    handler: (input, client) => client.deleteTags(input as DeleteTagsRequest),
  }),
  defineTool({
    name: "DescribeAgents",
    description: "Lists agents or collectors as specified by ID or other filters.",
    method: "POST",
    path: targetPath("DescribeAgents"),
    inputSchema: z.object({
      agentIds: agentIdsSchema.optional(),
      filters: filtersSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeAgents(input as DescribeAgentsRequest),
  }),
  defineTool({
    name: "DescribeConfigurations",
    description: "Retrieves attributes for a list of configuration item IDs.",
    method: "POST",
    path: targetPath("DescribeConfigurations"),
    inputSchema: z.object({ configurationIds: configurationIdListSchema }),
    handler: (input, client) =>
      client.describeConfigurations(input as DescribeConfigurationsRequest),
  }),
  defineTool({
    name: "DescribeContinuousExports",
    description: "Lists continuous exports as specified by ID.",
    method: "POST",
    path: targetPath("DescribeContinuousExports"),
    inputSchema: z.object({
      exportIds: z.array(z.string().max(200)).optional().describe("Unique IDs of the exports."),
      maxResults: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Maximum number of continuous export descriptions returned."),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeContinuousExports(input as DescribeContinuousExportsRequest),
  }),
  defineTool({
    name: "DescribeExportConfigurations",
    description: "Deprecated: use DescribeExportTasks, instead.",
    method: "POST",
    path: targetPath("DescribeExportConfigurations"),
    inputSchema: z.object({
      exportIds: z.array(z.string().max(200)).optional().describe("Continuous export IDs to search for."),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeExportConfigurations(input as DescribeExportConfigurationsRequest),
  }),
  defineTool({
    name: "DescribeExportTasks",
    description: "Retrieves the status of up to 100 export tasks.",
    method: "POST",
    path: targetPath("DescribeExportTasks"),
    inputSchema: z.object({
      exportIds: z.array(z.string().max(200)).optional().describe("Export request identifiers."),
      filters: z
        .array(
          z.object({
            name: z.string().max(1000).describe("Supported filter name: agentIds."),
            values: z.array(z.string().max(1000)).describe("Agent IDs to match."),
            condition: z.string().max(200).describe("Supported condition: EQUALS."),
          })
        )
        .optional()
        .describe("One or more filters."),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeExportTasks(input as DescribeExportTasksRequest),
  }),
  defineTool({
    name: "DescribeImportTasks",
    description: "Returns an array of import tasks for your account, including status information.",
    method: "POST",
    path: targetPath("DescribeImportTasks"),
    inputSchema: z.object({
      filters: z
        .array(
          z.object({
            name: z.enum(["IMPORT_TASK_ID", "STATUS", "NAME"]).optional(),
            values: z.array(z.string().min(1).max(255)).min(1).max(100).optional(),
          })
        )
        .optional()
        .describe("Name-value pairs filtering the results to a specific subset."),
      maxResults: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Maximum number of results to return, up to 100."),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeImportTasks(input as DescribeImportTasksRequest),
  }),
  defineTool({
    name: "DescribeTags",
    description: "Retrieves configuration items that have tags matching the given filters.",
    method: "POST",
    path: targetPath("DescribeTags"),
    inputSchema: z.object({
      filters: tagFiltersSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeTags(input as DescribeTagsRequest),
  }),
  defineTool({
    name: "DisassociateConfigurationItemsFromApplication",
    description: "Disassociates one or more configuration items from an application.",
    method: "POST",
    path: targetPath("DisassociateConfigurationItemsFromApplication"),
    inputSchema: z.object({
      applicationConfigurationId: applicationIdSchema,
      configurationIds: configurationIdListSchema,
    }),
    handler: (input, client) =>
      client.disassociateConfigurationItemsFromApplication(
        input as DisassociateConfigurationItemsFromApplicationRequest
      ),
  }),
  defineTool({
    name: "ExportConfigurations",
    description: "Deprecated: use StartExportTask instead. Exports all discovered configuration data.",
    method: "POST",
    path: targetPath("ExportConfigurations"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.exportConfigurations(),
  }),
  defineTool({
    name: "GetDiscoverySummary",
    description: "Retrieves a short summary of discovered assets.",
    method: "POST",
    path: targetPath("GetDiscoverySummary"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.getDiscoverySummary(),
  }),
  defineTool({
    name: "ListConfigurations",
    description: "Retrieves configuration items as specified by configurationType.",
    method: "POST",
    path: targetPath("ListConfigurations"),
    inputSchema: z.object({
      configurationType: z
        .enum(["SERVER", "PROCESS", "CONNECTION", "APPLICATION"])
        .describe("A valid configuration type identified by Application Discovery Service."),
      filters: filtersSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      orderBy: z.array(orderByElementSchema).optional().describe("Sort order of the results."),
    }),
    handler: (input, client) => client.listConfigurations(input as ListConfigurationsRequest),
  }),
  defineTool({
    name: "ListServerNeighbors",
    description: "Retrieves servers that are one network hop away from a specified server.",
    method: "POST",
    path: targetPath("ListServerNeighbors"),
    inputSchema: z.object({
      configurationId: configurationIdSchema.describe("Server ID for which neighbors are listed."),
      portInformationNeeded: z
        .boolean()
        .optional()
        .describe("Flag to indicate if port and protocol information is needed."),
      neighborConfigurationIds: configurationIdListSchema.optional(),
      maxResults: z.number().int().min(1).optional().describe("Maximum number of results per page."),
      nextToken: z.string().optional().describe("Token to retrieve the next set of results."),
    }),
    handler: (input, client) => client.listServerNeighbors(input as ListServerNeighborsRequest),
  }),
  defineTool({
    name: "StartContinuousExport",
    description: "Starts the continuous flow of discovered data into Amazon Athena.",
    method: "POST",
    path: targetPath("StartContinuousExport"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.startContinuousExport(),
  }),
  defineTool({
    name: "StartDataCollectionByAgentIds",
    description: "Instructs the specified agents to start collecting data.",
    method: "POST",
    path: targetPath("StartDataCollectionByAgentIds"),
    inputSchema: z.object({ agentIds: agentIdsSchema }),
    handler: (input, client) =>
      client.startDataCollectionByAgentIds(input as StartDataCollectionByAgentIdsRequest),
  }),
  defineTool({
    name: "StartExportTask",
    description: "Begins the export of a discovered data report to an Amazon S3 bucket.",
    method: "POST",
    path: targetPath("StartExportTask"),
    inputSchema: z.object({
      exportDataFormat: z.array(z.enum(["CSV"])).optional().describe("Export file format."),
      filters: z
        .array(
          z.object({
            name: z.string().max(1000),
            values: z.array(z.string().max(1000)),
            condition: z.string().max(200),
          })
        )
        .optional()
        .describe("Selects the single agent whose data is exported."),
      startTime: timestampSchema.optional(),
      endTime: timestampSchema.optional(),
      preferences: exportPreferencesSchema.optional(),
    }),
    handler: (input, client) => client.startExportTask(input as StartExportTaskRequest),
  }),
  defineTool({
    name: "StartImportTask",
    description: "Starts an import task for on-premises environment details.",
    method: "POST",
    path: targetPath("StartImportTask"),
    inputSchema: z.object({
      clientRequestToken: z
        .string()
        .min(1)
        .max(100)
        .optional()
        .describe("Token that prevents the same import request from occurring twice."),
      name: z
        .string()
        .min(1)
        .max(255)
        .describe("A descriptive name for this import request."),
      importUrl: z
        .string()
        .min(1)
        .max(4000)
        .describe("The URL for your import file that you have uploaded to Amazon S3."),
    }),
    handler: (input, client) => client.startImportTask(input as StartImportTaskRequest),
  }),
  defineTool({
    name: "StopContinuousExport",
    description: "Stops the continuous flow of discovered data into Amazon Athena.",
    method: "POST",
    path: targetPath("StopContinuousExport"),
    inputSchema: z.object({
      exportId: z.string().max(200).describe("The unique ID assigned to this export."),
    }),
    handler: (input, client) => client.stopContinuousExport(input as StopContinuousExportRequest),
  }),
  defineTool({
    name: "StopDataCollectionByAgentIds",
    description: "Instructs the specified agents to stop collecting data.",
    method: "POST",
    path: targetPath("StopDataCollectionByAgentIds"),
    inputSchema: z.object({ agentIds: agentIdsSchema }),
    handler: (input, client) =>
      client.stopDataCollectionByAgentIds(input as StopDataCollectionByAgentIdsRequest),
  }),
  defineTool({
    name: "UpdateApplication",
    description: "Updates metadata about an application.",
    method: "POST",
    path: targetPath("UpdateApplication"),
    inputSchema: z.object({
      configurationId: applicationIdSchema.describe("Application to be updated."),
      name: z.string().max(127).optional().describe("New name of the application."),
      description: z.string().max(1000).optional().describe("New description of the application."),
    }),
    handler: (input, client) => client.updateApplication(input as UpdateApplicationRequest),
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
  client?: DiscoveryClient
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
