/**
 * Semantic MCP server for AWS Application Discovery Service (2015-11-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool list is generated from {@link OPERATION_IDS} so operation names,
 * paths and handlers can never drift from the SDK surface.
 */
import { z } from "zod";
import {
  DiscoveryClient,
  OPERATION_IDS,
  operationPath,
  type JsonObject,
} from "./client";

/** Strict schemas for one operation, keyed by operation name. */
const INPUT_SCHEMAS: Record<string, z.ZodTypeAny> = {
  AssociateConfigurationItemsToApplication: z.object({
    applicationConfigurationId: z.string().max(200).describe("Configuration ID of an application."),
    configurationIds: z.array(z.string().max(200)).min(1).describe("Configuration item IDs."),
  }),
  BatchDeleteImportData: z.object({
    importTaskIds: z.array(z.string().max(200)).min(1).max(10).describe("Import task IDs."),
  }),
  CreateApplication: z.object({
    name: z.string().max(127).describe("Name of the application to be created."),
    description: z.string().max(1000).optional().describe("Description of the application."),
  }),
  CreateTags: z.object({
    configurationIds: z.array(z.string().max(200)).min(1).describe("Configuration item IDs."),
    tags: z
      .array(z.object({ key: z.string(), value: z.string() }))
      .min(1)
      .describe("Tags to associate with the configuration items."),
  }),
  DeleteApplications: z.object({
    configurationIds: z.array(z.string().max(200)).min(1).describe("Application IDs to delete."),
  }),
  DeleteTags: z.object({
    configurationIds: z.array(z.string().max(200)).min(1).describe("Configuration item IDs."),
    tags: z
      .array(z.object({ key: z.string(), value: z.string() }))
      .optional()
      .describe("Tags to delete from the configuration items."),
  }),
  DescribeAgents: z.object({
    agentIds: z.array(z.string().min(10).max(20)).optional().describe("Agent or collector IDs."),
    filters: z
      .array(
        z.object({
          name: z.string().max(1000),
          values: z.array(z.string().max(1000)),
          condition: z.string().max(200),
        })
      )
      .optional(),
    maxResults: z.number().int().min(1).max(100).optional(),
    nextToken: z.string().max(10000).optional(),
  }),
  DescribeConfigurations: z.object({
    configurationIds: z.array(z.string().max(200)).min(1).describe("Configuration item IDs."),
  }),
  DescribeContinuousExports: z.object({
    exportIds: z.array(z.string().max(200)).optional().describe("Unique IDs of the exports."),
    maxResults: z.number().int().min(1).max(100).optional(),
    nextToken: z.string().max(10000).optional(),
  }),
  DescribeExportConfigurations: z.object({
    exportIds: z.array(z.string().max(200)).optional(),
    maxResults: z.number().int().min(1).max(100).optional(),
    nextToken: z.string().max(10000).optional(),
  }),
  DescribeExportTasks: z.object({
    exportIds: z.array(z.string().max(200)).optional(),
    filters: z
      .array(
        z.object({
          name: z.string().max(1000),
          values: z.array(z.string().max(1000)),
          condition: z.string().max(200),
        })
      )
      .optional(),
    maxResults: z.number().int().min(1).max(100).optional(),
    nextToken: z.string().max(10000).optional(),
  }),
  DescribeImportTasks: z.object({
    filters: z
      .array(
        z.object({
          name: z.enum(["IMPORT_TASK_ID", "STATUS", "NAME"]).optional(),
          values: z.array(z.string().min(1).max(255)).min(1).max(100).optional(),
        })
      )
      .optional(),
    maxResults: z.number().int().min(1).max(100).optional(),
    nextToken: z.string().max(10000).optional(),
  }),
  DescribeTags: z.object({
    filters: z
      .array(z.object({ name: z.string().max(1000), values: z.array(z.string().max(1000)) }))
      .optional(),
    maxResults: z.number().int().min(1).max(100).optional(),
    nextToken: z.string().max(10000).optional(),
  }),
  DisassociateConfigurationItemsFromApplication: z.object({
    applicationConfigurationId: z.string().max(200),
    configurationIds: z.array(z.string().max(200)).min(1),
  }),
  ExportConfigurations: z.object({}).describe("This operation takes no input parameters."),
  GetDiscoverySummary: z.object({}).describe("This operation takes no input parameters."),
  ListConfigurations: z.object({
    configurationType: z.enum(["SERVER", "PROCESS", "CONNECTION", "APPLICATION"]),
    filters: z
      .array(
        z.object({
          name: z.string().max(1000),
          values: z.array(z.string().max(1000)),
          condition: z.string().max(200),
        })
      )
      .optional(),
    maxResults: z.number().int().min(1).max(100).optional(),
    nextToken: z.string().max(10000).optional(),
    orderBy: z
      .array(
        z.object({
          fieldName: z.string().max(1000),
          sortOrder: z.enum(["ASC", "DESC"]).optional(),
        })
      )
      .optional(),
  }),
  ListServerNeighbors: z.object({
    configurationId: z.string().max(200).describe("Server ID for which neighbors are listed."),
    portInformationNeeded: z.boolean().optional(),
    neighborConfigurationIds: z.array(z.string().max(200)).optional(),
    maxResults: z.number().int().min(1).optional(),
    nextToken: z.string().optional(),
  }),
  StartContinuousExport: z.object({}).describe("This operation takes no input parameters."),
  StartDataCollectionByAgentIds: z.object({
    agentIds: z.array(z.string().min(10).max(20)).min(1),
  }),
  StartExportTask: z.object({
    exportDataFormat: z.array(z.enum(["CSV"])).optional(),
    filters: z
      .array(
        z.object({
          name: z.string().max(1000),
          values: z.array(z.string().max(1000)),
          condition: z.string().max(200),
        })
      )
      .optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    preferences: z
      .object({
        ec2RecommendationsPreferences: z
          .object({
            enabled: z.boolean().optional(),
            tenancy: z.enum(["DEDICATED", "SHARED"]).optional(),
            preferredRegion: z.string().optional(),
            excludedInstanceTypes: z.array(z.string()).optional(),
          })
          .optional(),
      })
      .optional(),
  }),
  StartImportTask: z.object({
    clientRequestToken: z.string().min(1).max(100).optional(),
    name: z.string().min(1).max(255).describe("A descriptive name for this import request."),
    importUrl: z.string().min(1).max(4000).describe("S3 URL of the import file."),
  }),
  StopContinuousExport: z.object({
    exportId: z.string().max(200).describe("The unique ID assigned to this export."),
  }),
  StopDataCollectionByAgentIds: z.object({
    agentIds: z.array(z.string().min(10).max(20)).min(1),
  }),
  UpdateApplication: z.object({
    configurationId: z.string().max(200).describe("Application to be updated."),
    name: z.string().max(127).optional(),
    description: z.string().max(1000).optional(),
  }),
};

/** Short human description for one operation. */
const DESCRIPTIONS: Record<string, string> = {
  AssociateConfigurationItemsToApplication:
    "Associates one or more configuration items with an application.",
  BatchDeleteImportData: "Deletes one or more import tasks, each identified by their import ID.",
  CreateApplication: "Creates an application with the given name and description.",
  CreateTags: "Creates one or more tags for configuration items.",
  DeleteApplications:
    "Deletes a list of applications and their associations with configuration items.",
  DeleteTags: "Deletes the association between configuration items and one or more tags.",
  DescribeAgents: "Lists agents or collectors as specified by ID or other filters.",
  DescribeConfigurations: "Retrieves attributes for a list of configuration item IDs.",
  DescribeContinuousExports: "Lists continuous exports as specified by ID.",
  DescribeExportConfigurations: "Deprecated: use DescribeExportTasks, instead.",
  DescribeExportTasks: "Retrieves the status of up to 100 export tasks.",
  DescribeImportTasks:
    "Returns an array of import tasks for your account, including status information.",
  DescribeTags: "Retrieves configuration items that have tags matching the given filters.",
  DisassociateConfigurationItemsFromApplication:
    "Disassociates one or more configuration items from an application.",
  ExportConfigurations:
    "Deprecated: use StartExportTask instead. Exports all discovered configuration data.",
  GetDiscoverySummary: "Retrieves a short summary of discovered assets.",
  ListConfigurations: "Retrieves configuration items as specified by configurationType.",
  ListServerNeighbors: "Retrieves servers that are one network hop away from a specified server.",
  StartContinuousExport: "Starts the continuous flow of discovered data into Amazon Athena.",
  StartDataCollectionByAgentIds: "Instructs the specified agents to start collecting data.",
  StartExportTask: "Begins the export of a discovered data report to an Amazon S3 bucket.",
  StartImportTask: "Starts an import task for on-premises environment details.",
  StopContinuousExport: "Stops the continuous flow of discovered data into Amazon Athena.",
  StopDataCollectionByAgentIds: "Instructs the specified agents to stop collecting data.",
  UpdateApplication: "Updates metadata about an application.",
};

const FALLBACK_SCHEMA = z.object({}).describe("Additional operation input parameters.");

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

let sharedClient: DiscoveryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DiscoveryClient {
  if (sharedClient === null) {
    sharedClient = new DiscoveryClient();
  }
  return sharedClient;
}

function buildTool(operationId: string): McpTool {
  const inputSchema = INPUT_SCHEMAS[operationId] ?? FALLBACK_SCHEMA;
  const description = DESCRIPTIONS[operationId] ?? `Calls the ${operationId} operation.`;
  return {
    name: operationId,
    description,
    method: "POST",
    path: operationPath(operationId),
    inputSchema,
    handler: (input: unknown, client?: DiscoveryClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.request(operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map(buildTool);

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
