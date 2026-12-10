/**
 * Semantic MCP server for the AWS Entity Resolution API (2018-05-10).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  EntityResolutionClient,
  type JsonObject,
  type MatchingWorkflowBody,
  type RecordAttributeMap,
  type TagKey,
  type TagMap,
} from "./client";

const entityNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z_0-9-]+$/)
  .describe("Resource name; letters, digits, underscore and hyphen only.");

const jobIdSchema = z
  .string()
  .regex(/^[a-f0-9]{32}$/)
  .describe("Matching job ID: 32 lowercase hexadecimal characters.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:(aws|aws-us-gov|aws-cn):entityresolution:.*:[0-9]+:(schemamapping|matchingworkflow)\/[a-zA-Z0-9_-]+$/)
  .describe("ARN of a schema mapping or matching workflow resource.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[a-zA-Z_0-9-=+/]*$/)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(25)
  .describe("Maximum number of objects returned per page (1-25).");

const tagMapSchema = z
  .record(z.string(), z.string().max(256))
  .describe("Map of tag key to tag value; at most 200 entries.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .max(200)
  .describe("Tag keys to remove from the resource.");

const inputSourceSchema = z
  .object({
    applyNormalization: z
      .boolean()
      .optional()
      .describe("Normalize the attributes defined in the schema in the input data."),
    inputSourceARN: z.string().min(1).describe("Glue table ARN of the input source table."),
    schemaName: entityNameSchema,
  })
  .describe("One input source of the workflow.");

const outputAttributeSchema = z
  .object({
    hashed: z.boolean().optional().describe("Hash the column values in the output."),
    name: z.string().min(1).max(255).describe("Column to write; must be an input field name."),
  })
  .describe("One column written to the output table.");

const outputSourceSchema = z
  .object({
    KMSArn: z.string().optional().describe("Customer KMS ARN for encryption at rest."),
    applyNormalization: z.boolean().optional().describe("Normalize the output attributes."),
    output: z.array(outputAttributeSchema).max(750).describe("Columns to include in the output."),
    outputS3Path: z
      .string()
      .regex(/^s3:\/\/([^/]+)\/?(.*?([^/]+)\/?)$/)
      .describe("S3 path Entity Resolution writes the output table to."),
  })
  .describe("One output destination of the workflow.");

const ruleSchema = z
  .object({
    matchingKeys: z
      .array(z.string().min(1).max(255))
      .min(1)
      .max(15)
      .describe("Matching keys defined in the schema mapping."),
    ruleName: z.string().min(1).max(255).describe("Name of the matching rule."),
  })
  .describe("One rule of a rule-based matching workflow.");

const resolutionTechniquesSchema = z
  .object({
    resolutionType: z
      .enum(["RULE_MATCHING", "ML_MATCHING"])
      .optional()
      .describe("Matching technique: rule based or machine learning."),
    ruleBasedProperties: z
      .object({
        attributeMatchingModel: z
          .enum(["ONE_TO_ONE", "MANY_TO_MANY"])
          .describe("Whether attribute sub-types may match across columns."),
        rules: z.array(ruleSchema).min(1).max(15).describe("Rules to run."),
      })
      .optional()
      .describe("Rule-based matching configuration."),
  })
  .describe("Resolution type plus optional rule-based properties.");

const incrementalRunConfigSchema = z
  .object({
    incrementalRunType: z.enum(["IMMEDIATE"]).optional().describe("Incremental run mode."),
  })
  .describe("Incremental run configuration.");

const workflowBodySchema = z.object({
  description: z.string().max(255).optional().describe("Description of the workflow."),
  incrementalRunConfig: incrementalRunConfigSchema.optional(),
  inputSourceConfig: z.array(inputSourceSchema).min(1).max(20).describe("Input sources."),
  outputSourceConfig: z.array(outputSourceSchema).min(1).max(1).describe("Output destinations."),
  resolutionTechniques: resolutionTechniquesSchema,
  roleArn: z.string().min(1).describe("IAM role assumed by Entity Resolution."),
});

const recordSchema = z
  .record(z.string(), z.string().max(255))
  .describe("Record attribute map: attribute name to value.");

const schemaInputAttributeSchema = z
  .object({
    fieldName: z.string().min(1).max(255).describe("Column name in the source table."),
    groupName: z
      .string()
      .max(255)
      .optional()
      .describe("Combine several columns into one unified attribute value."),
    matchKey: z
      .string()
      .max(255)
      .optional()
      .describe("Group multiple input attributes into one matching group."),
    type: z
      .enum([
        "NAME",
        "NAME_FIRST",
        "NAME_MIDDLE",
        "NAME_LAST",
        "ADDRESS",
        "ADDRESS_STREET1",
        "ADDRESS_STREET2",
        "ADDRESS_STREET3",
        "ADDRESS_CITY",
        "ADDRESS_STATE",
        "ADDRESS_COUNTRY",
        "ADDRESS_POSTALCODE",
        "PHONE",
        "PHONE_NUMBER",
        "PHONE_COUNTRYCODE",
        "EMAIL_ADDRESS",
        "UNIQUE_ID",
        "DATE",
        "STRING",
      ])
      .describe("Attribute type used for matching."),
  })
  .describe("One mapped input field of a schema mapping.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EntityResolutionClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EntityResolutionClient) => Promise<unknown>;
}

let sharedClient: EntityResolutionClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EntityResolutionClient {
  if (sharedClient === null) {
    sharedClient = new EntityResolutionClient();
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
    handler: (input: unknown, client?: EntityResolutionClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateMatchingWorkflow",
    description: "Creates a matching workflow storing the configuration of the job to run.",
    method: "POST",
    path: "/matchingworkflows",
    inputSchema: workflowBodySchema.extend({
      tags: tagMapSchema.optional(),
      workflowName: entityNameSchema,
    }),
    handler: (input, client) => client.createMatchingWorkflow(input),
  }),
  defineTool({
    name: "ListMatchingWorkflows",
    description: "Returns a list of all matching workflows created for an AWS account.",
    method: "GET",
    path: "/matchingworkflows",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listMatchingWorkflows(input),
  }),
  defineTool({
    name: "CreateSchemaMapping",
    description: "Creates a schema mapping describing the input records table.",
    method: "POST",
    path: "/schemas",
    inputSchema: z.object({
      description: z.string().max(255).optional().describe("Description of the schema."),
      mappedInputFields: z
        .array(schemaInputAttributeSchema)
        .min(2)
        .max(25)
        .optional()
        .describe("Columns of the source data table plus matching metadata."),
      schemaName: entityNameSchema,
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createSchemaMapping(input),
  }),
  defineTool({
    name: "ListSchemaMappings",
    description: "Returns a list of all schema mappings created for an AWS account.",
    method: "GET",
    path: "/schemas",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listSchemaMappings(input),
  }),
  defineTool({
    name: "DeleteMatchingWorkflow",
    description: "Deletes the matching workflow with the given name; succeeds even if absent.",
    method: "DELETE",
    path: "/matchingworkflows/{workflowName}",
    inputSchema: z.object({ workflowName: entityNameSchema }),
    handler: (input, client) => client.deleteMatchingWorkflow(input),
  }),
  defineTool({
    name: "GetMatchingWorkflow",
    description: "Returns the matching workflow with the given name, if it exists.",
    method: "GET",
    path: "/matchingworkflows/{workflowName}",
    inputSchema: z.object({ workflowName: entityNameSchema }),
    handler: (input, client) => client.getMatchingWorkflow(input),
  }),
  defineTool({
    name: "UpdateMatchingWorkflow",
    description: "Updates an existing matching workflow; the workflow must already exist.",
    method: "PUT",
    path: "/matchingworkflows/{workflowName}",
    inputSchema: workflowBodySchema.extend({ workflowName: entityNameSchema }),
    handler: (input, client) => client.updateMatchingWorkflow(input),
  }),
  defineTool({
    name: "DeleteSchemaMapping",
    description: "Deletes the schema mapping with the given name; succeeds even if absent.",
    method: "DELETE",
    path: "/schemas/{schemaName}",
    inputSchema: z.object({ schemaName: entityNameSchema }),
    handler: (input, client) => client.deleteSchemaMapping(input),
  }),
  defineTool({
    name: "GetSchemaMapping",
    description: "Returns the schema mapping of the given name.",
    method: "GET",
    path: "/schemas/{schemaName}",
    inputSchema: z.object({ schemaName: entityNameSchema }),
    handler: (input, client) => client.getSchemaMapping(input),
  }),
  defineTool({
    name: "GetMatchId",
    description: "Returns the match ID of a record if the record has been processed.",
    method: "POST",
    path: "/matchingworkflows/{workflowName}/matches",
    inputSchema: z.object({ workflowName: entityNameSchema, record: recordSchema }),
    handler: (input, client) => client.getMatchId(input),
  }),
  defineTool({
    name: "GetMatchingJob",
    description: "Gets the status, metrics and errors associated with one matching job.",
    method: "GET",
    path: "/matchingworkflows/{workflowName}/jobs/{jobId}",
    inputSchema: z.object({ jobId: jobIdSchema, workflowName: entityNameSchema }),
    handler: (input, client) => client.getMatchingJob(input),
  }),
  defineTool({
    name: "ListMatchingJobs",
    description: "Lists all matching jobs for a given workflow.",
    method: "GET",
    path: "/matchingworkflows/{workflowName}/jobs",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      workflowName: entityNameSchema,
    }),
    handler: (input, client) => client.listMatchingJobs(input),
  }),
  defineTool({
    name: "StartMatchingJob",
    description: "Starts the matching job of a workflow that has already been created.",
    method: "POST",
    path: "/matchingworkflows/{workflowName}/jobs",
    inputSchema: z.object({ workflowName: entityNameSchema }),
    handler: (input, client) => client.startMatchingJob(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Displays the tags associated with an Entity Resolution resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags to the specified Entity Resolution resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input: { resourceArn: string; tags: TagMap }, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified Entity Resolution resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeysSchema }),
    handler: (input: { resourceArn: string; tagKeys: TagKey[] }, client) =>
      client.untagResource(input),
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
  client?: EntityResolutionClient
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

/** Workflow body accepted by create and update tools. */
export type WorkflowBody = MatchingWorkflowBody;
/** Record attribute map accepted by the GetMatchId tool. */
export type MatchRecord = RecordAttributeMap;
