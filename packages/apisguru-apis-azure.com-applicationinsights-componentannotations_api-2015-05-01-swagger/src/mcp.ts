import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Annotation,
  type AnnotationsListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the component annotations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-componentannotations_api-2015-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const ANNOTATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/Annotations";
const ANNOTATION_PATH = `${ANNOTATIONS_PATH}/{annotationId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-05-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group. The name is case insensitive");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(260)
  .describe("The name of the Application Insights component resource");

const annotationIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The unique annotation ID. This is unique within an Application Insights component");

const timeSchema = z
  .string()
  .min(1)
  .describe("RFC 3339 timestamp, e.g. 2018-02-05T00:30:00.000Z");

const annotationSchema = z
  .object({
    AnnotationName: z.string().optional().describe("Name of annotation"),
    Category: z.string().optional().describe("Category of annotation, free form"),
    EventTime: timeSchema.optional().describe("Time when event occurred"),
    Id: z.string().optional().describe("Unique Id for annotation"),
    Properties: z.string().optional().describe("Serialized JSON object for detailed properties"),
    RelatedAnnotation: z.string().optional().describe("Related parent annotation if any"),
  })
  .strict();

const componentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const annotationParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    annotationId: annotationIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    start: timeSchema.describe("The start time to query from for annotations, cannot be older than 90 days"),
    end: timeSchema.describe("The end time to query for annotations"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    annotation: annotationSchema.describe("Properties to create an annotation of an Application Insights component"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "annotations_list",
      description: "Gets the list of annotations for a component for the given time range.",
      method: "GET",
      path: ANNOTATIONS_PATH,
      operationId: "Annotations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AnnotationsListResult> =>
          client.listAnnotations(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { start: parsed.start, end: parsed.end },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "annotations_create",
      description: "Create an annotation of an Application Insights component.",
      method: "PUT",
      path: ANNOTATIONS_PATH,
      operationId: "Annotations_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<readonly Annotation[]> =>
          client.createAnnotation(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            parsed.annotation,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "annotations_delete",
      description: "Delete an annotation of an Application Insights component.",
      method: "DELETE",
      path: ANNOTATION_PATH,
      operationId: "Annotations_Delete",
      inputSchema: annotationParamsSchema,
      handler: (input) =>
        run(annotationParamsSchema, input, async (parsed): Promise<readonly Annotation[]> =>
          client.deleteAnnotation(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              annotationId: parsed.annotationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "annotations_get",
      description: "Get the annotation for the given id.",
      method: "GET",
      path: ANNOTATION_PATH,
      operationId: "Annotations_Get",
      inputSchema: annotationParamsSchema,
      handler: (input) =>
        run(annotationParamsSchema, input, async (parsed): Promise<readonly Annotation[]> =>
          client.getAnnotation(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              annotationId: parsed.annotationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
