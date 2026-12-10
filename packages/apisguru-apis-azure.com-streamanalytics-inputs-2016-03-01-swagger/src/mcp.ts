import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Input,
  type InputListResult,
  type ResourceTestStatus,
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

/** Semantic MCP server exposing every operation of the Azure Stream Analytics Inputs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-streamanalytics-inputs-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const INPUTS_BASE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs";
const INPUT_BASE = `${INPUTS_BASE}/{inputName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("GUID which uniquely identifies a Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-03-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource");

const jobNameSchema = z.string().min(1).max(256).describe("The name of the streaming job");

const inputNameSchema = z.string().min(1).max(256).describe("The name of the input");

const etagSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The ETag of the input, used for optimistic concurrency");

const serializationSchema = z
  .object({
    type: z.string().min(1).describe("The serialization type (Csv, Json or Avro)"),
    properties: z.record(z.unknown()).optional().describe("Serialization type specific properties"),
  })
  .strict();

const storageAccountSchema = z
  .object({
    accountName: z.string().min(1).optional().describe("The name of the Azure Storage account"),
    accountKey: z.string().min(1).optional().describe("The account key for the Azure Storage account"),
  })
  .strict();

const datasourceSchema = z
  .object({
    type: z.string().min(1).describe("The data source type discriminator"),
    properties: z
      .object({
        container: z.string().min(1).optional(),
        dateFormat: z.string().min(1).optional(),
        timeFormat: z.string().min(1).optional(),
        pathPattern: z.string().optional(),
        sourcePartitionCount: z.number().int().min(1).max(256).optional(),
        storageAccounts: z.array(storageAccountSchema).optional(),
        serviceBusNamespace: z.string().min(1).optional(),
        sharedAccessPolicyKey: z.string().min(1).optional(),
        sharedAccessPolicyName: z.string().min(1).optional(),
        eventHubName: z.string().min(1).optional(),
        consumerGroupName: z.string().min(1).optional(),
        iotHubNamespace: z.string().min(1).optional(),
        endpoint: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const diagnosticsSchema = z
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
  .strict();

const inputPropertiesSchema = z
  .object({
    type: z.string().min(1).describe("Indicates whether the input is a source of reference data or stream data"),
    serialization: serializationSchema.optional(),
    datasource: datasourceSchema.optional(),
    diagnostics: diagnosticsSchema.optional(),
    etag: z.string().optional(),
  })
  .strict();

const inputSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource id"),
    name: z.string().min(1).optional().describe("Resource name"),
    type: z.string().min(1).optional().describe("Resource type"),
    properties: inputPropertiesSchema.optional(),
  })
  .strict();

const jobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listInputsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    select: z.string().min(1).optional().describe("The $select OData query parameter; currently only '*'"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const inputSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    inputName: inputNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const writeInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    inputName: inputNameSchema,
    input: inputSchema,
    ifMatch: etagSchema,
    ifNoneMatch: etagSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    inputName: inputNameSchema,
    input: inputSchema,
    ifMatch: etagSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const testInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    inputName: inputNameSchema,
    input: inputSchema.optional(),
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
      name: "inputs_list_by_streaming_job",
      description: "Lists all of the inputs under the specified streaming job.",
      method: "GET",
      path: INPUTS_BASE,
      operationId: "Inputs_ListByStreamingJob",
      inputSchema: listInputsSchema,
      handler: (input) =>
        run(listInputsSchema, input, async (parsed): Promise<InputListResult> =>
          client.listByStreamingJob(
            { resourceGroupName: parsed.resourceGroupName, jobName: parsed.jobName },
            { select: parsed.select, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "inputs_get",
      description: "Gets details about the specified input.",
      method: "GET",
      path: INPUT_BASE,
      operationId: "Inputs_Get",
      inputSchema: inputSchemaInput,
      handler: (input) =>
        run(inputSchemaInput, input, async (parsed): Promise<Input> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
              inputName: parsed.inputName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "inputs_create_or_replace",
      description: "Creates an input or replaces an already existing input under an existing streaming job.",
      method: "PUT",
      path: INPUT_BASE,
      operationId: "Inputs_CreateOrReplace",
      inputSchema: writeInputSchema,
      handler: (input) =>
        run(writeInputSchema, input, async (parsed): Promise<Input> =>
          client.createOrReplace(
            {
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
              inputName: parsed.inputName,
            },
            parsed.input,
            {
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
              apiVersion: parsed.apiVersion,
            }
          )
        ),
    },
    {
      name: "inputs_update",
      description:
        "Updates an existing input under an existing streaming job, partially updating its properties.",
      method: "PATCH",
      path: INPUT_BASE,
      operationId: "Inputs_Update",
      inputSchema: updateInputSchema,
      handler: (input) =>
        run(updateInputSchema, input, async (parsed): Promise<Input> =>
          client.update(
            {
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
              inputName: parsed.inputName,
            },
            parsed.input,
            { ifMatch: parsed.ifMatch, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "inputs_delete",
      description: "Deletes an input from the streaming job.",
      method: "DELETE",
      path: INPUT_BASE,
      operationId: "Inputs_Delete",
      inputSchema: inputSchemaInput,
      handler: (input) =>
        run(inputSchemaInput, input, async (parsed): Promise<null> => {
          await client.delete(
            {
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
              inputName: parsed.inputName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "inputs_test",
      description: "Tests whether an input's datasource is reachable and usable by the service.",
      method: "POST",
      path: `${INPUT_BASE}/test`,
      operationId: "Inputs_Test",
      inputSchema: testInputSchema,
      handler: (input) =>
        run(testInputSchema, input, async (parsed): Promise<ResourceTestStatus> =>
          client.test(
            {
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
              inputName: parsed.inputName,
            },
            parsed.input,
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
