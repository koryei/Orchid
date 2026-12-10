/**
 * Semantic MCP server for the AWS IoT Events control plane API (2018-07-27).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { IotEventsClient, type JsonObject } from "./client";

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ARN of the resource whose tags are read or changed.");

const tagKeySchema = z.string().min(1).max(128).describe("The key of one tag.");

const tagSchema = z.object({
  key: tagKeySchema,
  value: z.string().max(256).describe("The value of one tag."),
});

const versionSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The version of the model; the latest version is used when omitted.")
  .optional();

const nextTokenSchema = z
  .string()
  .describe("The token that returns the next set of results.")
  .optional();

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(250)
  .describe("The maximum number of results returned per request.")
  .optional();

const analysisIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the detector model analysis result to retrieve.");

const modelNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the model. Letters, digits, hyphens and underscores only.");

const inputNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/)
  .describe("The name of the input. Must start with a letter.");

const bodySchema = z
  .record(z.string(), z.unknown())
  .describe("The JSON request body, matching the documented AWS IoT Events shape.");

const paginationShape = { nextToken: nextTokenSchema, maxResults: maxResultsSchema };

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IotEventsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: IotEventsClient) => Promise<unknown>;
}

let sharedClient: IotEventsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IotEventsClient {
  if (sharedClient === null) {
    sharedClient = new IotEventsClient();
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
    handler: (input: unknown, client?: IotEventsClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateAlarmModel",
    description: "Creates an alarm model that monitors an AWS IoT Events input attribute.",
    method: "POST",
    path: "/alarm-models",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createAlarmModel(input),
  }),
  defineTool({
    name: "ListAlarmModels",
    description: "Lists the alarm models that you created, returning their metadata.",
    method: "GET",
    path: "/alarm-models",
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listAlarmModels(input),
  }),
  defineTool({
    name: "CreateDetectorModel",
    description: "Creates a detector model that describes how detectors operate.",
    method: "POST",
    path: "/detector-models",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createDetectorModel(input),
  }),
  defineTool({
    name: "ListDetectorModels",
    description: "Lists the detector models you created, returning their metadata.",
    method: "GET",
    path: "/detector-models",
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listDetectorModels(input),
  }),
  defineTool({
    name: "CreateInput",
    description: "Creates an input that makes JSON payload attributes available to detectors.",
    method: "POST",
    path: "/inputs",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createInput(input),
  }),
  defineTool({
    name: "ListInputs",
    description: "Lists the inputs you created.",
    method: "GET",
    path: "/inputs",
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listInputs(input),
  }),
  defineTool({
    name: "DeleteAlarmModel",
    description: "Deletes an alarm model together with every alarm instance created from it.",
    method: "DELETE",
    path: "/alarm-models/{alarmModelName}",
    inputSchema: z.object({ alarmModelName: modelNameSchema }),
    handler: (input, client) => client.deleteAlarmModel(input),
  }),
  defineTool({
    name: "DescribeAlarmModel",
    description: "Retrieves information about an alarm model, by version when specified.",
    method: "GET",
    path: "/alarm-models/{alarmModelName}",
    inputSchema: z.object({ alarmModelName: modelNameSchema, version: versionSchema }),
    handler: (input, client) => client.describeAlarmModel(input),
  }),
  defineTool({
    name: "UpdateAlarmModel",
    description: "Updates an alarm model, recreating its alarms from the new version.",
    method: "POST",
    path: "/alarm-models/{alarmModelName}",
    inputSchema: z.object({ alarmModelName: modelNameSchema, body: bodySchema }),
    handler: (input, client) => client.updateAlarmModel(input),
  }),
  defineTool({
    name: "DeleteDetectorModel",
    description: "Deletes a detector model and every active instance of it.",
    method: "DELETE",
    path: "/detector-models/{detectorModelName}",
    inputSchema: z.object({ detectorModelName: modelNameSchema }),
    handler: (input, client) => client.deleteDetectorModel(input),
  }),
  defineTool({
    name: "DescribeDetectorModel",
    description: "Describes a detector model, by version when specified.",
    method: "GET",
    path: "/detector-models/{detectorModelName}",
    inputSchema: z.object({ detectorModelName: modelNameSchema, version: versionSchema }),
    handler: (input, client) => client.describeDetectorModel(input),
  }),
  defineTool({
    name: "UpdateDetectorModel",
    description: "Updates a detector model, re-creating its detectors as new inputs arrive.",
    method: "POST",
    path: "/detector-models/{detectorModelName}",
    inputSchema: z.object({ detectorModelName: modelNameSchema, body: bodySchema }),
    handler: (input, client) => client.updateDetectorModel(input),
  }),
  defineTool({
    name: "DeleteInput",
    description: "Deletes an input.",
    method: "DELETE",
    path: "/inputs/{inputName}",
    inputSchema: z.object({ inputName: inputNameSchema }),
    handler: (input, client) => client.deleteInput(input),
  }),
  defineTool({
    name: "DescribeInput",
    description: "Describes an input and its configuration.",
    method: "GET",
    path: "/inputs/{inputName}",
    inputSchema: z.object({ inputName: inputNameSchema }),
    handler: (input, client) => client.describeInput(input),
  }),
  defineTool({
    name: "UpdateInput",
    description: "Updates an input definition or description.",
    method: "PUT",
    path: "/inputs/{inputName}",
    inputSchema: z.object({ inputName: inputNameSchema, body: bodySchema }),
    handler: (input, client) => client.updateInput(input),
  }),
  defineTool({
    name: "DescribeDetectorModelAnalysis",
    description: "Retrieves runtime information about a detector model analysis.",
    method: "GET",
    path: "/analysis/detector-models/{analysisId}",
    inputSchema: z.object({ analysisId: analysisIdSchema }),
    handler: (input, client) => client.describeDetectorModelAnalysis(input),
  }),
  defineTool({
    name: "DescribeLoggingOptions",
    description: "Retrieves the current settings of the AWS IoT Events logging options.",
    method: "GET",
    path: "/logging",
    inputSchema: z.object({}),
    handler: (_input, client) => client.describeLoggingOptions(),
  }),
  defineTool({
    name: "PutLoggingOptions",
    description: "Sets or updates the AWS IoT Events logging options.",
    method: "PUT",
    path: "/logging",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.putLoggingOptions(input),
  }),
  defineTool({
    name: "GetDetectorModelAnalysisResults",
    description: "Retrieves one or more analysis results of a detector model.",
    method: "GET",
    path: "/analysis/detector-models/{analysisId}/results",
    inputSchema: z.object({
      analysisId: analysisIdSchema,
      nextToken: nextTokenSchema,
      maxResults: z
        .number()
        .int()
        .describe("The maximum number of results to be returned per request.")
        .optional(),
    }),
    handler: (input, client) => client.getDetectorModelAnalysisResults(input),
  }),
  defineTool({
    name: "ListAlarmModelVersions",
    description: "Lists every version of an alarm model with its metadata.",
    method: "GET",
    path: "/alarm-models/{alarmModelName}/versions",
    inputSchema: z.object({ alarmModelName: modelNameSchema, ...paginationShape }),
    handler: (input, client) => client.listAlarmModelVersions(input),
  }),
  defineTool({
    name: "ListDetectorModelVersions",
    description: "Lists every version of a detector model with its metadata.",
    method: "GET",
    path: "/detector-models/{detectorModelName}/versions",
    inputSchema: z.object({ detectorModelName: modelNameSchema, ...paginationShape }),
    handler: (input, client) => client.listDetectorModelVersions(input),
  }),
  defineTool({
    name: "ListInputRoutings",
    description: "Lists one or more input routings between AWS services and IoT Events.",
    method: "POST",
    path: "/input-routings",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.listInputRoutings(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to a resource.",
    method: "GET",
    path: "/tags#resourceArn",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds to or modifies the tags of a resource.",
    method: "POST",
    path: "/tags#resourceArn",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      body: z
        .object({ tags: z.array(tagSchema).describe("The new or modified tags.") })
        .describe("The tag payload for the resource."),
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "StartDetectorModelAnalysis",
    description: "Starts an analysis of a detector model and returns the analysis ID.",
    method: "POST",
    path: "/analysis/detector-models/",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.startDetectorModelAnalysis(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the given tags from a resource.",
    method: "DELETE",
    path: "/tags#resourceArn&tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(tagKeySchema).min(1).describe("The keys of the tags to remove."),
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
  client?: IotEventsClient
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
