import { z } from "zod";
import {
  ApiError,
  StreamAnalyticsFunctionsClient,
  type Function,
  type FunctionListResult,
  type FunctionRetrieveDefaultDefinitionParameters,
  type FunctionTestResult,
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

/** Semantic MCP server exposing every operation of the Stream Analytics Functions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-streamanalytics-functions-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("GUID which uniquely identifies the Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const jobNameSchema = z.string().min(1).describe("The name of the streaming job.");
const functionNameSchema = z.string().min(1).describe("The name of the function.");

const udfTypeSchema = z.enum(["Scalar"]).describe("The function type.");

const functionBindingSchema = z
  .object({
    type: z.string().optional().describe("Indicates the function binding type."),
  })
  .passthrough()
  .describe(
    "The physical binding of the function, for example the Azure Machine Learning web service endpoint."
  );

const functionInputSchema = z
  .object({
    dataType: z.string().optional().describe("The Azure Stream Analytics data type of the input parameter."),
    isConfigurationParameter: z
      .boolean()
      .optional()
      .describe("True when the input parameter is expected to be a constant."),
  })
  .strict();

const functionOutputSchema = z
  .object({
    dataType: z.string().optional().describe("The Azure Stream Analytics data type of the output."),
  })
  .strict();

const scalarFunctionConfigurationSchema = z
  .object({
    binding: functionBindingSchema.optional(),
    inputs: z.array(functionInputSchema).optional().describe("A list of inputs describing the parameters."),
    output: functionOutputSchema.optional(),
  })
  .strict();

const functionPropertiesSchema = z
  .object({
    etag: z.string().optional().describe("The current entity tag for the function."),
    type: z.string().optional().describe("Indicates the type of function."),
    properties: scalarFunctionConfigurationSchema.optional(),
  })
  .strict();

const functionSchema: z.ZodType<Function> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: functionPropertiesSchema.optional(),
  })
  .strict();

const retrieveDefaultDefinitionParametersSchema: z.ZodType<FunctionRetrieveDefaultDefinitionParameters> = z
  .object({
    bindingType: z
      .string()
      .optional()
      .describe("Indicates the function binding type, for example Microsoft.StreamAnalytics/JavascriptUdf."),
  })
  .passthrough();

const retrieveDefaultDefinitionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    functionName: functionNameSchema,
    body: retrieveDefaultDefinitionParametersSchema.describe(
      "Parameters used to specify the type of function to retrieve the default definition for."
    ),
  })
  .strict();

const functionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    functionName: functionNameSchema,
  })
  .strict();

const listByStreamingJobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    select: z
      .string()
      .optional()
      .describe("The $select OData query parameter; currently only '*' is a valid value."),
  })
  .strict();

const createOrReplaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    functionName: functionNameSchema,
    ifMatch: z
      .string()
      .optional()
      .describe("Omit to always overwrite; send the last-seen ETag to avoid concurrent changes."),
    ifNoneMatch: z
      .string()
      .optional()
      .describe("Set to '*' to allow creation but prevent updates of an existing function."),
    body: functionSchema.describe("The definition of the function to create or replace."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    functionName: functionNameSchema,
    ifMatch: z.string().optional().describe("The ETag of the function to update."),
    body: functionSchema.describe("The properties to overwrite on the existing function."),
  })
  .strict();

const testSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    functionName: functionNameSchema,
    body: functionSchema.optional().describe("The function definition to test; omit to test the existing one."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: StreamAnalyticsFunctionsClient): readonly McpTool[] {
  const functionsPath =
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions";
  const functionPath = `${functionsPath}/{functionName}`;
  return [
    {
      name: "functions_list_by_streaming_job",
      description: "Lists all of the functions under the specified streaming job.",
      method: "GET",
      path: functionsPath,
      operationId: "Functions_ListByStreamingJob",
      inputSchema: listByStreamingJobSchema,
      handler: (input) =>
        run(
          listByStreamingJobSchema,
          input,
          async (parsed): Promise<FunctionListResult> =>
            client.listByStreamingJob(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobName, {
              select: parsed.select,
            })
        ),
    },
    {
      name: "functions_delete",
      description: "Deletes a function from the streaming job.",
      method: "DELETE",
      path: functionPath,
      operationId: "Functions_Delete",
      inputSchema: functionKeySchema,
      handler: (input) =>
        run(functionKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.jobName,
            parsed.functionName
          );
          return null;
        }),
    },
    {
      name: "functions_get",
      description: "Gets details about the specified function.",
      method: "GET",
      path: functionPath,
      operationId: "Functions_Get",
      inputSchema: functionKeySchema,
      handler: (input) =>
        run(
          functionKeySchema,
          input,
          async (parsed): Promise<Function> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobName, parsed.functionName)
        ),
    },
    {
      name: "functions_update",
      description:
        "Partially updates an existing function under an existing streaming job without affecting the rest of the definition.",
      method: "PATCH",
      path: functionPath,
      operationId: "Functions_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<Function> =>
            client.update(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobName,
              parsed.functionName,
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "functions_create_or_replace",
      description: "Creates a function or replaces an already existing function under an existing streaming job.",
      method: "PUT",
      path: functionPath,
      operationId: "Functions_CreateOrReplace",
      inputSchema: createOrReplaceSchema,
      handler: (input) =>
        run(
          createOrReplaceSchema,
          input,
          async (parsed): Promise<Function> =>
            client.createOrReplace(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobName,
              parsed.functionName,
              parsed.body,
              { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch }
            )
        ),
    },
    {
      name: "functions_retrieve_default_definition",
      description: "Retrieves the default definition of a function based on the parameters specified.",
      method: "POST",
      path: `${functionPath}/RetrieveDefaultDefinition`,
      operationId: "Functions_RetrieveDefaultDefinition",
      inputSchema: retrieveDefaultDefinitionSchema,
      handler: (input) =>
        run(
          retrieveDefaultDefinitionSchema,
          input,
          async (parsed): Promise<Function> =>
            client.retrieveDefaultDefinition(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobName,
              parsed.functionName,
              parsed.body
            )
        ),
    },
    {
      name: "functions_test",
      description:
        "Tests whether the information provided for a function is valid, from connection checks to code syntax.",
      method: "POST",
      path: `${functionPath}/test`,
      operationId: "Functions_Test",
      inputSchema: testSchema,
      handler: (input) =>
        run(
          testSchema,
          input,
          async (parsed): Promise<FunctionTestResult | null> =>
            client.test(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobName,
              parsed.functionName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StreamAnalyticsFunctionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StreamAnalyticsFunctionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StreamAnalyticsFunctionsClient());
