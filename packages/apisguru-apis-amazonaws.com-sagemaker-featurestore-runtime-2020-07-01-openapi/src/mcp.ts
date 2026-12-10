import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BatchGetRecordResponse,
  type ClientOptions,
  type GetRecordResponse,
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

/** Semantic MCP server exposing every operation of the Feature Store Runtime API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-sagemaker-featurestore-runtime-2020-07-01-openapi";
const SERVER_VERSION = "0.0.1";

const featureGroupName = z
  .string()
  .min(1)
  .max(150)
  .describe("Name or ARN of the feature group");

const valueAsString = z
  .string()
  .max(358400)
  .describe("Record identifier or feature value, in string format");

const targetStore = z.enum(["OnlineStore", "OfflineStore"]).describe("Store targeted by the operation");

const expirationTimeResponse = z
  .enum(["Enabled", "Disabled"])
  .describe("Request ExpiresAt in the response when Enabled");

const batchGetRecordSchema = z
  .object({
    Identifiers: z
      .array(
        z
          .object({
            FeatureGroupName: featureGroupName,
            RecordIdentifiersValueAsString: z.array(valueAsString).min(1).max(100),
            FeatureNames: z.array(z.string().min(1).max(64)).min(1).optional(),
          })
          .strict()
      )
      .min(1)
      .max(10)
      .describe("Feature group names, record identifiers and optional feature filters"),
    ExpirationTimeResponse: expirationTimeResponse.optional(),
  })
  .strict();

const deleteRecordSchema = z
  .object({
    FeatureGroupName: featureGroupName,
    RecordIdentifierValueAsString: valueAsString,
    EventTime: valueAsString.describe("Timestamp of the deletion event"),
    TargetStores: z.array(targetStore).min(1).max(2).optional(),
    DeletionMode: z.enum(["SoftDelete", "HardDelete"]).optional(),
  })
  .strict();

const getRecordSchema = z
  .object({
    FeatureGroupName: featureGroupName,
    RecordIdentifierValueAsString: valueAsString,
    FeatureName: z.array(z.string().min(1).max(64)).min(1).optional(),
    ExpirationTimeResponse: expirationTimeResponse.optional(),
  })
  .strict();

const putRecordSchema = z
  .object({
    FeatureGroupName: featureGroupName,
    Record: z
      .array(
        z
          .object({
            FeatureName: z.string().min(1).max(64),
            ValueAsString: valueAsString,
          })
          .strict()
      )
      .min(1)
      .describe("Full record to write; feature values not listed are overwritten"),
    TargetStores: z.array(targetStore).min(1).max(2).optional(),
    TtlDuration: z
      .object({
        Unit: z.enum(["Seconds", "Minutes", "Hours", "Days", "Weeks"]),
        Value: z.number().int().min(1),
      })
      .strict()
      .optional(),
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
      name: "batch_get_record",
      description:
        "Retrieve a batch of records from one or more feature groups via POST /BatchGetRecord, returning records, per-record errors and unprocessed identifiers.",
      method: "POST",
      path: "/BatchGetRecord",
      operationId: "BatchGetRecord",
      inputSchema: batchGetRecordSchema,
      handler: (input) =>
        run(batchGetRecordSchema, input, async (parsed): Promise<BatchGetRecordResponse> =>
          client.batchGetRecord(parsed)
        ),
    },
    {
      name: "delete_record",
      description:
        "Delete a record from a feature group via DELETE /FeatureGroup/{FeatureGroupName}, using SoftDelete (default) or HardDelete.",
      method: "DELETE",
      path: "/FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString&EventTime",
      operationId: "DeleteRecord",
      inputSchema: deleteRecordSchema,
      handler: (input) =>
        run(deleteRecordSchema, input, async (parsed): Promise<string> => {
          await client.deleteRecord(parsed);
          return "deleted";
        }),
    },
    {
      name: "get_record",
      description:
        "Get the latest record of a feature group from the OnlineStore via GET /FeatureGroup/{FeatureGroupName}, optionally filtered to specific feature names.",
      method: "GET",
      path: "/FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString",
      operationId: "GetRecord",
      inputSchema: getRecordSchema,
      handler: (input) =>
        run(getRecordSchema, input, async (parsed): Promise<GetRecordResponse> => client.getRecord(parsed)),
    },
    {
      name: "put_record",
      description:
        "Ingest a record into a feature group via PUT /FeatureGroup/{FeatureGroupName}, optionally targeting specific stores and setting a record-level TTL.",
      method: "PUT",
      path: "/FeatureGroup/{FeatureGroupName}",
      operationId: "PutRecord",
      inputSchema: putRecordSchema,
      handler: (input) =>
        run(putRecordSchema, input, async (parsed): Promise<string> => {
          await client.putRecord({ FeatureGroupName: parsed.FeatureGroupName }, {
            Record: parsed.Record,
            TargetStores: parsed.TargetStores,
            TtlDuration: parsed.TtlDuration,
          });
          return "stored";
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
