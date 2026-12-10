import { z } from "zod";
import {
  ApiError,
  CognitoSyncClient,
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

/** Semantic MCP server exposing every operation of the Cognito Sync API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-cognito-sync-2014-06-30-openapi";
const SERVER_VERSION = "2014-06-30";

const guidSchema = z
  .string()
  .min(1)
  .max(55)
  .regex(/^[\w-]+:[\w-]+$/)
  .describe("Name-spaced GUID such as us-east-1:23EC4050-6AEA-7089-A2DD-08002EXAMPLE");

const datasetNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_.:-]+$/)
  .describe("Dataset name of up to 128 characters (a-z, A-Z, 0-9, '_', '-', '.', ':')");

const deviceIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The unique ID generated for this device by Cognito");

const pathIdentityPoolId = { IdentityPoolId: guidSchema };
const pathIdentity = { IdentityPoolId: guidSchema, IdentityId: guidSchema };
const pathDataset = { ...pathIdentity, DatasetName: datasetNameSchema };
const pathSubscription = { ...pathDataset, DeviceId: deviceIdSchema };

const paginationShape = {
  nextToken: z.string().optional().describe("A pagination token for the next page of results"),
  maxResults: z.number().int().min(1).optional().describe("Maximum number of results to return"),
};

const recordPatchSchema = z
  .object({
    Op: z.enum(["replace", "remove"]).describe("An operation, either replace or remove"),
    Key: z.string().min(1).max(1024).describe("The key associated with the record patch"),
    Value: z.string().max(1048575).optional().describe("The value associated with the record patch"),
    SyncCount: z.number().int().describe("Last known server sync count; 0 if unknown"),
    DeviceLastModifiedDate: z.string().optional().describe("Last modified date of the client device"),
  })
  .strict();

const pushSyncSchema = z
  .object({
    ApplicationArns: z.array(z.string()).optional().describe("SNS platform application ARNs"),
    RoleArn: z
      .string()
      .min(20)
      .max(2048)
      .regex(/^arn:aws:iam::\d+:role\/.*$/)
      .optional()
      .describe("Role allowing Cognito to call SNS on the developer's behalf"),
  })
  .strict();

const cognitoStreamsSchema = z
  .object({
    StreamName: z.string().min(1).max(128).optional().describe("Name of the Cognito stream"),
    RoleArn: z
      .string()
      .min(20)
      .max(2048)
      .regex(/^arn:aws:iam::\d+:role\/.*$/)
      .optional()
      .describe("ARN of the role Cognito assumes to publish to the stream"),
    StreamingStatus: z.enum(["ENABLED", "DISABLED"]).optional().describe("Status of Cognito streams"),
  })
  .strict();

const eventsSchema = z
  .record(z.string())
  .describe("Map of Cognito event names to AWS Lambda function ARNs");

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function define<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
        );
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CognitoSyncClient): readonly McpTool[] {
  return [
    define({
      name: "bulk_publish",
      description:
        "Initiate a bulk publish of all datasets of an identity pool to the configured stream (POST /identitypools/{IdentityPoolId}/bulkpublish).",
      method: "POST",
      path: "/identitypools/{IdentityPoolId}/bulkpublish",
      operationId: "BulkPublish",
      schema: z.object(pathIdentityPoolId).strict(),
      execute: (p) => client.bulkPublish(p),
    }),
    define({
      name: "delete_dataset",
      description:
        "Permanently delete a dataset (DELETE /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}).",
      method: "DELETE",
      path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
      operationId: "DeleteDataset",
      schema: z.object(pathDataset).strict(),
      execute: (p) => client.deleteDataset(p),
    }),
    define({
      name: "describe_dataset",
      description:
        "Get metadata about a dataset (GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}).",
      method: "GET",
      path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
      operationId: "DescribeDataset",
      schema: z.object(pathDataset).strict(),
      execute: (p) => client.describeDataset(p),
    }),
    define({
      name: "update_records",
      description:
        "Post record patches to a dataset using an optimistic sync count (POST /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}).",
      method: "POST",
      path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
      operationId: "UpdateRecords",
      schema: z
        .object({
          ...pathDataset,
          DeviceId: deviceIdSchema.optional(),
          RecordPatches: z.array(recordPatchSchema).optional().describe("A list of patch operations"),
          SyncSessionToken: z
            .string()
            .describe("The SyncSessionToken returned by a previous ListRecords call"),
          clientContext: z
            .string()
            .optional()
            .describe("Device ID sent in the x-amz-Client-Context header"),
        })
        .strict(),
      execute: (p) => client.updateRecords(p),
    }),
    define({
      name: "describe_identity_pool_usage",
      description:
        "Get usage details (such as data storage) of an identity pool (GET /identitypools/{IdentityPoolId}).",
      method: "GET",
      path: "/identitypools/{IdentityPoolId}",
      operationId: "DescribeIdentityPoolUsage",
      schema: z.object(pathIdentityPoolId).strict(),
      execute: (p) => client.describeIdentityPoolUsage(p),
    }),
    define({
      name: "describe_identity_usage",
      description:
        "Get usage information for an identity including dataset count and data usage (GET /identitypools/{IdentityPoolId}/identities/{IdentityId}).",
      method: "GET",
      path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}",
      operationId: "DescribeIdentityUsage",
      schema: z.object(pathIdentity).strict(),
      execute: (p) => client.describeIdentityUsage(p),
    }),
    define({
      name: "get_bulk_publish_details",
      description:
        "Get the status of the last bulk publish for an identity pool (POST /identitypools/{IdentityPoolId}/getBulkPublishDetails).",
      method: "POST",
      path: "/identitypools/{IdentityPoolId}/getBulkPublishDetails",
      operationId: "GetBulkPublishDetails",
      schema: z.object(pathIdentityPoolId).strict(),
      execute: (p) => client.getBulkPublishDetails(p),
    }),
    define({
      name: "get_cognito_events",
      description:
        "Get the events and Lambda functions associated with an identity pool (GET /identitypools/{IdentityPoolId}/events).",
      method: "GET",
      path: "/identitypools/{IdentityPoolId}/events",
      operationId: "GetCognitoEvents",
      schema: z.object(pathIdentityPoolId).strict(),
      execute: (p) => client.getCognitoEvents(p),
    }),
    define({
      name: "set_cognito_events",
      description:
        "Set the Lambda function for a given event type of an identity pool (POST /identitypools/{IdentityPoolId}/events).",
      method: "POST",
      path: "/identitypools/{IdentityPoolId}/events",
      operationId: "SetCognitoEvents",
      schema: z.object({ ...pathIdentityPoolId, Events: eventsSchema }).strict(),
      execute: (p) => client.setCognitoEvents(p),
    }),
    define({
      name: "get_identity_pool_configuration",
      description:
        "Get the configuration settings of an identity pool (GET /identitypools/{IdentityPoolId}/configuration).",
      method: "GET",
      path: "/identitypools/{IdentityPoolId}/configuration",
      operationId: "GetIdentityPoolConfiguration",
      schema: z.object(pathIdentityPoolId).strict(),
      execute: (p) => client.getIdentityPoolConfiguration(p),
    }),
    define({
      name: "set_identity_pool_configuration",
      description:
        "Set push sync and Cognito stream configuration for an identity pool (POST /identitypools/{IdentityPoolId}/configuration).",
      method: "POST",
      path: "/identitypools/{IdentityPoolId}/configuration",
      operationId: "SetIdentityPoolConfiguration",
      schema: z
        .object({
          ...pathIdentityPoolId,
          PushSync: pushSyncSchema.optional(),
          CognitoStreams: cognitoStreamsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.setIdentityPoolConfiguration(p),
    }),
    define({
      name: "list_datasets",
      description:
        "List datasets for an identity (GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets).",
      method: "GET",
      path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets",
      operationId: "ListDatasets",
      schema: z.object({ ...pathIdentity, ...paginationShape }).strict(),
      execute: (p) => client.listDatasets(p),
    }),
    define({
      name: "list_identity_pool_usage",
      description: "List identity pools registered with Cognito (GET /identitypools).",
      method: "GET",
      path: "/identitypools",
      operationId: "ListIdentityPoolUsage",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listIdentityPoolUsage(p),
    }),
    define({
      name: "list_records",
      description:
        "Get paginated records of a dataset, optionally changed after a sync count (GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/records).",
      method: "GET",
      path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/records",
      operationId: "ListRecords",
      schema: z
        .object({
          ...pathDataset,
          lastSyncCount: z.number().int().optional().describe("The last server sync count"),
          syncSessionToken: z.string().optional().describe("A session token"),
          ...paginationShape,
        })
        .strict(),
      execute: (p) => client.listRecords(p),
    }),
    define({
      name: "register_device",
      description:
        "Register a device to receive push sync notifications (POST /identitypools/{IdentityPoolId}/identity/{IdentityId}/device).",
      method: "POST",
      path: "/identitypools/{IdentityPoolId}/identity/{IdentityId}/device",
      operationId: "RegisterDevice",
      schema: z
        .object({
          ...pathIdentity,
          Platform: z.enum(["APNS", "APNS_SANDBOX", "GCM", "ADM"]).describe("The SNS platform type"),
          Token: z.string().describe("The push token"),
        })
        .strict(),
      execute: (p) => client.registerDevice(p),
    }),
    define({
      name: "subscribe_to_dataset",
      description:
        "Subscribe to notifications when a dataset is modified by another device (POST /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}).",
      method: "POST",
      path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}",
      operationId: "SubscribeToDataset",
      schema: z.object(pathSubscription).strict(),
      execute: (p) => client.subscribeToDataset(p),
    }),
    define({
      name: "unsubscribe_from_dataset",
      description:
        "Unsubscribe from dataset modification notifications (DELETE /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}).",
      method: "DELETE",
      path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}",
      operationId: "UnsubscribeFromDataset",
      schema: z.object(pathSubscription).strict(),
      execute: (p) => client.unsubscribeFromDataset(p),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CognitoSyncClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CognitoSyncClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CognitoSyncClient());

export type { ClientOptions };
