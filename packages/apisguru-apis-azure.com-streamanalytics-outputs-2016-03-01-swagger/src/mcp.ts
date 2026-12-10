import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Output,
  type OutputListResult,
  type OutputTestResult,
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

/** Semantic MCP server exposing every operation of the Stream Analytics Outputs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-streamanalytics-outputs-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const OUTPUTS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs";
const OUTPUT_PATH = `${OUTPUTS_PATH}/{outputName}`;
const OUTPUT_TEST_PATH = `${OUTPUT_PATH}/test`;

const jobPathSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("GUID which uniquely identifies the Microsoft Azure subscription"),
    resourceGroupName: z
      .string()
      .min(1)
      .describe("Name of the resource group that contains the streaming job"),
    jobName: z.string().min(1).describe("Name of the streaming job"),
  })
  .strict();

const outputPathFields = {
  subscriptionId: z.string().min(1).describe("Microsoft Azure subscription GUID"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the streaming job"),
  jobName: z.string().min(1).describe("Streaming job name"),
  outputName: z.string().min(1).describe("Name of the output"),
};

const outputDataSourceSchema = z
  .object({
    type: z
      .string()
      .optional()
      .describe(
        "Microsoft.Sql/Server/Database, Microsoft.Storage/Blob, Microsoft.Storage/Table, Microsoft.Storage/DocumentDB, Microsoft.ServiceBus/EventHub, Microsoft.ServiceBus/Queue, Microsoft.ServiceBus/Topic, Microsoft.DataLake/Accounts or PowerBI"
      ),
    properties: z.record(z.string(), z.unknown()).optional().describe("Data-source specific properties"),
  })
  .strict();

const serializationSchema = z
  .object({
    type: z.string().optional().describe("Serialization type: Avro, Json or Csv"),
    properties: z.record(z.string(), z.unknown()).optional().describe("Serialization specific properties"),
  })
  .strict();

const outputSchema: z.ZodType<Output> = z
  .object({
    id: z.string().optional().describe("Resource id (read-only)"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type (read-only)"),
    properties: z
      .object({
        datasource: outputDataSourceSchema.optional(),
        serialization: serializationSchema.optional(),
        etag: z.string().optional(),
        diagnostics: z
          .object({
            conditions: z
              .array(
                z
                  .object({
                    code: z.string().optional(),
                    message: z.string().optional(),
                    since: z.string().optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listOutputsSchema = jobPathSchema
  .extend({
    select: z
      .string()
      .optional()
      .describe("OData $select query parameter; currently only * is accepted"),
    apiVersion: z.string().optional().describe("Client API version, defaults to 2016-03-01"),
  })
  .strict();

const getOutputSchema = z
  .object({ ...outputPathFields, apiVersion: z.string().optional() })
  .strict();

const deleteOutputSchema = z
  .object({ ...outputPathFields, apiVersion: z.string().optional() })
  .strict();

const updateOutputSchema = z
  .object({
    ...outputPathFields,
    output: outputSchema.describe("Output properties that overwrite the existing output (PATCH semantics)"),
    ifMatch: z.string().optional().describe("ETag of the output for optimistic concurrency"),
    apiVersion: z.string().optional(),
  })
  .strict();

const createOrReplaceOutputSchema = z
  .object({
    ...outputPathFields,
    output: outputSchema.describe("Definition used to create or replace the output"),
    ifMatch: z
      .string()
      .optional()
      .describe("ETag of the output; omit to always overwrite, send the last-seen value to avoid concurrent changes"),
    ifNoneMatch: z
      .string()
      .optional()
      .describe("Set to * to allow creation of a new output but prevent updating an existing one"),
    apiVersion: z.string().optional(),
  })
  .strict();

const testOutputSchema = z
  .object({
    ...outputPathFields,
    output: outputSchema
      .optional()
      .describe("Full output definition to test, or an override merged like a PATCH into the stored output"),
    apiVersion: z.string().optional(),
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
      name: "outputs_list_by_streaming_job",
      description:
        "Lists all of the outputs under the specified streaming job, optionally selecting structural properties with the OData $select parameter.",
      method: "GET",
      path: OUTPUTS_PATH,
      operationId: "Outputs_ListByStreamingJob",
      inputSchema: listOutputsSchema,
      handler: (input) =>
        run(listOutputsSchema, input, async (parsed): Promise<OutputListResult> =>
          client.listOutputs({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            select: parsed.select,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "outputs_delete",
      description: "Deletes an output from the streaming job.",
      method: "DELETE",
      path: OUTPUT_PATH,
      operationId: "Outputs_Delete",
      inputSchema: deleteOutputSchema,
      handler: (input) =>
        run(deleteOutputSchema, input, async (parsed): Promise<string> => {
          await client.deleteOutput({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            outputName: parsed.outputName,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
        }),
    },
    {
      name: "outputs_get",
      description: "Gets details about the specified output, including its data source, serialization and ETag.",
      method: "GET",
      path: OUTPUT_PATH,
      operationId: "Outputs_Get",
      inputSchema: getOutputSchema,
      handler: (input) =>
        run(getOutputSchema, input, async (parsed): Promise<Output> =>
          client.getOutput({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            outputName: parsed.outputName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "outputs_update",
      description:
        "Partially updates an existing output under an existing streaming job without affecting the rest of the job or output definition.",
      method: "PATCH",
      path: OUTPUT_PATH,
      operationId: "Outputs_Update",
      inputSchema: updateOutputSchema,
      handler: (input) =>
        run(updateOutputSchema, input, async (parsed): Promise<Output> =>
          client.updateOutput({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            outputName: parsed.outputName,
            output: parsed.output,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "outputs_create_or_replace",
      description: "Creates an output or replaces an already existing output under an existing streaming job.",
      method: "PUT",
      path: OUTPUT_PATH,
      operationId: "Outputs_CreateOrReplace",
      inputSchema: createOrReplaceOutputSchema,
      handler: (input) =>
        run(createOrReplaceOutputSchema, input, async (parsed): Promise<Output> =>
          client.createOrReplaceOutput({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            outputName: parsed.outputName,
            output: parsed.output,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "outputs_test",
      description: "Tests whether an output's datasource is reachable and usable by the Azure Stream Analytics service.",
      method: "POST",
      path: OUTPUT_TEST_PATH,
      operationId: "Outputs_Test",
      inputSchema: testOutputSchema,
      handler: (input) =>
        run(testOutputSchema, input, async (parsed): Promise<OutputTestResult | null> => {
          const result = await client.testOutput({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            outputName: parsed.outputName,
            output: parsed.output,
            apiVersion: parsed.apiVersion,
          });
          return result ?? null;
        }),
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
