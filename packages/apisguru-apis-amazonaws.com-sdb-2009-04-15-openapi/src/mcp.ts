/**
 * Semantic MCP server for Amazon SimpleDB (API version 2009-04-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SimpleDbClient,
  type BatchDeleteAttributesParams,
  type BatchPutAttributesParams,
  type CreateDomainParams,
  type DeleteAttributesParams,
  type DeleteDomainParams,
  type DomainMetadataParams,
  type GetAttributesParams,
  type ListDomainsParams,
  type PutAttributesParams,
  type SelectParams,
} from "./client";

const domainNameSchema = z
  .string()
  .min(3)
  .max(255)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Domain name (3-255 chars of a-z, A-Z, 0-9, '_', '-', '.').");

const itemNameSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Item name, unique within a domain.");

const attributeSchema = z
  .object({
    Name: z.string().min(1).max(1024).describe("Attribute name."),
    Value: z.string().max(1024).optional().describe("Attribute value."),
    Replace: z
      .boolean()
      .optional()
      .describe("Replace existing values of this attribute instead of appending."),
  })
  .describe("One attribute name/value pair.");

const itemSchema = z
  .object({
    Name: itemNameSchema,
    Attributes: z.array(attributeSchema).max(256).optional().describe("Attributes of the item."),
  })
  .describe("One item with its attributes.");

const updateConditionSchema = z
  .object({
    Name: z.string().min(1).describe("Attribute name involved in the condition."),
    Value: z.string().optional().describe("Expected attribute value."),
    Exists: z.boolean().optional().describe("Whether the attribute must exist."),
  })
  .describe("Conditional update guard.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token from a previous truncated response.");

const consistentReadSchema = z
  .boolean()
  .optional()
  .describe("Enforce strong consistency instead of eventual consistency.");

const domainParamsShape = { DomainName: domainNameSchema };

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SimpleDbClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SimpleDbClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SimpleDbClient) => Promise<unknown>;
}

let sharedClient: SimpleDbClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SimpleDbClient {
  if (sharedClient === null) {
    sharedClient = new SimpleDbClient();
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
    handler: (input: unknown, client?: SimpleDbClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchDeleteAttributes",
    description:
      "Performs multiple DeleteAttributes operations in a single call, deleting the given attributes of up to 25 items.",
    method: "GET",
    path: "/#Action=BatchDeleteAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      Items: z.array(itemSchema).min(1).max(25).describe("Items whose attributes are deleted."),
    }),
    handler: (input, client) =>
      client.batchDeleteAttributes(input as BatchDeleteAttributesParams),
  }),
  defineTool({
    name: "BatchDeleteAttributesPost",
    description:
      "Performs multiple DeleteAttributes operations in a single XML-body call, deleting the given attributes of up to 25 items.",
    method: "POST",
    path: "/#Action=BatchDeleteAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      Items: z.array(itemSchema).min(1).max(25).describe("Items whose attributes are deleted."),
    }),
    handler: (input, client) =>
      client.batchDeleteAttributesPost(input as BatchDeleteAttributesParams),
  }),
  defineTool({
    name: "BatchPutAttributes",
    description:
      "Creates or replaces attributes within one or more items, in a single query-string call.",
    method: "GET",
    path: "/#Action=BatchPutAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      Items: z.array(itemSchema).min(1).max(25).describe("Items to write."),
    }),
    handler: (input, client) => client.batchPutAttributes(input as BatchPutAttributesParams),
  }),
  defineTool({
    name: "BatchPutAttributesPost",
    description:
      "Creates or replaces attributes within one or more items, in a single XML-body call.",
    method: "POST",
    path: "/#Action=BatchPutAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      Items: z.array(itemSchema).min(1).max(25).describe("Items to write."),
    }),
    handler: (input, client) => client.batchPutAttributesPost(input as BatchPutAttributesParams),
  }),
  defineTool({
    name: "CreateDomain",
    description: "Creates a new domain; idempotent for an existing domain name.",
    method: "GET",
    path: "/#Action=CreateDomain",
    inputSchema: z.object(domainParamsShape),
    handler: (input, client) => client.createDomain(input as CreateDomainParams),
  }),
  defineTool({
    name: "CreateDomainPost",
    description: "Creates a new domain via an XML request body; idempotent for an existing name.",
    method: "POST",
    path: "/#Action=CreateDomain",
    inputSchema: z.object(domainParamsShape),
    handler: (input, client) => client.createDomainPost(input as CreateDomainParams),
  }),
  defineTool({
    name: "DeleteAttributes",
    description: "Deletes one or more attributes of an item, removing the item when none remain.",
    method: "GET",
    path: "/#Action=DeleteAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      ItemName: itemNameSchema,
      Attributes: z.array(attributeSchema).optional().describe("Attributes to delete."),
      Expected: updateConditionSchema.optional(),
    }),
    handler: (input, client) => client.deleteAttributes(input as DeleteAttributesParams),
  }),
  defineTool({
    name: "DeleteAttributesPost",
    description:
      "Deletes one or more attributes of an item via an XML request body, removing the item when none remain.",
    method: "POST",
    path: "/#Action=DeleteAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      ItemName: itemNameSchema,
      Attributes: z.array(attributeSchema).optional().describe("Attributes to delete."),
      Expected: updateConditionSchema.optional(),
    }),
    handler: (input, client) => client.deleteAttributesPost(input as DeleteAttributesParams),
  }),
  defineTool({
    name: "DeleteDomain",
    description: "Deletes a domain and every item and attribute it contains.",
    method: "GET",
    path: "/#Action=DeleteDomain",
    inputSchema: z.object(domainParamsShape),
    handler: (input, client) => client.deleteDomain(input as DeleteDomainParams),
  }),
  defineTool({
    name: "DeleteDomainPost",
    description: "Deletes a domain via an XML request body, including all of its items.",
    method: "POST",
    path: "/#Action=DeleteDomain",
    inputSchema: z.object(domainParamsShape),
    handler: (input, client) => client.deleteDomainPost(input as DeleteDomainParams),
  }),
  defineTool({
    name: "DomainMetadata",
    description:
      "Returns item and attribute counts, storage sizes and the creation timestamp of a domain.",
    method: "GET",
    path: "/#Action=DomainMetadata",
    inputSchema: z.object(domainParamsShape),
    handler: (input, client) => client.domainMetadata(input as DomainMetadataParams),
  }),
  defineTool({
    name: "DomainMetadataPost",
    description:
      "Returns item and attribute counts, storage sizes and the creation timestamp of a domain via an XML request body.",
    method: "POST",
    path: "/#Action=DomainMetadata",
    inputSchema: z.object(domainParamsShape),
    handler: (input, client) => client.domainMetadataPost(input as DomainMetadataParams),
  }),
  defineTool({
    name: "GetAttributes",
    description: "Returns the attributes of an item, optionally limited to named attributes.",
    method: "GET",
    path: "/#Action=GetAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      ItemName: itemNameSchema,
      AttributeNames: z.array(z.string().min(1)).optional().describe("Attribute names to return."),
      ConsistentRead: consistentReadSchema,
    }),
    handler: (input, client) => client.getAttributes(input as GetAttributesParams),
  }),
  defineTool({
    name: "GetAttributesPost",
    description:
      "Returns the attributes of an item via an XML request body, optionally limited to named attributes.",
    method: "POST",
    path: "/#Action=GetAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      ItemName: itemNameSchema,
      AttributeNames: z.array(z.string().min(1)).optional().describe("Attribute names to return."),
      ConsistentRead: consistentReadSchema,
    }),
    handler: (input, client) => client.getAttributesPost(input as GetAttributesParams),
  }),
  defineTool({
    name: "ListDomains",
    description: "Lists the domains of the account, with optional pagination.",
    method: "GET",
    path: "/#Action=ListDomains",
    inputSchema: z.object({
      MaxNumberOfDomains: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Maximum number of domain names to return (1-100)."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listDomains(input as ListDomainsParams),
  }),
  defineTool({
    name: "ListDomainsPost",
    description: "Lists the domains of the account via an XML request body, with optional pagination.",
    method: "POST",
    path: "/#Action=ListDomains",
    inputSchema: z.object({
      MaxNumberOfDomains: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Maximum number of domain names to return (1-100)."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listDomainsPost(input as ListDomainsParams),
  }),
  defineTool({
    name: "PutAttributes",
    description: "Creates or replaces attributes of an item, with an optional update condition.",
    method: "GET",
    path: "/#Action=PutAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      ItemName: itemNameSchema,
      Attributes: z.array(attributeSchema).min(1).describe("Attributes to write."),
      Expected: updateConditionSchema.optional(),
    }),
    handler: (input, client) => client.putAttributes(input as PutAttributesParams),
  }),
  defineTool({
    name: "PutAttributesPost",
    description:
      "Creates or replaces attributes of an item via an XML request body, with an optional update condition.",
    method: "POST",
    path: "/#Action=PutAttributes",
    inputSchema: z.object({
      DomainName: domainNameSchema,
      ItemName: itemNameSchema,
      Attributes: z.array(attributeSchema).min(1).describe("Attributes to write."),
      Expected: updateConditionSchema.optional(),
    }),
    handler: (input, client) => client.putAttributesPost(input as PutAttributesParams),
  }),
  defineTool({
    name: "Select",
    description:
      "Queries a domain with a SQL-like select expression, returning matching items and attributes.",
    method: "GET",
    path: "/#Action=Select",
    inputSchema: z.object({
      SelectExpression: z
        .string()
        .min(1)
        .max(2048)
        .describe("The expression used to query the domain, e.g. select * from mydomain."),
      NextToken: nextTokenSchema.optional(),
      ConsistentRead: consistentReadSchema,
    }),
    handler: (input, client) => client.select(input as SelectParams),
  }),
  defineTool({
    name: "SelectPost",
    description:
      "Queries a domain via an XML request body with a SQL-like select expression, returning matching items.",
    method: "POST",
    path: "/#Action=Select",
    inputSchema: z.object({
      SelectExpression: z
        .string()
        .min(1)
        .max(2048)
        .describe("The expression used to query the domain, e.g. select * from mydomain."),
      NextToken: nextTokenSchema.optional(),
      ConsistentRead: consistentReadSchema,
    }),
    handler: (input, client) => client.selectPost(input as SelectParams),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: SimpleDbClient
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
