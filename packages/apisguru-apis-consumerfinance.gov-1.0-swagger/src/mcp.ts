import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DatasetMetadata,
  type QueryResponse,
  type SliceMetadata,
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

/** Semantic MCP server exposing every operation of the CFPB API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-consumerfinance.gov-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const datasetSchema = z
  .object({
    dataset: z.string().min(1).describe("Name of the dataset, e.g. hmda"),
  })
  .strict();

const conceptSchema = z
  .object({
    concept: z.string().min(1).describe("Name of the concept inside the HMDA dataset"),
  })
  .strict();

const sliceSchema = z
  .object({
    slice: z.string().min(1).describe("Name of the slice inside the HMDA dataset"),
  })
  .strict();

const sliceQuerySchema = z
  .object({
    slice: z.string().min(1).describe("Name of the slice inside the HMDA dataset"),
    select: z.string().min(1).optional().describe("Fields to return, separated by commas"),
    where: z.string().min(1).optional().describe("Conditions to search for, in SQL WHERE style"),
    group: z.string().min(1).optional().describe("Fields to group by, separated by commas"),
    limit: z.number().int().min(0).optional().describe("Records to return, 100 by default, 0 for no limit"),
    offset: z.number().int().min(0).optional().describe("Number of records to skip"),
    orderBy: z
      .string()
      .min(1)
      .optional()
      .describe("Fields to order by, separated by commas, with optional ASC/DESC modifiers"),
    callback: z.string().min(1).optional().describe("JavaScript callback to invoke for JSONP requests"),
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
      name: "get_datasets",
      description: "Get a list of all datasets available from GET /data.",
      method: "GET",
      path: "/data",
      operationId: "getDatasets",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<readonly DatasetMetadata[]> => client.getDatasets()),
    },
    {
      name: "get_dataset_hmda",
      description: "Get metadata for the HMDA dataset from GET /data/hmda.",
      method: "GET",
      path: "/data/hmda",
      operationId: "getDatasetHmda",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<DatasetMetadata> => client.getDatasetHmda()),
    },
    {
      name: "get_concept_hmda",
      description:
        "Get information about a particular concept in the HMDA dataset from GET /data/hmda/concept/{concept}.",
      method: "GET",
      path: "/data/hmda/concept/{concept}",
      operationId: "getConceptHmda",
      inputSchema: conceptSchema,
      handler: (input) =>
        run(conceptSchema, input, async (parsed): Promise<DatasetMetadata> => client.getConceptHmda(parsed.concept)),
    },
    {
      name: "query_slice_hmda",
      description:
        "Query a slice in the HMDA dataset with select/where/group/limit/offset/orderBy options from GET /data/hmda/slice/{slice}.",
      method: "GET",
      path: "/data/hmda/slice/{slice}",
      operationId: "querySliceHmda",
      inputSchema: sliceQuerySchema,
      handler: (input) =>
        run(sliceQuerySchema, input, async (parsed): Promise<QueryResponse> =>
          client.querySliceHmda(parsed.slice, {
            select: parsed.select,
            where: parsed.where,
            group: parsed.group,
            limit: parsed.limit,
            offset: parsed.offset,
            orderBy: parsed.orderBy,
            callback: parsed.callback,
          })
        ),
    },
    {
      name: "get_slice_metadata_hmda",
      description: "Get the metadata for a slice in the HMDA dataset from GET /data/hmda/slice/{slice}/metadata.",
      method: "GET",
      path: "/data/hmda/slice/{slice}/metadata",
      operationId: "getSliceMetadataHmda",
      inputSchema: sliceSchema,
      handler: (input) =>
        run(sliceSchema, input, async (parsed): Promise<SliceMetadata> => client.getSliceMetadataHmda(parsed.slice)),
    },
    {
      name: "get_dataset",
      description: "Get metadata about a dataset by name from GET /data/{dataset}.",
      method: "GET",
      path: "/data/{dataset}",
      operationId: "getDataset",
      inputSchema: datasetSchema,
      handler: (input) =>
        run(datasetSchema, input, async (parsed): Promise<DatasetMetadata> => client.getDataset(parsed.dataset)),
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
