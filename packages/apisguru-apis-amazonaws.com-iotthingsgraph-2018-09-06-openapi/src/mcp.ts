/**
 * Semantic MCP server for AWS IoT Things Graph (2018-09-06).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SERVICE_TARGET_PREFIX,
  ThingsGraphClient,
  type AssociateEntityToThingInput,
  type CreateFlowTemplateInput,
  type CreateSystemInstanceInput,
  type CreateSystemTemplateInput,
  type DeleteFlowTemplateInput,
  type DeleteSystemInstanceInput,
  type DeleteSystemTemplateInput,
  type DeploySystemInstanceInput,
  type DeprecateFlowTemplateInput,
  type DeprecateSystemTemplateInput,
  type DescribeNamespaceInput,
  type DissociateEntityFromThingInput,
  type GetEntitiesInput,
  type GetFlowTemplateInput,
  type GetFlowTemplateRevisionsInput,
  type GetSystemInstanceInput,
  type GetSystemTemplateInput,
  type GetSystemTemplateRevisionsInput,
  type GetUploadStatusInput,
  type JsonObject,
  type ListFlowExecutionMessagesInput,
  type ListTagsForResourceInput,
  type SearchEntitiesInput,
  type SearchFlowExecutionsInput,
  type SearchFlowTemplatesInput,
  type SearchSystemInstancesInput,
  type SearchSystemTemplatesInput,
  type SearchThingsInput,
  type TagResourceInput,
  type UndeploySystemInstanceInput,
  type UntagResourceInput,
  type UpdateFlowTemplateInput,
  type UpdateSystemTemplateInput,
  type UploadEntityDefinitionsInput,
} from "./client";

const urnPattern =
  /^urn:tdm:(([a-z]{2}-(gov-)?[a-z]{4,9}-[0-9]{1,3}\/[0-9]+\/)*[A-Za-z0-9_]+(\/[A-Za-z0-9_]+)*):([A-Za-z]*):([A-Za-z0-9_]+(\/[A-Za-z0-9_]+)*)$/;

const urnSchema = z
  .string()
  .min(1)
  .max(160)
  .regex(urnPattern)
  .describe(
    "Things Graph entity URN, e.g. urn:tdm:us-east-1/123456789012/default:device:LightBulb."
  );

const thingNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9:_-]+$/)
  .describe("Name of an AWS IoT thing.");

const versionSchema = z
  .number()
  .int()
  .min(1)
  .describe("Namespace version number; defaults to the latest version.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(250)
  .describe("Maximum number of results to return in the response (1-250).");

const timestampSchema = z
  .string()
  .describe("ISO-8601 timestamp, e.g. 2018-09-06T00:00:00.000Z.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN) of the Things Graph resource.");

const namespaceNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe('Name of the user namespace; use "aws" for the public namespace.');

const entityTypeSchema = z
  .enum([
    "DEVICE",
    "SERVICE",
    "DEVICE_MODEL",
    "CAPABILITY",
    "STATE",
    "ACTION",
    "EVENT",
    "PROPERTY",
    "MAPPING",
    "ENUM",
  ])
  .describe("Kind of Things Graph entity.");

const definitionDocumentSchema = z
  .object({
    language: z.enum(["GRAPHQL"]).describe("Definition language; GRAPHQL is the only value."),
    text: z.string().max(1048576).describe("GraphQL text that defines the entity."),
  })
  .describe("A document that defines an entity.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("Name of the tag, 1 to 128 Unicode characters."),
    value: z.string().min(1).max(256).describe("Value of the tag, 1 to 256 Unicode characters."),
  })
  .describe("Metadata assigned to a resource as a key-value pair.");

const tagListSchema = z
  .array(tagSchema)
  .min(0)
  .max(50)
  .describe("Metadata, consisting of key-value pairs, used to categorize resources.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Keys of the tags to remove; the associated values are removed too.");

const deploymentTargetSchema = z
  .enum(["GREENGRASS", "CLOUD"])
  .describe("Target type of the deployment.");

const metricsConfigurationSchema = z
  .object({
    cloudMetricEnabled: z
      .boolean()
      .optional()
      .describe("Whether cloud metrics are collected for the deployment."),
    metricRuleRoleArn: z
      .string()
      .min(20)
      .max(2048)
      .optional()
      .describe("ARN of the role used to collect cloud metrics."),
  })
  .describe("Whether cloud metrics are collected and, if so, what role is used.");

const uploadIdSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("Identifier of an entity definitions upload.");

const flowExecutionIdSchema = z.string().min(1).describe("Identifier of a flow execution.");

const entityFilterSchema = z
  .object({
    name: z
      .enum(["NAME", "NAMESPACE", "SEMANTIC_TYPE_PATH", "REFERENCED_ENTITY_ID"])
      .optional()
      .describe("Name of the entity search filter field."),
    value: z
      .array(z.string())
      .optional()
      .describe("Values for the filter field; multiple values are ANDed."),
  })
  .describe("A filter applied to an entity search; multiple filters are ORed.");

const systemInstanceFilterSchema = z
  .object({
    name: z
      .enum(["SYSTEM_TEMPLATE_ID", "STATUS", "GREENGRASS_GROUP_NAME"])
      .optional()
      .describe("Name of the system instance search filter field."),
    value: z
      .array(z.string())
      .optional()
      .describe("Values for the filter field; multiple values are ANDed."),
  })
  .describe("A filter applied to a system instance search.");

const flowTemplateFilterSchema = z
  .object({
    name: z.enum(["DEVICE_MODEL_ID"]).describe("The only valid flow template filter."),
    value: z.array(z.string()).min(1).describe("Device model URNs the workflow must reference."),
  })
  .describe("A filter applied to a workflow search.");

const systemTemplateFilterSchema = z
  .object({
    name: z.enum(["FLOW_TEMPLATE_ID"]).describe("The only valid system template filter."),
    value: z.array(z.string()).min(1).describe("Workflow URNs the system must reference."),
  })
  .describe("A filter applied to a system search.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ThingsGraphClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ThingsGraphClient) => Promise<unknown>;
}

let sharedClient: ThingsGraphClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ThingsGraphClient {
  if (sharedClient === null) {
    sharedClient = new ThingsGraphClient();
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
    handler: (input: unknown, client?: ThingsGraphClient): Promise<unknown> => {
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
    name: "AssociateEntityToThing",
    description: "Associates a device entity with a concrete thing in the user's registry.",
    method: "POST",
    path: targetPath("AssociateEntityToThing"),
    inputSchema: z.object({
      thingName: thingNameSchema,
      entityId: urnSchema,
      namespaceVersion: versionSchema.optional(),
    }),
    handler: (input, client) => client.associateEntityToThing(input as AssociateEntityToThingInput),
  }),
  defineTool({
    name: "CreateFlowTemplate",
    description: "Creates a workflow template in the user's namespace.",
    method: "POST",
    path: targetPath("CreateFlowTemplate"),
    inputSchema: z.object({
      definition: definitionDocumentSchema,
      compatibleNamespaceVersion: versionSchema.optional(),
    }),
    handler: (input, client) => client.createFlowTemplate(input as CreateFlowTemplateInput),
  }),
  defineTool({
    name: "CreateSystemInstance",
    description: "Creates a system instance and prepares its deployment resources.",
    method: "POST",
    path: targetPath("CreateSystemInstance"),
    inputSchema: z.object({
      definition: definitionDocumentSchema,
      target: deploymentTargetSchema,
      tags: tagListSchema.optional(),
      greengrassGroupName: z
        .string()
        .optional()
        .describe("Greengrass group used when the target is GREENGRASS."),
      s3BucketName: z
        .string()
        .optional()
        .describe("S3 bucket that stores the deployment resource file."),
      metricsConfiguration: metricsConfigurationSchema.optional(),
      flowActionsRoleArn: z
        .string()
        .min(20)
        .max(2048)
        .optional()
        .describe("IAM role assumed by Things Graph when executing flows in the cloud."),
    }),
    handler: (input, client) => client.createSystemInstance(input as CreateSystemInstanceInput),
  }),
  defineTool({
    name: "CreateSystemTemplate",
    description: "Creates a system validated against the user's namespace.",
    method: "POST",
    path: targetPath("CreateSystemTemplate"),
    inputSchema: z.object({
      definition: definitionDocumentSchema,
      compatibleNamespaceVersion: versionSchema.optional(),
    }),
    handler: (input, client) => client.createSystemTemplate(input as CreateSystemTemplateInput),
  }),
  defineTool({
    name: "DeleteFlowTemplate",
    description: "Deletes a workflow; deployments containing it keep running from a snapshot.",
    method: "POST",
    path: targetPath("DeleteFlowTemplate"),
    inputSchema: z.object({ id: urnSchema }),
    handler: (input, client) => client.deleteFlowTemplate(input as DeleteFlowTemplateInput),
  }),
  defineTool({
    name: "DeleteNamespace",
    description: "Deletes the specified namespace and every entity inside it.",
    method: "POST",
    path: targetPath("DeleteNamespace"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.deleteNamespace({}),
  }),
  defineTool({
    name: "DeleteSystemInstance",
    description: "Deletes a system instance that has never been deployed or was undeployed.",
    method: "POST",
    path: targetPath("DeleteSystemInstance"),
    inputSchema: z.object({ id: urnSchema.optional() }),
    handler: (input, client) => client.deleteSystemInstance(input as DeleteSystemInstanceInput),
  }),
  defineTool({
    name: "DeleteSystemTemplate",
    description: "Deletes a system; existing deployments keep running from a snapshot.",
    method: "POST",
    path: targetPath("DeleteSystemTemplate"),
    inputSchema: z.object({ id: urnSchema }),
    handler: (input, client) => client.deleteSystemTemplate(input as DeleteSystemTemplateInput),
  }),
  defineTool({
    name: "DeploySystemInstance",
    description: "Deploys a system instance to the target chosen when it was created.",
    method: "POST",
    path: targetPath("DeploySystemInstance"),
    inputSchema: z.object({ id: urnSchema.optional() }),
    handler: (input, client) => client.deploySystemInstance(input as DeploySystemInstanceInput),
  }),
  defineTool({
    name: "DeprecateFlowTemplate",
    description: "Deprecates a workflow, marking it for deletion.",
    method: "POST",
    path: targetPath("DeprecateFlowTemplate"),
    inputSchema: z.object({ id: urnSchema }),
    handler: (input, client) => client.deprecateFlowTemplate(input as DeprecateFlowTemplateInput),
  }),
  defineTool({
    name: "DeprecateSystemTemplate",
    description: "Deprecates a system.",
    method: "POST",
    path: targetPath("DeprecateSystemTemplate"),
    inputSchema: z.object({ id: urnSchema }),
    handler: (input, client) =>
      client.deprecateSystemTemplate(input as DeprecateSystemTemplateInput),
  }),
  defineTool({
    name: "DescribeNamespace",
    description:
      "Describes the latest version of the user's namespace and the public one it tracks.",
    method: "POST",
    path: targetPath("DescribeNamespace"),
    inputSchema: z.object({ namespaceName: namespaceNameSchema.optional() }),
    handler: (input, client) => client.describeNamespace(input as DescribeNamespaceInput),
  }),
  defineTool({
    name: "DissociateEntityFromThing",
    description: "Dissociates a device entity from a concrete thing.",
    method: "POST",
    path: targetPath("DissociateEntityFromThing"),
    inputSchema: z.object({ thingName: thingNameSchema, entityType: entityTypeSchema }),
    handler: (input, client) =>
      client.dissociateEntityFromThing(input as DissociateEntityFromThingInput),
  }),
  defineTool({
    name: "GetEntities",
    description: "Gets definitions of the specified entities from the user's namespace.",
    method: "POST",
    path: targetPath("GetEntities"),
    inputSchema: z.object({
      ids: z.array(urnSchema).min(0).max(25).describe("Entity URNs to fetch."),
      namespaceVersion: versionSchema.optional(),
    }),
    handler: (input, client) => client.getEntities(input as GetEntitiesInput),
  }),
  defineTool({
    name: "GetFlowTemplate",
    description: "Gets the latest definition document and summary for a workflow.",
    method: "POST",
    path: targetPath("GetFlowTemplate"),
    inputSchema: z.object({
      id: urnSchema,
      revisionNumber: versionSchema.optional(),
    }),
    handler: (input, client) => client.getFlowTemplate(input as GetFlowTemplateInput),
  }),
  defineTool({
    name: "GetFlowTemplateRevisions",
    description: "Gets revisions of the specified workflow, at most the last 100.",
    method: "POST",
    path: targetPath("GetFlowTemplateRevisions"),
    inputSchema: z.object({
      id: urnSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getFlowTemplateRevisions(input as GetFlowTemplateRevisionsInput),
  }),
  defineTool({
    name: "GetNamespaceDeletionStatus",
    description: "Gets the status of a namespace deletion task.",
    method: "POST",
    path: targetPath("GetNamespaceDeletionStatus"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.getNamespaceDeletionStatus({}),
  }),
  defineTool({
    name: "GetSystemInstance",
    description: "Gets a system instance and its deployment description.",
    method: "POST",
    path: targetPath("GetSystemInstance"),
    inputSchema: z.object({ id: urnSchema }),
    handler: (input, client) => client.getSystemInstance(input as GetSystemInstanceInput),
  }),
  defineTool({
    name: "GetSystemTemplate",
    description: "Gets a system definition document and summary.",
    method: "POST",
    path: targetPath("GetSystemTemplate"),
    inputSchema: z.object({
      id: urnSchema,
      revisionNumber: versionSchema.optional(),
    }),
    handler: (input, client) => client.getSystemTemplate(input as GetSystemTemplateInput),
  }),
  defineTool({
    name: "GetSystemTemplateRevisions",
    description: "Gets revisions made to the specified system template.",
    method: "POST",
    path: targetPath("GetSystemTemplateRevisions"),
    inputSchema: z.object({
      id: urnSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getSystemTemplateRevisions(input as GetSystemTemplateRevisionsInput),
  }),
  defineTool({
    name: "GetUploadStatus",
    description: "Gets the status of the specified entity definitions upload.",
    method: "POST",
    path: targetPath("GetUploadStatus"),
    inputSchema: z.object({ uploadId: uploadIdSchema }),
    handler: (input, client) => client.getUploadStatus(input as GetUploadStatusInput),
  }),
  defineTool({
    name: "ListFlowExecutionMessages",
    description: "Lists the events recorded for a flow execution.",
    method: "POST",
    path: targetPath("ListFlowExecutionMessages"),
    inputSchema: z.object({
      flowExecutionId: flowExecutionIdSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.listFlowExecutionMessages(input as ListFlowExecutionMessagesInput),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags on a Things Graph resource.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceInput),
  }),
  defineTool({
    name: "SearchEntities",
    description: "Searches for entities of the specified types in the tracked namespaces.",
    method: "POST",
    path: targetPath("SearchEntities"),
    inputSchema: z.object({
      entityTypes: z.array(entityTypeSchema).min(1).describe("Entity types to search for."),
      filters: z.array(entityFilterSchema).optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      namespaceVersion: versionSchema.optional(),
    }),
    handler: (input, client) => client.searchEntities(input as SearchEntitiesInput),
  }),
  defineTool({
    name: "SearchFlowExecutions",
    description: "Searches for workflow execution instances of a system instance.",
    method: "POST",
    path: targetPath("SearchFlowExecutions"),
    inputSchema: z.object({
      systemInstanceId: urnSchema,
      flowExecutionId: flowExecutionIdSchema.optional(),
      startTime: timestampSchema.optional(),
      endTime: timestampSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.searchFlowExecutions(input as SearchFlowExecutionsInput),
  }),
  defineTool({
    name: "SearchFlowTemplates",
    description: "Searches for summary information about workflows.",
    method: "POST",
    path: targetPath("SearchFlowTemplates"),
    inputSchema: z.object({
      filters: z.array(flowTemplateFilterSchema).optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.searchFlowTemplates(input as SearchFlowTemplatesInput),
  }),
  defineTool({
    name: "SearchSystemInstances",
    description: "Searches for system instances in the user's account.",
    method: "POST",
    path: targetPath("SearchSystemInstances"),
    inputSchema: z.object({
      filters: z.array(systemInstanceFilterSchema).optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.searchSystemInstances(input as SearchSystemInstancesInput),
  }),
  defineTool({
    name: "SearchSystemTemplates",
    description: "Searches for summary information about systems in the user's account.",
    method: "POST",
    path: targetPath("SearchSystemTemplates"),
    inputSchema: z.object({
      filters: z.array(systemTemplateFilterSchema).optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.searchSystemTemplates(input as SearchSystemTemplatesInput),
  }),
  defineTool({
    name: "SearchThings",
    description: "Searches for things associated with the specified entity.",
    method: "POST",
    path: targetPath("SearchThings"),
    inputSchema: z.object({
      entityId: urnSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      namespaceVersion: versionSchema.optional(),
    }),
    handler: (input, client) => client.searchThings(input as SearchThingsInput),
  }),
  defineTool({
    name: "TagResource",
    description: "Creates a tag for the specified resource.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tags: tagListSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceInput),
  }),
  defineTool({
    name: "UndeploySystemInstance",
    description: "Removes a system instance from its target.",
    method: "POST",
    path: targetPath("UndeploySystemInstance"),
    inputSchema: z.object({ id: urnSchema.optional() }),
    handler: (input, client) =>
      client.undeploySystemInstance(input as UndeploySystemInstanceInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes a tag from the specified resource.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: tagKeyListSchema,
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceInput),
  }),
  defineTool({
    name: "UpdateFlowTemplate",
    description: "Updates the specified workflow; deployed systems see it on redeploy.",
    method: "POST",
    path: targetPath("UpdateFlowTemplate"),
    inputSchema: z.object({
      id: urnSchema,
      definition: definitionDocumentSchema,
      compatibleNamespaceVersion: versionSchema.optional(),
    }),
    handler: (input, client) => client.updateFlowTemplate(input as UpdateFlowTemplateInput),
  }),
  defineTool({
    name: "UpdateSystemTemplate",
    description: "Updates the specified system; deployments see it on redeploy.",
    method: "POST",
    path: targetPath("UpdateSystemTemplate"),
    inputSchema: z.object({
      id: urnSchema,
      definition: definitionDocumentSchema,
      compatibleNamespaceVersion: versionSchema.optional(),
    }),
    handler: (input, client) => client.updateSystemTemplate(input as UpdateSystemTemplateInput),
  }),
  defineTool({
    name: "UploadEntityDefinitions",
    description: "Asynchronously uploads entity definitions to the user's namespace.",
    method: "POST",
    path: targetPath("UploadEntityDefinitions"),
    inputSchema: z.object({
      document: definitionDocumentSchema.optional(),
      syncWithPublicNamespace: z
        .boolean()
        .optional()
        .describe("Synchronize with the latest public namespace version."),
      deprecateExistingEntities: z
        .boolean()
        .optional()
        .describe("Deprecate every entity in the latest version before uploading."),
    }),
    handler: (input, client) =>
      client.uploadEntityDefinitions(input as UploadEntityDefinitionsInput),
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
  client?: ThingsGraphClient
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

// Every tool handler is wrapped so hostile input is bounded and cleaned before
// the Zod schema runs: prototype-polluting keys are refused, and the
// node/depth/string budget caps the work an oversized or deeply nested payload
// can cause, so a schema can never be used as a denial-of-service amplifier.
for (let index = 0; index < MCP_TOOLS.length; index += 1) {
  const tool = MCP_TOOLS[index];
  if (tool === undefined) {
    continue;
  }
  const inner = tool.handler;
  MCP_TOOLS[index] = {
    ...tool,
    handler: (input: unknown, client?: ThingsGraphClient): Promise<unknown> => {
      assertInputBudget(input);
      return inner(sanitizeJsonValue(input), client);
    },
  };
}
import { assertInputBudget, sanitizeJsonValue } from "./hardening";

// Every tool handler is wrapped so hostile input is bounded and cleaned before
// the Zod schema runs: prototype-polluting keys are refused, and the
// node/depth/string budget caps the work an oversized or deeply nested payload
// can cause, so a schema can never be used as a denial-of-service amplifier.
// The wrapper is async so a refusal always surfaces as a rejected promise.
for (let index = 0; index < MCP_TOOLS.length; index += 1) {
  const tool = MCP_TOOLS[index];
  if (tool === undefined) {
    continue;
  }
  const inner = tool.handler;
  MCP_TOOLS[index] = {
    ...tool,
    handler: async (input: unknown, client?: ThingsGraphClient): Promise<unknown> => {
      assertInputBudget(input);
      return inner(sanitizeJsonValue(input), client);
    },
  };
}
