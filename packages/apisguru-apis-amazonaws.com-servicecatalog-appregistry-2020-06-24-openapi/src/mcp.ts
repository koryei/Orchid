/**
 * Semantic MCP server for the AWS Service Catalog AppRegistry API (2020-06-24).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * The tool boundary is hostile input by definition: every handler validates the
 * payload against a bounded schema (no unbounded string, array or nesting, so a
 * ReDoS or memory-exhaustion payload is refused in constant work) and then
 * re-checks the parsed value for prototype pollution before the SDK sees it.
 */
import { z } from "zod";
import {
  AppRegistryClient,
  type CreateApplicationRequest,
  type CreateAttributeGroupRequest,
  type JsonObject,
  type PutConfigurationRequest,
  type ResourceType,
  type Tags,
  type UpdateApplicationRequest,
  type UpdateAttributeGroupRequest,
} from "./client";
import { GUARD_PREFIX, assertPlainValue, sanitizeObject } from "./guards";

const applicationSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name, ID, or ARN of the application.");

const attributeGroupSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("The name, ID, or ARN of the attribute group.");

const resourceSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/\S+/)
  .describe("The name or ID of the resource, for example a CloudFormation stack name.");

const resourceTypeSchema = z
  .enum(["CFN_STACK", "RESOURCE_TAG_VALUE"])
  .describe("The type of resource: a CloudFormation stack or a resource tag value.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .regex(/^arn:(aws[a-zA-Z0-9-]*):([a-zA-Z0-9-])+:([a-z]{2}(-gov)?-[a-z]+-\d{1})?:(\d{12})?:(.*)$/)
  .describe("The Amazon Resource Name (ARN) that specifies the resource.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z+\-=._:/]+$/)
  .describe("Tag key: letters, digits and + - = . _ : /.");

const tagValueSchema = z.string().max(256).describe("Tag value of up to 256 characters.");

const tagsSchema = z
  .record(tagKeySchema, tagValueSchema)
  .refine((tags) => Object.keys(tags).length <= 50, { message: "at most 50 tags" })
  .describe("Key-value pairs to associate with the resource (at most 50).");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2024)
  .regex(/^[A-Za-z0-9+/=]+$/)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results per page, between 1 and 100.");

const nameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[-.\w]+$/)
  .describe("The name of the entity, unique within the region.");

const descriptionSchema = z
  .string()
  .max(1024)
  .describe("An optional human readable description.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
  .describe("A unique, caller-supplied idempotency token.");

/** Maximum accepted length of the free-form attributes JSON string. */
export const MAX_ATTRIBUTES = 8000;
/** Maximum accepted nesting depth inside the attributes JSON string. */
export const MAX_ATTRIBUTES_DEPTH = 8;

/**
 * Checks that an attributes string is small, shallow, well-formed JSON with no
 * prototype-bearing key. Iterative parsing keeps the work linear and bounded, so
 * a deeply nested or oversized string cannot exhaust the stack or the heap.
 */
function boundedAttributes(value: string): boolean {
  if (value.length > MAX_ATTRIBUTES) {
    return false;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return false;
  }
  try {
    assertPlainValue(parsed, "attributes");
  } catch {
    return false;
  }
  let depth = 0;
  const stack: Array<{ value: unknown; depth: number }> = [{ value: parsed, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    depth = Math.max(depth, entry.depth);
    if (depth > MAX_ATTRIBUTES_DEPTH) {
      return false;
    }
    const current = entry.value;
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const item of Object.values(current)) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    }
  }
  return true;
}

const attributesSchema = z
  .string()
  .min(1)
  .max(MAX_ATTRIBUTES)
  .refine(boundedAttributes, { message: "attributes must be shallow, plain JSON" })
  .describe("A JSON string of nested key-value pairs describing the application.");

const tagKeysSchema = z
  .array(tagKeySchema)
  .min(0)
  .max(50)
  .describe("The tag keys to remove from the resource.");

const paginationSchema = {
  nextToken: nextTokenSchema.optional(),
  maxResults: maxResultsSchema.optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AppRegistryClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppRegistryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AppRegistryClient) => Promise<unknown>;
}

let sharedClient: AppRegistryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppRegistryClient {
  if (sharedClient === null) {
    sharedClient = new AppRegistryClient();
  }
  return sharedClient;
}

/**
 * Validates `input` against `schema`, then refuses anything that survived with
 * a prototype-polluting key or a non-plain shape. The returned value is a
 * sanitized copy, never the caller's object.
 */
export function parseToolInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.parse(input) as unknown;
  assertPlainValue(parsed, "tool input");
  if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
    return sanitizeObject(parsed as Record<string, unknown>) as z.infer<S>;
  }
  return parsed as z.infer<S>;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AppRegistryClient): Promise<unknown> => {
      if (input !== null && typeof input === "object" && !Array.isArray(input)) {
        for (const key of Object.keys(input)) {
          if (key === "__proto__" || key === "constructor" || key === "prototype") {
            throw new Error(`${GUARD_PREFIX}: tool input contains a forbidden key`);
          }
        }
      }
      const parsed = parseToolInput(spec.inputSchema, input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateAttributeGroup",
    description:
      "Associates an attribute group with an application to augment its metadata with the group's attributes.",
    method: "PUT",
    path: "/applications/{application}/attribute-groups/{attributeGroup}",
    inputSchema: z
      .object({ application: applicationSchema, attributeGroup: attributeGroupSchema })
      .strict(),
    handler: (input, client) =>
      client.associateAttributeGroup({
        application: input.application,
        attributeGroup: input.attributeGroup,
      }),
  }),
  defineTool({
    name: "DisassociateAttributeGroup",
    description:
      "Disassociates an attribute group from an application, removing its extra attributes from the application metadata.",
    method: "DELETE",
    path: "/applications/{application}/attribute-groups/{attributeGroup}",
    inputSchema: z
      .object({ application: applicationSchema, attributeGroup: attributeGroupSchema })
      .strict(),
    handler: (input, client) =>
      client.disassociateAttributeGroup({
        application: input.application,
        attributeGroup: input.attributeGroup,
      }),
  }),
  defineTool({
    name: "AssociateResource",
    description: "Associates a resource, identified by ARN or name, with an application.",
    method: "PUT",
    path: "/applications/{application}/resources/{resourceType}/{resource}",
    inputSchema: z
      .object({
        application: applicationSchema,
        resourceType: resourceTypeSchema,
        resource: resourceSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.associateResource({
        application: input.application,
        resourceType: input.resourceType as ResourceType,
        resource: input.resource,
      }),
  }),
  defineTool({
    name: "DisassociateResource",
    description: "Disassociates a resource from an application.",
    method: "DELETE",
    path: "/applications/{application}/resources/{resourceType}/{resource}",
    inputSchema: z
      .object({
        application: applicationSchema,
        resourceType: resourceTypeSchema,
        resource: resourceSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.disassociateResource({
        application: input.application,
        resourceType: input.resourceType as ResourceType,
        resource: input.resource,
      }),
  }),
  defineTool({
    name: "GetAssociatedResource",
    description: "Gets the resource associated with the application.",
    method: "GET",
    path: "/applications/{application}/resources/{resourceType}/{resource}",
    inputSchema: z
      .object({
        application: applicationSchema,
        resourceType: resourceTypeSchema,
        resource: resourceSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.getAssociatedResource({
        application: input.application,
        resourceType: input.resourceType as ResourceType,
        resource: input.resource,
      }),
  }),
  defineTool({
    name: "CreateApplication",
    description:
      "Creates a new application, the top-level node in a hierarchy of related cloud resource abstractions.",
    method: "POST",
    path: "/applications",
    inputSchema: z
      .object({
        name: nameSchema,
        description: descriptionSchema.optional(),
        tags: tagsSchema.optional(),
        clientToken: clientTokenSchema,
      })
      .strict(),
    handler: (input, client) => client.createApplication(input as CreateApplicationRequest),
  }),
  defineTool({
    name: "ListApplications",
    description: "Retrieves a paginated list of all of your applications.",
    method: "GET",
    path: "/applications",
    inputSchema: z.object({ ...paginationSchema }).strict(),
    handler: (input, client) =>
      client.listApplications({ nextToken: input.nextToken, maxResults: input.maxResults }),
  }),
  defineTool({
    name: "CreateAttributeGroup",
    description:
      "Creates a new attribute group as a container for user-defined, machine-readable application metadata.",
    method: "POST",
    path: "/attribute-groups",
    inputSchema: z
      .object({
        name: nameSchema,
        description: descriptionSchema.optional(),
        attributes: attributesSchema,
        tags: tagsSchema.optional(),
        clientToken: clientTokenSchema,
      })
      .strict(),
    handler: (input, client) => client.createAttributeGroup(input as CreateAttributeGroupRequest),
  }),
  defineTool({
    name: "ListAttributeGroups",
    description: "Lists all attribute groups you have access to, paginated.",
    method: "GET",
    path: "/attribute-groups",
    inputSchema: z.object({ ...paginationSchema }).strict(),
    handler: (input, client) =>
      client.listAttributeGroups({ nextToken: input.nextToken, maxResults: input.maxResults }),
  }),
  defineTool({
    name: "DeleteApplication",
    description:
      "Deletes an application by ID, name or ARN. Associated attribute groups and resources must be disassociated first.",
    method: "DELETE",
    path: "/applications/{application}",
    inputSchema: z.object({ application: applicationSchema }).strict(),
    handler: (input, client) => client.deleteApplication({ application: input.application }),
  }),
  defineTool({
    name: "GetApplication",
    description: "Retrieves metadata about one application, addressed by ARN, ID or name.",
    method: "GET",
    path: "/applications/{application}",
    inputSchema: z.object({ application: applicationSchema }).strict(),
    handler: (input, client) => client.getApplication({ application: input.application }),
  }),
  defineTool({
    name: "UpdateApplication",
    description: "Updates an existing application with new attributes.",
    method: "PATCH",
    path: "/applications/{application}",
    inputSchema: z
      .object({
        application: applicationSchema,
        name: nameSchema.optional(),
        description: descriptionSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.updateApplication(
        { application: input.application },
        { name: input.name, description: input.description } satisfies UpdateApplicationRequest
      ),
  }),
  defineTool({
    name: "DeleteAttributeGroup",
    description: "Deletes an attribute group by ID, name or ARN.",
    method: "DELETE",
    path: "/attribute-groups/{attributeGroup}",
    inputSchema: z.object({ attributeGroup: attributeGroupSchema }).strict(),
    handler: (input, client) =>
      client.deleteAttributeGroup({ attributeGroup: input.attributeGroup }),
  }),
  defineTool({
    name: "GetAttributeGroup",
    description: "Retrieves an attribute group by ARN, ID or name.",
    method: "GET",
    path: "/attribute-groups/{attributeGroup}",
    inputSchema: z.object({ attributeGroup: attributeGroupSchema }).strict(),
    handler: (input, client) => client.getAttributeGroup({ attributeGroup: input.attributeGroup }),
  }),
  defineTool({
    name: "UpdateAttributeGroup",
    description: "Updates an existing attribute group with new details.",
    method: "PATCH",
    path: "/attribute-groups/{attributeGroup}",
    inputSchema: z
      .object({
        attributeGroup: attributeGroupSchema,
        name: nameSchema.optional(),
        description: descriptionSchema.optional(),
        attributes: attributesSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.updateAttributeGroup(
        { attributeGroup: input.attributeGroup },
        {
          name: input.name,
          description: input.description,
          attributes: input.attributes,
        } satisfies UpdateAttributeGroupRequest
      ),
  }),
  defineTool({
    name: "GetConfiguration",
    description: "Retrieves a TagKey configuration from an account.",
    method: "GET",
    path: "/configuration",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getConfiguration(),
  }),
  defineTool({
    name: "PutConfiguration",
    description: "Associates a TagKey configuration with an account.",
    method: "PUT",
    path: "/configuration",
    inputSchema: z
      .object({
        configuration: z
          .object({
            tagQueryConfiguration: z
              .object({ tagKey: z.string().max(128).optional() })
              .strict()
              .optional(),
          })
          .strict()
          .describe("Includes all of the AppRegistry settings."),
      })
      .strict(),
    handler: (input, client) => client.putConfiguration(input as PutConfigurationRequest),
  }),
  defineTool({
    name: "ListAssociatedAttributeGroups",
    description: "Lists all attribute group IDs associated with an application, paginated.",
    method: "GET",
    path: "/applications/{application}/attribute-groups",
    inputSchema: z.object({ application: applicationSchema, ...paginationSchema }).strict(),
    handler: (input, client) =>
      client.listAssociatedAttributeGroups({
        application: input.application,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "ListAssociatedResources",
    description: "Lists all resources associated with an application, paginated.",
    method: "GET",
    path: "/applications/{application}/resources",
    inputSchema: z.object({ application: applicationSchema, ...paginationSchema }).strict(),
    handler: (input, client) =>
      client.listAssociatedResources({
        application: input.application,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "ListAttributeGroupsForApplication",
    description: "Lists the details of all attribute groups associated with an application.",
    method: "GET",
    path: "/applications/{application}/attribute-group-details",
    inputSchema: z.object({ application: applicationSchema, ...paginationSchema }).strict(),
    handler: (input, client) =>
      client.listAttributeGroupsForApplication({
        application: input.application,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all of the tags on the resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }).strict(),
    handler: (input, client) => client.listTagsForResource({ resourceArn: input.resourceArn }),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags to the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }).strict(),
    handler: (input, client) =>
      client.tagResource({ resourceArn: input.resourceArn, tags: input.tags as Tags }),
  }),
  defineTool({
    name: "SyncResource",
    description:
      "Syncs the resource with current AppRegistry records, updating its AppRegistry system tags.",
    method: "POST",
    path: "/sync/{resourceType}/{resource}",
    inputSchema: z.object({ resourceType: resourceTypeSchema, resource: resourceSchema }).strict(),
    handler: (input, client) =>
      client.syncResource({
        resourceType: input.resourceType as ResourceType,
        resource: input.resource,
      }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeysSchema }).strict(),
    handler: (input, client) =>
      client.untagResource({ resourceArn: input.resourceArn, tagKeys: input.tagKeys }),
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
  client?: AppRegistryClient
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
