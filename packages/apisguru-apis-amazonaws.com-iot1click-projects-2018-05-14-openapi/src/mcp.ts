/**
 * Semantic MCP server for the AWS IoT 1-Click Projects API (2018-05-14).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { Iot1ClickProjectsClient, type JsonObject } from "./client";

const projectNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[0-9A-Za-z_-]+$/)
  .describe("The name of the project.");

const placementNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the placement inside the project.");

const deviceTemplateNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The device template name defined by the project's placement template.");

const deviceIdSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("The ID of the physical device; a mandatory 4 character prefix is required.");

const attributeMapSchema = z
  .record(z.string().max(800))
  .describe("User-defined key/value pairs providing contextual data for a placement.");

const tagMapSchema = z
  .record(z.string().max(256))
  .refine(
    (value) => {
      const size = Object.keys(value).length;
      return size >= 1 && size <= 50;
    },
    { message: "tags must contain between 1 and 50 entries" }
  )
  .describe("Metadata key/value pairs attached to a project or resource (1 to 50 entries).");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^(?!aws:)[a-zA-Z+-=._:/]+$/)
  .describe("A tag key; keys starting with the reserved prefix 'aws:' are rejected.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws:iot1click:[A-Za-z0-9_/.-]{0,63}:\d+:projects\/[0-9A-Za-z_-]{1,128}$/)
  .describe(
    "The ARN of the project resource, e.g. arn:aws:iot1click:us-east-1:123456789012:projects/my-project."
  );

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("The token to retrieve the next set of results.")
  .optional();

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(250)
  .describe("The maximum number of results to return per request (default 100).")
  .optional();

const deviceTemplateSchema = z
  .object({
    deviceType: z
      .string()
      .max(128)
      .describe('The device type, which currently must be "button".')
      .optional(),
    callbackOverrides: z
      .record(z.string().max(200))
      .describe("Optional Lambda function overrides keyed by callback name.")
      .optional(),
  })
  .describe("An object representing a device for a placement template.");

const placementTemplateSchema = z
  .object({
    defaultAttributes: attributeMapSchema
      .describe("The default attributes applied to all placements using this template.")
      .optional(),
    deviceTemplates: z
      .record(deviceTemplateSchema)
      .describe("Device templates keyed by device template name.")
      .optional(),
  })
  .describe("An object defining the template for a placement.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Iot1ClickProjectsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: Iot1ClickProjectsClient) => Promise<unknown>;
}

let sharedClient: Iot1ClickProjectsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Iot1ClickProjectsClient {
  if (sharedClient === null) {
    sharedClient = new Iot1ClickProjectsClient();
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
    handler: (input: unknown, client?: Iot1ClickProjectsClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateDeviceWithPlacement",
    description: "Associates a physical device with a placement inside a project.",
    method: "PUT",
    path: "/projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}",
    inputSchema: z.object({
      projectName: projectNameSchema,
      placementName: placementNameSchema,
      deviceTemplateName: deviceTemplateNameSchema,
      deviceId: deviceIdSchema,
    }),
    handler: (input, client) => client.associateDeviceWithPlacement(input),
  }),
  defineTool({
    name: "DisassociateDeviceFromPlacement",
    description: "Removes a physical device from a placement.",
    method: "DELETE",
    path: "/projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}",
    inputSchema: z.object({
      projectName: projectNameSchema,
      placementName: placementNameSchema,
      deviceTemplateName: deviceTemplateNameSchema,
    }),
    handler: (input, client) => client.disassociateDeviceFromPlacement(input),
  }),
  defineTool({
    name: "CreatePlacement",
    description: "Creates an empty placement inside a project.",
    method: "POST",
    path: "/projects/{projectName}/placements",
    inputSchema: z.object({
      projectName: projectNameSchema,
      placementName: placementNameSchema,
      attributes: attributeMapSchema.optional(),
    }),
    handler: (input, client) => client.createPlacement(input),
  }),
  defineTool({
    name: "ListPlacements",
    description: "Lists the placements of a project, with optional pagination.",
    method: "GET",
    path: "/projects/{projectName}/placements",
    inputSchema: z.object({
      projectName: projectNameSchema,
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.listPlacements(input),
  }),
  defineTool({
    name: "CreateProject",
    description: "Creates an empty project with a placement template.",
    method: "POST",
    path: "/projects",
    inputSchema: z.object({
      projectName: projectNameSchema,
      description: z
        .string()
        .max(500)
        .describe("An optional description for the project.")
        .optional(),
      placementTemplate: placementTemplateSchema.optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createProject(input),
  }),
  defineTool({
    name: "ListProjects",
    description: "Lists the projects associated with your AWS account and region.",
    method: "GET",
    path: "/projects",
    inputSchema: z.object({
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.listProjects(input),
  }),
  defineTool({
    name: "DeletePlacement",
    description: "Deletes a placement; it must not have any devices associated with it.",
    method: "DELETE",
    path: "/projects/{projectName}/placements/{placementName}",
    inputSchema: z.object({
      projectName: projectNameSchema,
      placementName: placementNameSchema,
    }),
    handler: (input, client) => client.deletePlacement(input),
  }),
  defineTool({
    name: "DescribePlacement",
    description: "Describes a placement in a project.",
    method: "GET",
    path: "/projects/{projectName}/placements/{placementName}",
    inputSchema: z.object({
      projectName: projectNameSchema,
      placementName: placementNameSchema,
    }),
    handler: (input, client) => client.describePlacement(input),
  }),
  defineTool({
    name: "UpdatePlacement",
    description: "Updates a placement with the given attributes; pass an empty value to clear one.",
    method: "PUT",
    path: "/projects/{projectName}/placements/{placementName}",
    inputSchema: z.object({
      projectName: projectNameSchema,
      placementName: placementNameSchema,
      attributes: attributeMapSchema.optional(),
    }),
    handler: (input, client) => client.updatePlacement(input),
  }),
  defineTool({
    name: "DeleteProject",
    description: "Deletes a project; it must not have any placements associated with it.",
    method: "DELETE",
    path: "/projects/{projectName}",
    inputSchema: z.object({ projectName: projectNameSchema }),
    handler: (input, client) => client.deleteProject(input),
  }),
  defineTool({
    name: "DescribeProject",
    description: "Returns an object describing a project.",
    method: "GET",
    path: "/projects/{projectName}",
    inputSchema: z.object({ projectName: projectNameSchema }),
    handler: (input, client) => client.describeProject(input),
  }),
  defineTool({
    name: "UpdateProject",
    description: "Updates a project; only the values that are provided are changed.",
    method: "PUT",
    path: "/projects/{projectName}",
    inputSchema: z.object({
      projectName: projectNameSchema,
      description: z
        .string()
        .max(500)
        .describe("An optional user-defined description for the project.")
        .optional(),
      placementTemplate: placementTemplateSchema.optional(),
    }),
    handler: (input, client) => client.updateProject(input),
  }),
  defineTool({
    name: "GetDevicesInPlacement",
    description: "Returns an object enumerating the devices in a placement.",
    method: "GET",
    path: "/projects/{projectName}/placements/{placementName}/devices",
    inputSchema: z.object({
      projectName: projectNameSchema,
      placementName: placementNameSchema,
    }),
    handler: (input, client) => client.getDevicesInPlacement(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to a project resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Creates or modifies tags for a project resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from a project resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(tagKeySchema)
        .min(1)
        .max(50)
        .describe("The keys of the tags which you want to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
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
  client?: Iot1ClickProjectsClient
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
