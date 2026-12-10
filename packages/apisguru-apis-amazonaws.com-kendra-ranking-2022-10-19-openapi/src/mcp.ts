import { z } from "zod";
import {
  ApiError,
  KendraRankingClient,
  type CreateRescoreExecutionPlanResponse,
  type DescribeRescoreExecutionPlanResponse,
  type ListRescoreExecutionPlansResponse,
  type ListTagsForResourceResponse,
  type RescoreResult,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of Amazon Kendra Intelligent Ranking. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-kendra-ranking-2022-10-19-openapi";
const SERVER_VERSION = "2022-10-19";
const TARGET = "AWSKendraRerankingFrontendService";

const planIdSchema = z
  .string()
  .length(36)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]*$/)
  .describe("The identifier of the rescore execution plan");

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("The Amazon Resource Name (ARN) of the rescore execution plan");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The key for the tag"),
    Value: z.string().max(256).describe("The value associated with the tag"),
  })
  .strict();

const tagListSchema = z.array(tagSchema).max(200);

const capacityUnitsSchema = z
  .object({
    RescoreCapacityUnits: z
      .number()
      .int()
      .min(0)
      .describe("The amount of extra capacity for the rescore execution plan"),
  })
  .strict();

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("The maximum number of rescore execution plans to return");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(800)
  .describe("Pagination token from a previous truncated response");

const documentSchema = z
  .object({
    Id: z
      .string()
      .min(1)
      .max(2048)
      .describe("The identifier of the document from the search service"),
    GroupId: z.string().min(1).max(2048).optional().describe("Optional group identifier"),
    Title: z.string().min(1).max(1024).optional().describe("The title of the document"),
    Body: z.string().min(1).max(2048).optional().describe("The body text of the document"),
    TokenizedTitle: z.array(z.string().min(1).max(2048)).min(1).optional(),
    TokenizedBody: z.array(z.string().min(1).max(2048)).min(1).optional(),
    OriginalScore: z
      .number()
      .min(-100000)
      .max(100000)
      .describe("The original document score or rank from the search service"),
  })
  .strict();

const createRescoreExecutionPlanSchema = z
  .object({
    Name: z
      .string()
      .min(1)
      .max(1000)
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
      .describe("A name for the rescore execution plan"),
    Description: z.string().max(1000).optional().describe("A description for the plan"),
    CapacityUnits: capacityUnitsSchema.optional(),
    Tags: tagListSchema.optional(),
    ClientToken: z
      .string()
      .min(1)
      .max(64)
      .optional()
      .describe("Idempotency token; repeated calls with the same token create one plan"),
  })
  .strict();

const deleteRescoreExecutionPlanSchema = z.object({ Id: planIdSchema }).strict();

const describeRescoreExecutionPlanSchema = z.object({ Id: planIdSchema }).strict();

const listRescoreExecutionPlansSchema = z
  .object({
    NextToken: nextTokenSchema.optional(),
    MaxResults: maxResultsSchema.optional(),
  })
  .strict();

const listTagsForResourceSchema = z.object({ ResourceARN: arnSchema }).strict();

const rescoreSchema = z
  .object({
    RescoreExecutionPlanId: planIdSchema,
    SearchQuery: z.string().min(1).max(1000).describe("The input query from the search service"),
    Documents: z.array(documentSchema).min(1).describe("The documents to rescore"),
  })
  .strict();

const tagResourceSchema = z
  .object({
    ResourceARN: arnSchema,
    Tags: tagListSchema.describe("The tag keys to add to the rescore execution plan"),
  })
  .strict();

const untagResourceSchema = z
  .object({
    ResourceARN: arnSchema,
    TagKeys: z
      .array(z.string().min(1).max(128))
      .max(200)
      .describe("The tag keys to remove from the rescore execution plan"),
  })
  .strict();

const updateRescoreExecutionPlanSchema = z
  .object({
    Id: planIdSchema,
    Name: z
      .string()
      .min(1)
      .max(1000)
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
      .optional(),
    Description: z.string().max(1000).optional(),
    CapacityUnits: capacityUnitsSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET}.${operationId}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KendraRankingClient): readonly McpTool[] {
  return [
    {
      name: "create_rescore_execution_plan",
      description:
        "Create a rescore execution plan, the resource that provisions the Rescore API and its capacity units (POST CreateRescoreExecutionPlan).",
      method: "POST",
      path: targetPath("CreateRescoreExecutionPlan"),
      operationId: "CreateRescoreExecutionPlan",
      inputSchema: createRescoreExecutionPlanSchema,
      handler: (input) =>
        run(
          createRescoreExecutionPlanSchema,
          input,
          async (parsed): Promise<CreateRescoreExecutionPlanResponse> =>
            client.createRescoreExecutionPlan({
              Name: parsed.Name,
              Description: parsed.Description,
              CapacityUnits: parsed.CapacityUnits,
              Tags: parsed.Tags,
              ClientToken: parsed.ClientToken,
            })
        ),
    },
    {
      name: "delete_rescore_execution_plan",
      description:
        "Delete a rescore execution plan that is no longer needed (POST DeleteRescoreExecutionPlan).",
      method: "POST",
      path: targetPath("DeleteRescoreExecutionPlan"),
      operationId: "DeleteRescoreExecutionPlan",
      inputSchema: deleteRescoreExecutionPlanSchema,
      handler: (input) =>
        run(deleteRescoreExecutionPlanSchema, input, async (parsed): Promise<undefined> => {
          await client.deleteRescoreExecutionPlan({ Id: parsed.Id });
          return undefined;
        }),
    },
    {
      name: "describe_rescore_execution_plan",
      description:
        "Get the name, capacity, status and timestamps of a rescore execution plan (POST DescribeRescoreExecutionPlan).",
      method: "POST",
      path: targetPath("DescribeRescoreExecutionPlan"),
      operationId: "DescribeRescoreExecutionPlan",
      inputSchema: describeRescoreExecutionPlanSchema,
      handler: (input) =>
        run(
          describeRescoreExecutionPlanSchema,
          input,
          async (parsed): Promise<DescribeRescoreExecutionPlanResponse> =>
            client.describeRescoreExecutionPlan({ Id: parsed.Id })
        ),
    },
    {
      name: "list_rescore_execution_plans",
      description:
        "List the rescore execution plans in the account, with pagination support (POST ListRescoreExecutionPlans).",
      method: "POST",
      path: targetPath("ListRescoreExecutionPlans"),
      operationId: "ListRescoreExecutionPlans",
      inputSchema: listRescoreExecutionPlansSchema,
      handler: (input) =>
        run(
          listRescoreExecutionPlansSchema,
          input,
          async (parsed): Promise<ListRescoreExecutionPlansResponse> =>
            client.listRescoreExecutionPlans({
              NextToken: parsed.NextToken,
              MaxResults: parsed.MaxResults,
            })
        ),
    },
    {
      name: "list_tags_for_resource",
      description:
        "List the tags associated with a rescore execution plan ARN (POST ListTagsForResource).",
      method: "POST",
      path: targetPath("ListTagsForResource"),
      operationId: "ListTagsForResource",
      inputSchema: listTagsForResourceSchema,
      handler: (input) =>
        run(
          listTagsForResourceSchema,
          input,
          async (parsed): Promise<ListTagsForResourceResponse> =>
            client.listTagsForResource({ ResourceARN: parsed.ResourceARN })
        ),
    },
    {
      name: "rescore",
      description:
        "Re-rank the results of a search service using Kendra semantic ranking, returning new relevancy scores (POST Rescore).",
      method: "POST",
      path: targetPath("Rescore"),
      operationId: "Rescore",
      inputSchema: rescoreSchema,
      handler: (input) =>
        run(rescoreSchema, input, async (parsed): Promise<RescoreResult> =>
          client.rescore({
            RescoreExecutionPlanId: parsed.RescoreExecutionPlanId,
            SearchQuery: parsed.SearchQuery,
            Documents: parsed.Documents,
          })
        ),
    },
    {
      name: "tag_resource",
      description: "Add or replace tags on a rescore execution plan (POST TagResource).",
      method: "POST",
      path: targetPath("TagResource"),
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) =>
        run(tagResourceSchema, input, async (parsed): Promise<undefined> => {
          await client.tagResource({
            ResourceARN: parsed.ResourceARN,
            Tags: parsed.Tags,
          });
          return undefined;
        }),
    },
    {
      name: "untag_resource",
      description: "Remove tags from a rescore execution plan (POST UntagResource).",
      method: "POST",
      path: targetPath("UntagResource"),
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) =>
        run(untagResourceSchema, input, async (parsed): Promise<undefined> => {
          await client.untagResource({
            ResourceARN: parsed.ResourceARN,
            TagKeys: parsed.TagKeys,
          });
          return undefined;
        }),
    },
    {
      name: "update_rescore_execution_plan",
      description:
        "Update the name, description or capacity units of a rescore execution plan (POST UpdateRescoreExecutionPlan).",
      method: "POST",
      path: targetPath("UpdateRescoreExecutionPlan"),
      operationId: "UpdateRescoreExecutionPlan",
      inputSchema: updateRescoreExecutionPlanSchema,
      handler: (input) =>
        run(updateRescoreExecutionPlanSchema, input, async (parsed): Promise<undefined> => {
          await client.updateRescoreExecutionPlan({
            Id: parsed.Id,
            Name: parsed.Name,
            Description: parsed.Description,
            CapacityUnits: parsed.CapacityUnits,
          });
          return undefined;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KendraRankingClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KendraRankingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KendraRankingClient());
