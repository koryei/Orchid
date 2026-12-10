import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Transformation,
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

/** Semantic MCP server exposing every operation of the Transformations RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-streamanalytics-transformations-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const TRANSFORMATION_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/transformations/{transformationName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-03-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("GUID which uniquely identifies the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const jobNameSchema = z.string().min(1).describe("The name of the streaming job");

const transformationNameSchema = z.string().min(1).describe("The name of the transformation");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "The ETag of the transformation. Omit it to always overwrite, or send the last-seen value to avoid concurrent overwrites"
  );

const ifNoneMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Set to '*' to allow creation of a new transformation while preventing updates of an existing one");

const transformationPropertiesSchema = z
  .object({
    etag: z.string().optional().describe("The current entity tag for the transformation"),
    query: z.string().optional().describe("The SAQL query that will be run in the streaming job"),
    streamingUnits: z
      .number()
      .int()
      .optional()
      .describe("The number of streaming units that the streaming job uses"),
  })
  .strict();

const transformationSchema = z
  .object({
    id: z.string().optional().describe("Resource Id"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: transformationPropertiesSchema.optional(),
  })
  .strict()
  .describe("A transformation object, containing all information associated with the named transformation");

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    transformationName: transformationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    transformationName: transformationNameSchema,
    apiVersion: apiVersionSchema,
    ifMatch: ifMatchSchema,
    body: transformationSchema,
  })
  .strict();

const createOrReplaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    transformationName: transformationNameSchema,
    apiVersion: apiVersionSchema,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    body: transformationSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "transformations_get",
      description:
        "Gets details about the specified transformation from GET " + `${TRANSFORMATION_PATH}.`,
      method: "GET",
      path: TRANSFORMATION_PATH,
      operationId: "Transformations_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Transformation> =>
          client.transformationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            transformationName: parsed.transformationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "transformations_update",
      description:
        "Partially updates an existing transformation without affecting the rest of the job definition from PATCH " +
        `${TRANSFORMATION_PATH}.`,
      method: "PATCH",
      path: TRANSFORMATION_PATH,
      operationId: "Transformations_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Transformation> =>
          client.transformationsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            transformationName: parsed.transformationName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "transformations_create_or_replace",
      description:
        "Creates a transformation or replaces an already existing transformation under an existing streaming job from PUT " +
        `${TRANSFORMATION_PATH}.`,
      method: "PUT",
      path: TRANSFORMATION_PATH,
      operationId: "Transformations_CreateOrReplace",
      inputSchema: createOrReplaceSchema,
      handler: (input) =>
        run(createOrReplaceSchema, input, async (parsed): Promise<Transformation> =>
          client.transformationsCreateOrReplace({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            transformationName: parsed.transformationName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            body: parsed.body,
          })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
