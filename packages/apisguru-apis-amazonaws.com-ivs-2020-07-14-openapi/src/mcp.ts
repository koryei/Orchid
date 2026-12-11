/**
 * Semantic MCP server for the Amazon Interactive Video Service API
 * (ivs, 2020-07-14).
 *
 * Every OpenAPI operation becomes one MCP tool. The tools are generated from
 * the SDK endpoint table, and each tool's Zod input schema is generated from
 * the operation's path parameters plus its JSON body keys, so schemas stay
 * strict without ever being typed out by hand.
 */
import { z } from "zod";
import { IvsClient, SDK_ENDPOINTS, type JsonObject } from "./client";
import { appendQuery, type QueryValue } from "./url";
import {
  assertSafePathValue,
  assertSafePayload,
  isDangerousKey,
  nullProto,
  ownValue,
} from "./safety";

const arn = z
  .string()
  .min(1)
  .max(128)
  .describe("An Amazon Resource Name (ARN) identifying the target resource.");

const pagination = {
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .describe("Maximum number of results to return in this page (1-100).")
    .optional(),
  nextToken: z
    .string()
    .max(1024)
    .describe("Pagination token returned by a previous truncated list response.")
    .optional(),
};

const channelArn = z
  .string()
  .min(1)
  .max(128)
  .describe("ARN of the channel, e.g. arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG.");

const latencyMode = z
  .enum(["NORMAL", "LOW"])
  .describe("Channel latency mode: NORMAL for Full HD delivery, LOW for near-real-time.")
  .optional();

const channelType = z
  .enum(["BASIC", "STANDARD", "ADVANCED_SD", "ADVANCED_HD"])
  .describe("Channel type, which determines the allowable resolution and bitrate.")
  .optional();

const preset = z
  .enum(["HIGHER_BANDWIDTH_DELIVERY", "CONSTRAINED_BANDWIDTH_DELIVERY"])
  .describe("Optional transcode preset, selectable only for ADVANCED channel types.")
  .optional();

const channelName = z
  .string()
  .max(128)
  .regex(/^[a-zA-Z0-9-_]*$/)
  .describe("Channel name, up to 128 characters of letters, digits, hyphens and underscores.")
  .optional();

const recordingConfigurationArn = z
  .string()
  .max(128)
  .describe("Recording-configuration ARN, or an empty string to disable recording.")
  .optional();

const tags = z
  .record(z.string().max(128), z.string().max(256))
  .describe("A map of at most 50 tag keys to tag values.")
  .optional();

const viewerVersion = z
  .number()
  .int()
  .min(0)
  .describe("Revoke all viewer session versions less than or equal to this one.")
  .optional();

/** Path parameters of the tag operations, keyed by the placeholder name. */
const PATH_PARAMS: Record<string, z.ZodTypeAny> = { resourceArn: arn };

/** Query parameters per operation: they are appended, never sent in the body. */
const QUERY_PARAMS: Record<string, Record<string, z.ZodTypeAny>> = {
  UntagResource: {
    tagKeys: z
      .array(z.string().min(1).max(128))
      .max(50)
      .describe("Array of tag keys to be removed."),
  },
};

/** JSON body fields per operation; the body itself is always optional. */
const BODY_FIELDS: Record<string, Record<string, z.ZodTypeAny>> = {
  BatchGetChannel: {
    arns: z.array(arn).min(1).max(50).describe("Array of ARNs, one per channel."),
  },
  BatchGetStreamKey: {
    arns: z.array(arn).min(1).max(50).describe("Array of ARNs, one per stream key."),
  },
  BatchStartViewerSessionRevocation: {
    viewerSessions: z
      .array(
        z.object({
          channelArn,
          viewerId: z.string().min(1).max(40).describe("Opaque ID of the viewer session."),
          viewerSessionVersionsLessThanOrEqualTo: viewerVersion,
        })
      )
      .min(1)
      .max(20)
      .describe("Array of viewer sessions, one per channel-ARN and viewer-ID pair."),
  },
  CreateChannel: {
    authorized: z.boolean().describe("Whether the channel is private.").optional(),
    insecureIngest: z.boolean().describe("Whether insecure RTMP ingest is allowed.").optional(),
    latencyMode,
    name: channelName,
    preset,
    recordingConfigurationArn,
    tags,
    type: channelType,
  },
  CreateRecordingConfiguration: {
    destinationConfiguration: z
      .object({
        s3: z
          .object({ bucketName: z.string().min(3).max(63).describe("S3 bucket name.") })
          .describe("An S3 destination where recorded videos will be stored.")
          .optional(),
      })
      .describe("A complex type that describes where recorded videos will be stored."),
    name: channelName,
    recordingReconnectWindowSeconds: z
      .number()
      .int()
      .min(0)
      .max(300)
      .describe("Reconnect window in seconds.")
      .optional(),
    renditionConfiguration: z
      .object({
        renditionSelection: z.enum(["ALL", "NONE", "CUSTOM"]).optional(),
        renditions: z.array(z.enum(["FULL_HD", "HD", "SD", "LOWEST_RESOLUTION"])).optional(),
      })
      .describe("Object that describes which renditions should be recorded for a stream.")
      .optional(),
    tags,
    thumbnailConfiguration: z
      .object({
        recordingMode: z.enum(["DISABLED", "INTERVAL"]).optional(),
        resolution: z.enum(["FULL_HD", "HD", "SD", "LOWEST_RESOLUTION"]).optional(),
        storage: z.array(z.enum(["SEQUENTIAL", "LATEST"])).optional(),
        targetIntervalSeconds: z.number().int().min(1).max(60).optional(),
      })
      .describe("Configuration of thumbnails for recorded video.")
      .optional(),
  },
  CreateStreamKey: { channelArn, tags },
  DeleteChannel: { arn: arn.describe("ARN of the channel to be deleted.") },
  DeletePlaybackKeyPair: { arn: arn.describe("ARN of the key pair to be deleted.") },
  DeleteRecordingConfiguration: {
    arn: arn.describe("ARN of the recording configuration to be deleted."),
  },
  DeleteStreamKey: { arn: arn.describe("ARN of the stream key to be deleted.") },
  GetChannel: { arn: arn.describe("ARN of the channel for which configuration is retrieved.") },
  GetPlaybackKeyPair: { arn: arn.describe("ARN of the key pair to be returned.") },
  GetRecordingConfiguration: {
    arn: arn.describe("ARN of the recording configuration to be retrieved."),
  },
  GetStream: { channelArn: channelArn.describe("Channel ARN for the stream to be accessed.") },
  GetStreamKey: { arn: arn.describe("ARN for the stream key to be retrieved.") },
  GetStreamSession: {
    channelArn,
    streamId: z
      .string()
      .min(26)
      .max(26)
      .regex(/^st-[a-zA-Z0-9]+$/)
      .describe("Unique identifier of a live or previous stream.")
      .optional(),
  },
  ImportPlaybackKeyPair: {
    name: channelName,
    publicKeyMaterial: z.string().min(1).max(4096).describe("The public portion of a key pair."),
    tags,
  },
  ListChannels: {
    filterByName: channelName,
    filterByRecordingConfigurationArn: recordingConfigurationArn,
    ...pagination,
  },
  ListPlaybackKeyPairs: { ...pagination },
  ListRecordingConfigurations: { ...pagination },
  ListStreamKeys: { channelArn, ...pagination },
  ListStreamSessions: { channelArn, ...pagination },
  ListStreams: {
    filterBy: z
      .object({ health: z.enum(["HEALTHY", "STARVING", "UNKNOWN"]).optional() })
      .describe("Object specifying the stream attribute on which to filter.")
      .optional(),
    ...pagination,
  },
  PutMetadata: {
    channelArn,
    metadata: z.string().min(1).max(1024).describe("Metadata to insert into the stream, max 1 KB."),
  },
  StartViewerSessionRevocation: {
    channelArn,
    viewerId: z.string().min(1).max(40).describe("Opaque ID of the viewer session."),
    viewerSessionVersionsLessThanOrEqualTo: viewerVersion,
  },
  StopStream: { channelArn: channelArn.describe("ARN of the channel whose stream is stopped.") },
  TagResource: {
    tags: z
      .record(z.string().max(128), z.string().max(256))
      .describe("Array of tags to be added or updated."),
  },
  UpdateChannel: {
    arn: arn.describe("ARN of the channel to be updated."),
    authorized: z.boolean().describe("Whether the channel is private.").optional(),
    insecureIngest: z.boolean().describe("Whether insecure RTMP ingest is allowed.").optional(),
    latencyMode,
    name: channelName,
    preset,
    recordingConfigurationArn,
    type: channelType,
  },
};

/** Human-readable summary of each operation, used as the tool description. */
const DESCRIPTIONS: Record<string, string> = {
  BatchGetChannel: "Performs GetChannel on multiple channel ARNs simultaneously.",
  BatchGetStreamKey: "Performs GetStreamKey on multiple stream-key ARNs simultaneously.",
  BatchStartViewerSessionRevocation:
    "Performs StartViewerSessionRevocation on multiple channel ARN and viewer ID pairs.",
  CreateChannel: "Creates a new channel and an associated stream key to start streaming.",
  CreateRecordingConfiguration: "Creates a recording configuration to enable recording to S3.",
  CreateStreamKey: "Creates a stream key for the specified channel ARN.",
  DeleteChannel: "Deletes the specified channel and its associated stream keys.",
  DeletePlaybackKeyPair: "Deletes a specified playback authorization key pair.",
  DeleteRecordingConfiguration: "Deletes the recording configuration for the specified ARN.",
  DeleteStreamKey: "Deletes the stream key for the specified ARN.",
  GetChannel: "Gets the channel configuration for the specified channel ARN.",
  GetPlaybackKeyPair: "Gets a playback authorization key pair and returns its ARN and fingerprint.",
  GetRecordingConfiguration: "Gets the recording configuration for the specified ARN.",
  GetStream: "Gets information about the active stream on a specified channel.",
  GetStreamKey: "Gets stream-key information for a specified ARN.",
  GetStreamSession: "Gets metadata on a specified stream.",
  ImportPlaybackKeyPair: "Imports the public portion of a new key pair and returns its ARN.",
  ListChannels: "Gets summary information about all channels in your account.",
  ListPlaybackKeyPairs: "Gets summary information about playback key pairs.",
  ListRecordingConfigurations: "Gets summary information about all recording configurations.",
  ListStreamKeys: "Gets summary information about stream keys for the specified channel.",
  ListStreamSessions: "Gets a summary of current and previous streams for a channel.",
  ListStreams: "Gets summary information about live streams in your account.",
  ListTagsForResource: "Gets information about Amazon Web Services tags for the specified ARN.",
  TagResource: "Adds or updates tags for the Amazon Web Services resource with the ARN.",
  PutMetadata: "Inserts metadata into the active stream of the specified channel.",
  StartViewerSessionRevocation: "Starts revoking the viewer session for a channel and viewer.",
  StopStream: "Disconnects the incoming RTMPS stream for the specified channel.",
  UntagResource: "Removes tags from the resource with the specified ARN.",
  UpdateChannel: "Updates a channel's configuration.",
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: IvsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IvsClient) => Promise<unknown>;
}

let sharedClient: IvsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IvsClient {
  if (sharedClient === null) {
    sharedClient = new IvsClient();
  }
  return sharedClient;
}

/** Shortest number of leading bytes a redaction keeps of a secret. */
const KEEP = 1;

/**
 * Replaces every secret in a message, keeping a short prefix so the error stays
 * debuggable without ever being replayable.
 */
function scrub(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length === 0) {
      continue;
    }
    out = out.split(secret).join(`${secret.slice(0, KEEP)}[redacted]`);
  }
  return out;
}

/** Turns a Zod failure into one message that never echoes the input value. */
function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.map(String).join(".") || "input"}: ${issue.message}`)
    .join("; ");
}

/** Validates `input` against `schema`, refusing pollution and echoing no value. */
function parseInput(schema: z.ZodTypeAny, input: unknown): JsonObject {
  assertSafePayload(input);
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Error(`Invalid MCP input: ${describeIssues(result.error)}`);
  }
  const parsed: unknown = result.data;
  return parsed !== null && typeof parsed === "object" ? (parsed as JsonObject) : {};
}

/** Builds the schema from a row's path placeholders, query params and body fields. */
function schemaFor(operationId: string, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      shape[name] = ownValue<z.ZodTypeAny>(PATH_PARAMS, name) ??
        z.string().min(1).max(2048).describe(`Path parameter ${name}.`);
    }
  }
  Object.assign(
    shape,
    ownValue<Record<string, z.ZodTypeAny>>(QUERY_PARAMS, operationId) ?? {},
    ownValue<Record<string, z.ZodTypeAny>>(BODY_FIELDS, operationId) ?? {}
  );
  return z.object(shape).strict();
}

/** Dispatches one call: path placeholders are encoded, query keys are appended. */
function dispatch(
  client: IvsClient,
  operationId: string,
  method: string,
  path: string,
  input: JsonObject
): Promise<unknown> {
  const rest: JsonObject = { ...input };
  let concrete = path;
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    const value = String(ownValue<unknown>(rest, name) ?? "");
    delete rest[name];
    assertSafePathValue(value);
    concrete = concrete.split(`{${name}}`).join(encodeURIComponent(value));
  }
  const query: Record<string, QueryValue> = nullProto<QueryValue>();
  const queryKeys = ownValue<Record<string, z.ZodTypeAny>>(QUERY_PARAMS, operationId) ?? {};
  for (const key of Object.keys(queryKeys)) {
    query[key] = ownValue<QueryValue>(rest, key);
    delete rest[key];
  }
  const body: JsonObject = nullProto<unknown>();
  for (const [key, value] of Object.entries(rest)) {
    if (isDangerousKey(key)) {
      throw new Error("Refusing a prototype-polluting payload");
    }
    body[key] = value;
  }
  const payload = Object.keys(body).length > 0 ? body : undefined;
  return client.send(operationId, method, appendQuery(concrete, query), payload);
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(({ method, path, operationId }) => {
  const inputSchema = schemaFor(operationId, path);
  return {
    name: operationId,
    description: ownValue<string>(DESCRIPTIONS, operationId) ??
      `${method} ${path} operation of the IVS API.`,
    method,
    path,
    inputSchema,
    handler: async (input: unknown, client?: IvsClient): Promise<unknown> => {
      const parsed = parseInput(inputSchema, input);
      try {
        return await dispatch(client ?? getSharedClient(), operationId, method, path, parsed);
      } catch (error) {
        // Error messages are scrubbed of everything that looks like a secret:
        // the values of auth-ish fields the caller supplied in this call.
        const secrets: string[] = [];
        for (const key of Object.keys(parsed)) {
          if (/token|secret|key|password|authorization|credential/i.test(key)) {
            const value = ownValue<unknown>(parsed, key);
            if (typeof value === "string") {
              secrets.push(value);
            }
          }
        }
        const message = error instanceof Error ? error.message : "MCP tool call failed";
        throw new Error(scrub(message, secrets));
      }
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: IvsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name.slice(0, 64)}`);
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
