/**
 * Semantic MCP server for the Amazon AppFlow API (2020-08-23).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AppflowClient,
  type Arn,
  type CancelFlowExecutionsRequest,
  type ConnectorType,
  type CreateConnectorProfileRequest,
  type CreateFlowRequest,
  type DeleteConnectorProfileRequest,
  type DeleteFlowRequest,
  type DescribeConnectorEntityRequest,
  type DescribeConnectorProfilesRequest,
  type DescribeConnectorRequest,
  type DescribeConnectorsRequest,
  type DescribeFlowExecutionRecordsRequest,
  type DescribeFlowRequest,
  type JsonObject,
  type ListConnectorEntitiesRequest,
  type ListConnectorsRequest,
  type ListFlowsRequest,
  type RegisterConnectorRequest,
  type ResetConnectorMetadataCacheRequest,
  type StartFlowRequest,
  type StopFlowRequest,
  type TagResourceRequest,
  type UnregisterConnectorRequest,
  type UpdateConnectorProfileRequest,
  type UpdateConnectorRegistrationRequest,
  type UpdateFlowRequest,
} from "./client";

const connectorTypeSchema = z
  .enum([
    "Salesforce",
    "Singular",
    "Slack",
    "Redshift",
    "S3",
    "Marketo",
    "Googleanalytics",
    "Zendesk",
    "Servicenow",
    "Datadog",
    "Trendmicro",
    "Snowflake",
    "Dynatrace",
    "Infornexus",
    "Amplitude",
    "Veeva",
    "EventBridge",
    "LookoutMetrics",
    "Upsolver",
    "Honeycode",
    "CustomerProfiles",
    "SAPOData",
    "CustomConnector",
    "Pardot",
  ])
  .describe("Connector family, e.g. Salesforce or S3.");

const connectionModeSchema = z
  .enum(["Public", "Private"])
  .describe("Use Private for AWS PrivateLink connectivity.");

const flowNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9][\w!@#.-]+$/)
  .describe("Flow name. Spaces are not allowed; use underscores or hyphens.");

const connectorProfileNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[\w/!@#+=.-]+$/)
  .describe("Connector profile name, unique per account.");

const connectorLabelSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9][\w!@#.-]+$/)
  .describe("Connector registration label, unique per account.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^arn:aws:.*:.*:[0-9]+:.*$/)
  .describe("Amazon Resource Name of the flow, e.g. arn:aws:appflow:us-east-1:123456789012:flow/name.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return, between 1 and 100.");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Connector API version, when the connector supports several.");

const entityNameSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Connector entity name, such as Account or Opportunity.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Idempotency token, honoured for 8 hours.");

const tagsSchema = z
  .record(z.string().max(256))
  .describe("Tags used to organise, track or control access to the flow.");

const jsonObjectSchema = z.record(z.unknown()).describe("Free-form JSON object.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AppflowClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppflowClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AppflowClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: AppflowClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppflowClient {
  if (sharedClient === null) {
    sharedClient = new AppflowClient();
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
    handler: (input: unknown, client?: AppflowClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelFlowExecutions",
    description: "Cancels active runs for a flow, either all of them or specific run IDs.",
    method: "POST",
    path: "/cancel-flow-executions",
    inputSchema: z.object({
      flowName: flowNameSchema,
      executionIds: z
        .array(z.string().min(1).max(256))
        .min(0)
        .max(100)
        .optional()
        .describe("Active run IDs to cancel; omit to cancel every active run of the flow."),
    }),
    handler: (input, client) =>
      client.cancelFlowExecutions(input as CancelFlowExecutionsRequest),
  }),
  defineTool({
    name: "CreateConnectorProfile",
    description: "Creates a connector profile holding credentials and properties for one connector.",
    method: "POST",
    path: "/create-connector-profile",
    inputSchema: z.object({
      connectorProfileName: connectorProfileNameSchema,
      connectorType: connectorTypeSchema,
      connectionMode: connectionModeSchema,
      connectorProfileConfig: jsonObjectSchema.describe(
        "Connector-specific properties and credentials."
      ),
      connectorLabel: connectorLabelSchema.optional(),
      kmsArn: z.string().min(20).max(2048).optional().describe("KMS key ARN used for encryption."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.createConnectorProfile(input as CreateConnectorProfileRequest),
  }),
  defineTool({
    name: "CreateFlow",
    description: "Creates a new flow that transfers data from a source to a destination connector.",
    method: "POST",
    path: "/create-flow",
    inputSchema: z.object({
      flowName: flowNameSchema,
      triggerConfig: jsonObjectSchema.describe("Trigger settings for the flow."),
      sourceFlowConfig: jsonObjectSchema.describe("Source connector configuration."),
      destinationFlowConfigList: z
        .array(jsonObjectSchema)
        .min(1)
        .describe("Destination connector configuration; AppFlow supports one destination."),
      tasks: z.array(jsonObjectSchema).describe("Tasks performed while transferring data."),
      description: z.string().max(2048).optional(),
      kmsArn: z.string().min(20).max(2048).optional(),
      tags: tagsSchema.optional(),
      metadataCatalogConfig: jsonObjectSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createFlow(input as CreateFlowRequest),
  }),
  defineTool({
    name: "DeleteConnectorProfile",
    description: "Deletes an existing connector profile.",
    method: "POST",
    path: "/delete-connector-profile",
    inputSchema: z.object({
      connectorProfileName: connectorProfileNameSchema,
      forceDelete: z
        .boolean()
        .optional()
        .describe("Delete even when the profile is still used by one or more flows."),
    }),
    handler: (input, client) =>
      client.deleteConnectorProfile(input as DeleteConnectorProfileRequest),
  }),
  defineTool({
    name: "DeleteFlow",
    description: "Deletes an existing flow after validating its configuration and status.",
    method: "POST",
    path: "/delete-flow",
    inputSchema: z.object({
      flowName: flowNameSchema,
      forceDelete: z.boolean().optional().describe("Delete even when the flow is still in use."),
    }),
    handler: (input, client) => client.deleteFlow(input as DeleteFlowRequest),
  }),
  defineTool({
    name: "DescribeConnector",
    description: "Describes a custom or Amazon authored connector registered in your account.",
    method: "POST",
    path: "/describe-connector",
    inputSchema: z.object({
      connectorType: connectorTypeSchema,
      connectorLabel: connectorLabelSchema.optional(),
    }),
    handler: (input, client) => client.describeConnector(input as DescribeConnectorRequest),
  }),
  defineTool({
    name: "DescribeConnectorEntity",
    description: "Provides details about the data model of one connector entity.",
    method: "POST",
    path: "/describe-connector-entity",
    inputSchema: z.object({
      connectorEntityName: entityNameSchema,
      connectorType: connectorTypeSchema.optional(),
      connectorProfileName: connectorProfileNameSchema.optional(),
      apiVersion: apiVersionSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeConnectorEntity(input as DescribeConnectorEntityRequest),
  }),
  defineTool({
    name: "DescribeConnectorProfiles",
    description: "Returns connector profile details matching the provided names and types.",
    method: "POST",
    path: "/describe-connector-profiles",
    inputSchema: z.object({
      connectorProfileNames: z
        .array(connectorProfileNameSchema)
        .min(0)
        .max(100)
        .optional(),
      connectorType: connectorTypeSchema.optional(),
      connectorLabel: connectorLabelSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeConnectorProfiles(input as DescribeConnectorProfilesRequest),
  }),
  defineTool({
    name: "DescribeConnectors",
    description: "Describes the connectors vended by Amazon AppFlow for the requested types.",
    method: "POST",
    path: "/describe-connectors",
    inputSchema: z.object({
      connectorTypes: z.array(connectorTypeSchema).min(0).max(100).optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeConnectors(input as DescribeConnectorsRequest),
  }),
  defineTool({
    name: "DescribeFlow",
    description: "Provides a description of the specified flow.",
    method: "POST",
    path: "/describe-flow",
    inputSchema: z.object({ flowName: flowNameSchema }),
    handler: (input, client) => client.describeFlow(input as DescribeFlowRequest),
  }),
  defineTool({
    name: "DescribeFlowExecutionRecords",
    description: "Fetches the execution history of a flow.",
    method: "POST",
    path: "/describe-flow-execution-records",
    inputSchema: z.object({
      flowName: flowNameSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeFlowExecutionRecords(input as DescribeFlowExecutionRecordsRequest),
  }),
  defineTool({
    name: "ListConnectorEntities",
    description: "Returns the connector entities supported by Amazon AppFlow for a connector.",
    method: "POST",
    path: "/list-connector-entities",
    inputSchema: z.object({
      connectorProfileName: connectorProfileNameSchema.optional(),
      connectorType: connectorTypeSchema.optional(),
      entitiesPath: z
        .string()
        .max(256)
        .optional()
        .describe("Parent entity path when the connector supports nested entities."),
      apiVersion: apiVersionSchema.optional(),
      maxResults: z.number().int().min(1).max(10000).optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listConnectorEntities(input as ListConnectorEntitiesRequest),
  }),
  defineTool({
    name: "ListConnectors",
    description: "Returns the custom connectors registered in your AWS account.",
    method: "POST",
    path: "/list-connectors",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listConnectors(input as ListConnectorsRequest),
  }),
  defineTool({
    name: "ListFlows",
    description: "Lists all of the flows associated with your account.",
    method: "POST",
    path: "/list-flows",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listFlows(input as ListFlowsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Retrieves the tags that are associated with a specified flow.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn as Arn),
  }),
  defineTool({
    name: "TagResource",
    description: "Applies a tag to the specified flow.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn as Arn, input as TagResourceRequest),
  }),
  defineTool({
    name: "RegisterConnector",
    description: "Registers a new custom connector backed by a deployed AWS Lambda function.",
    method: "POST",
    path: "/register-connector",
    inputSchema: z.object({
      connectorLabel: connectorLabelSchema.optional(),
      description: z.string().max(1024).optional(),
      connectorProvisioningType: z.enum(["LAMBDA"]).optional(),
      connectorProvisioningConfig: jsonObjectSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.registerConnector(input as RegisterConnectorRequest),
  }),
  defineTool({
    name: "ResetConnectorMetadataCache",
    description: "Resets connector metadata that Amazon AppFlow cached.",
    method: "POST",
    path: "/reset-connector-metadata-cache",
    inputSchema: z.object({
      connectorProfileName: connectorProfileNameSchema.optional(),
      connectorType: connectorTypeSchema.optional(),
      connectorEntityName: entityNameSchema.optional(),
      entitiesPath: z.string().max(256).optional(),
      apiVersion: apiVersionSchema.optional(),
    }),
    handler: (input, client) =>
      client.resetConnectorMetadataCache(input as ResetConnectorMetadataCacheRequest),
  }),
  defineTool({
    name: "StartFlow",
    description: "Activates an existing flow and runs it immediately for on-demand flows.",
    method: "POST",
    path: "/start-flow",
    inputSchema: z.object({ flowName: flowNameSchema, clientToken: clientTokenSchema.optional() }),
    handler: (input, client) => client.startFlow(input as StartFlowRequest),
  }),
  defineTool({
    name: "StopFlow",
    description: "Deactivates an existing flow.",
    method: "POST",
    path: "/stop-flow",
    inputSchema: z.object({ flowName: flowNameSchema }),
    handler: (input, client) => client.stopFlow(input as StopFlowRequest),
  }),
  defineTool({
    name: "UnregisterConnector",
    description: "Unregisters the custom connector matching the provided label.",
    method: "POST",
    path: "/unregister-connector",
    inputSchema: z.object({
      connectorLabel: connectorLabelSchema,
      forceDelete: z
        .boolean()
        .optional()
        .describe("Unregister even when connector profiles still use the connector."),
    }),
    handler: (input, client) => client.unregisterConnector(input as UnregisterConnectorRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes a tag from the specified flow.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).min(0).max(50),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn as Arn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateConnectorProfile",
    description: "Updates a given connector profile associated with your account.",
    method: "POST",
    path: "/update-connector-profile",
    inputSchema: z.object({
      connectorProfileName: connectorProfileNameSchema,
      connectionMode: connectionModeSchema,
      connectorProfileConfig: jsonObjectSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateConnectorProfile(input as UpdateConnectorProfileRequest),
  }),
  defineTool({
    name: "UpdateConnectorRegistration",
    description: "Updates a custom connector that you previously registered.",
    method: "POST",
    path: "/update-connector-registration",
    inputSchema: z.object({
      connectorLabel: connectorLabelSchema,
      description: z.string().max(1024).optional(),
      connectorProvisioningConfig: jsonObjectSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateConnectorRegistration(input as UpdateConnectorRegistrationRequest),
  }),
  defineTool({
    name: "UpdateFlow",
    description: "Updates an existing flow.",
    method: "POST",
    path: "/update-flow",
    inputSchema: z.object({
      flowName: flowNameSchema,
      triggerConfig: jsonObjectSchema,
      sourceFlowConfig: jsonObjectSchema,
      destinationFlowConfigList: z.array(jsonObjectSchema).min(1),
      tasks: z.array(jsonObjectSchema),
      description: z.string().max(2048).optional(),
      metadataCatalogConfig: jsonObjectSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateFlow(input as UpdateFlowRequest),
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
  client?: AppflowClient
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
