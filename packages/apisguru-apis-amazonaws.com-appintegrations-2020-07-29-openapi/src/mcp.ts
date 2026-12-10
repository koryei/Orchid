/**
 * Semantic MCP server for the Amazon AppIntegrations Service API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AppIntegrationsClient,
  type CreateDataIntegrationRequest,
  type CreateEventIntegrationRequest,
  type JsonObject,
  type TagResourceRequest,
  type UpdateDataIntegrationRequest,
  type UpdateEventIntegrationRequest,
} from "./client";

const identifierSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/\S/, "must contain a non-whitespace character")
  .describe("A unique identifier for the DataIntegration.");

const eventIntegrationNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9/._-]+$/, "must match ^[a-zA-Z0-9/._-]+$")
  .describe("The name of the event integration.");

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:aws:/, "must be an Amazon Resource Name")
  .describe("The Amazon Resource Name (ARN) of the resource.");

const tagMapSchema = z
  .record(z.string().max(256))
  .refine((value) => Object.keys(value).length >= 1, "at least one tag is required")
  .refine((value) => Object.keys(value).length <= 200, "at most 200 tags are allowed")
  .describe('Tags such as { "key1": "value1", "key2": "value2" }.');

const paginationShape = {
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("The maximum number of results to return per page."),
  nextToken: z
    .string()
    .min(1)
    .max(1000)
    .optional()
    .describe("The token for the next set of results."),
};

const scheduleConfigSchema = z
  .object({
    FirstExecutionFrom: z
      .string()
      .min(1)
      .max(255)
      .optional()
      .describe("The start date for objects to import in the first flow run."),
    Object: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[a-zA-Z0-9/._-]+$/)
      .optional()
      .describe("The name of the object to pull from the data source."),
    ScheduleExpression: z
      .string()
      .min(1)
      .max(255)
      .describe("How often the data should be pulled from the data source."),
  })
  .describe("The name of the data and how often it should be pulled from the source.");

const fileConfigurationSchema = z
  .object({
    Folders: z
      .array(z.string().min(1).max(200))
      .min(1)
      .max(10)
      .describe("Identifiers for the source folders to pull all files from recursively."),
    Filters: z
      .record(z.array(z.string().min(1).max(255)).min(1).max(2048))
      .optional()
      .describe("Restrictions for what files should be pulled from the source."),
  })
  .describe("The configuration for what files should be pulled from the source.");

const objectConfigurationSchema = z
  .record(z.record(z.array(z.string().min(1).max(255)).min(1).max(2048)))
  .describe("The configuration for what data should be pulled from the source.");

const eventFilterSchema = z
  .object({
    Source: z
      .string()
      .min(1)
      .max(256)
      .regex(/^aws\.partner\/.*$/, "must match ^aws.partner/.*$")
      .describe("The source of the events."),
  })
  .describe("The event filter.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("A unique, case-sensitive idempotency token.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AppIntegrationsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppIntegrationsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: AppIntegrationsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: AppIntegrationsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppIntegrationsClient {
  if (sharedClient === null) {
    sharedClient = new AppIntegrationsClient();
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
    handler: (input: unknown, client?: AppIntegrationsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "createDataIntegration",
    description: "Creates and persists a DataIntegration resource.",
    method: "POST",
    path: "/dataIntegrations",
    inputSchema: z.object({
      Name: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9/._-]+$/)
        .describe("The name of the DataIntegration."),
      Description: z.string().min(1).max(1000).optional().describe("A description of the DataIntegration."),
      KmsKey: z.string().min(1).max(255).describe("The KMS key for the DataIntegration."),
      SourceURI: z.string().min(1).max(1000).describe("The URI of the data source."),
      ScheduleConfig: scheduleConfigSchema,
      Tags: tagMapSchema.optional(),
      ClientToken: clientTokenSchema,
      FileConfiguration: fileConfigurationSchema.optional(),
      ObjectConfiguration: objectConfigurationSchema.optional(),
    }),
    handler: (input, client) =>
      client.createDataIntegration(input as CreateDataIntegrationRequest),
  }),
  defineTool({
    name: "listDataIntegrations",
    description: "Returns a paginated list of DataIntegrations in the account.",
    method: "GET",
    path: "/dataIntegrations",
    inputSchema: z.object({ ...paginationShape }),
    handler: (input, client) =>
      client.listDataIntegrations({
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "createEventIntegration",
    description:
      "Creates an EventIntegration referencing an EventBridge bus and a partner event source.",
    method: "POST",
    path: "/eventIntegrations",
    inputSchema: z.object({
      Name: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9/._-]+$/)
        .describe("The name of the event integration."),
      Description: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("The description of the event integration."),
      EventFilter: eventFilterSchema,
      EventBridgeBus: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9/._-]+$/)
        .describe("The EventBridge bus."),
      ClientToken: clientTokenSchema,
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) =>
      client.createEventIntegration(input as CreateEventIntegrationRequest),
  }),
  defineTool({
    name: "listEventIntegrations",
    description: "Returns a paginated list of event integrations in the account.",
    method: "GET",
    path: "/eventIntegrations",
    inputSchema: z.object({ ...paginationShape }),
    handler: (input, client) =>
      client.listEventIntegrations({
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "deleteDataIntegration",
    description:
      "Deletes the DataIntegration. Only DataIntegrations without associations can be deleted.",
    method: "DELETE",
    path: "/dataIntegrations/{Identifier}",
    inputSchema: z.object({ Identifier: identifierSchema }),
    handler: (input, client) => client.deleteDataIntegration(input.Identifier),
  }),
  defineTool({
    name: "getDataIntegration",
    description: "Returns information about the DataIntegration.",
    method: "GET",
    path: "/dataIntegrations/{Identifier}",
    inputSchema: z.object({ Identifier: identifierSchema }),
    handler: (input, client) => client.getDataIntegration(input.Identifier),
  }),
  defineTool({
    name: "updateDataIntegration",
    description: "Updates the description of a DataIntegration.",
    method: "PATCH",
    path: "/dataIntegrations/{Identifier}",
    inputSchema: z.object({
      Identifier: identifierSchema,
      Name: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9/._-]+$/)
        .optional()
        .describe("The name of the DataIntegration."),
      Description: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("A description of the DataIntegration."),
    }),
    handler: (input, client) => {
      const body: UpdateDataIntegrationRequest = {
        Name: input.Name,
        Description: input.Description,
      };
      return client.updateDataIntegration(input.Identifier, body);
    },
  }),
  defineTool({
    name: "deleteEventIntegration",
    description: "Deletes the specified existing event integration.",
    method: "DELETE",
    path: "/eventIntegrations/{Name}",
    inputSchema: z.object({ Name: eventIntegrationNameSchema }),
    handler: (input, client) => client.deleteEventIntegration(input.Name),
  }),
  defineTool({
    name: "getEventIntegration",
    description: "Returns information about the event integration.",
    method: "GET",
    path: "/eventIntegrations/{Name}",
    inputSchema: z.object({ Name: eventIntegrationNameSchema }),
    handler: (input, client) => client.getEventIntegration(input.Name),
  }),
  defineTool({
    name: "updateEventIntegration",
    description: "Updates the description of an event integration.",
    method: "PATCH",
    path: "/eventIntegrations/{Name}",
    inputSchema: z.object({
      Name: eventIntegrationNameSchema,
      Description: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("The description of the event integration."),
    }),
    handler: (input, client) => {
      const body: UpdateEventIntegrationRequest = { Description: input.Description };
      return client.updateEventIntegration(input.Name, body);
    },
  }),
  defineTool({
    name: "listDataIntegrationAssociations",
    description: "Returns a paginated list of DataIntegration associations in the account.",
    method: "GET",
    path: "/dataIntegrations/{Identifier}/associations",
    inputSchema: z.object({ Identifier: identifierSchema, ...paginationShape }),
    handler: (input, client) =>
      client.listDataIntegrationAssociations(input.Identifier, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "listEventIntegrationAssociations",
    description: "Returns a paginated list of event integration associations in the account.",
    method: "GET",
    path: "/eventIntegrations/{Name}/associations",
    inputSchema: z.object({ Name: eventIntegrationNameSchema, ...paginationShape }),
    handler: (input, client) =>
      client.listEventIntegrationAssociations(input.Name, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "listTagsForResource",
    description: "Lists the tags for the specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "tagResource",
    description: "Adds the specified tags to the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagMapSchema }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { tags: input.tags } as TagResourceRequest),
  }),
  defineTool({
    name: "untagResource",
    description: "Removes the specified tags from the specified resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z
        .array(
          z
            .string()
            .min(1)
            .max(128)
            .regex(/^(?!aws:)[a-zA-Z+-=._:/]+$/, "must match ^(?!aws:)[a-zA-Z+-=._:/]+$")
        )
        .min(1)
        .max(200)
        .describe("The tag keys."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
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
  client?: AppIntegrationsClient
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
