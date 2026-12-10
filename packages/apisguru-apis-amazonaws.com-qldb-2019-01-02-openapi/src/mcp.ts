/**
 * Semantic MCP server for Amazon QLDB (2019-01-02).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  QldbClient,
  type GetBlockInput,
  type GetRevisionInput,
  type JsonObject,
  type PaginationInput,
  type QldbOperation,
} from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: QldbClient) => Promise<unknown>;
}

const LEDGER_NAME = z.string().min(1).max(32).describe("The name of the ledger.");
const UNIQUE_ID = z
  .string()
  .min(22)
  .max(22)
  .describe("A UUID represented in Base62-encoded text.");
const RESOURCE_ARN = z
  .string()
  .min(20)
  .max(1600)
  .describe("The Amazon Resource Name of a QLDB resource.");
const TIMESTAMP = z
  .string()
  .min(1)
  .describe("An ISO 8601 UTC date and time, for example 2019-06-13T21:36:34Z.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The maximum number of results to return in a single request.");
const NEXT_TOKEN = z
  .string()
  .min(4)
  .max(1024)
  .optional()
  .describe("Pagination token from a previous truncated response.");
const PAGINATION_LIMIT = z
  .string()
  .optional()
  .describe("Pagination limit as a string, as described by the OpenAPI document.");
const PAGINATION_TOKEN = z
  .string()
  .optional()
  .describe("Pagination token as a string, as described by the OpenAPI document.");
const TAGS = z
  .record(z.string().max(128).nullable())
  .describe("Key-value pairs of tags; keys and values are case sensitive.");
const TAG_KEYS = z
  .array(z.string().min(1).max(128))
  .max(200)
  .describe("The tag keys to remove.");
const VALUE_HOLDER = z
  .object({ IonText: z.string().min(1).max(1048576).optional() })
  .describe("A structure that holds a value in one of several encoding formats.");
const PERMISSIONS_MODE = z
  .enum(["ALLOW_ALL", "STANDARD"])
  .describe("The permissions mode of the ledger.");

const PAGINATION_SHAPE = {
  max_results: MAX_RESULTS,
  next_token: NEXT_TOKEN,
  MaxResults: PAGINATION_LIMIT,
  NextToken: PAGINATION_TOKEN,
};

interface ToolSpec {
  readonly name: QldbOperation;
  readonly summary: string;
  readonly method: string;
  readonly path: string;
  readonly shape: z.ZodRawShape;
  readonly run: (input: JsonObject, client: QldbClient) => Promise<unknown>;
}

const PAGINATION_KEYS = ["max_results", "next_token", "MaxResults", "NextToken"] as const;

function paged(input: JsonObject): PaginationInput {
  const out: PaginationInput = {};
  for (const key of PAGINATION_KEYS) {
    const value = input[key];
    if (key === "max_results" && typeof value === "number") {
      out.max_results = value;
    } else if (typeof value === "string") {
      if (key === "next_token") {
        out.next_token = value;
      } else if (key === "MaxResults") {
        out.MaxResults = value;
      } else if (key === "NextToken") {
        out.NextToken = value;
      }
    }
  }
  return out;
}

function asString(value: unknown): string {
  return String(value);
}

function tagBody(input: JsonObject): { Tags: Record<string, string | null> } {
  return { Tags: input.Tags as Record<string, string | null> };
}

function blockInput(input: JsonObject): GetBlockInput {
  return {
    BlockAddress: input.BlockAddress as GetBlockInput["BlockAddress"],
    ...(input.DigestTipAddress === undefined
      ? {}
      : { DigestTipAddress: input.DigestTipAddress as GetBlockInput["DigestTipAddress"] }),
  };
}

function revisionInput(input: JsonObject): GetRevisionInput {
  return {
    BlockAddress: input.BlockAddress as GetRevisionInput["BlockAddress"],
    DocumentId: asString(input.DocumentId),
    ...(input.DigestTipAddress === undefined
      ? {}
      : { DigestTipAddress: input.DigestTipAddress as GetRevisionInput["DigestTipAddress"] }),
  };
}

const TOOL_SPECS: ReadonlyArray<ToolSpec> = [
  {
    name: "CancelJournalKinesisStream",
    summary: "Ends a QLDB journal stream that is currently ACTIVE.",
    method: "DELETE",
    path: "/ledgers/{name}/journal-kinesis-streams/{streamId}",
    shape: { name: LEDGER_NAME, streamId: UNIQUE_ID },
    run: (input, client) =>
      client.cancelJournalKinesisStream(asString(input.name), asString(input.streamId)),
  },
  {
    name: "DescribeJournalKinesisStream",
    summary: "Returns detailed information about a QLDB journal stream.",
    method: "GET",
    path: "/ledgers/{name}/journal-kinesis-streams/{streamId}",
    shape: { name: LEDGER_NAME, streamId: UNIQUE_ID },
    run: (input, client) =>
      client.describeJournalKinesisStream(asString(input.name), asString(input.streamId)),
  },
  {
    name: "CreateLedger",
    summary: "Creates a new ledger in the current account and Region.",
    method: "POST",
    path: "/ledgers",
    shape: {
      Name: LEDGER_NAME,
      PermissionsMode: PERMISSIONS_MODE,
      Tags: TAGS.optional(),
      DeletionProtection: z.boolean().optional().describe("Protects the ledger from deletion."),
      KmsKey: z.string().max(1600).optional().describe("KMS key used for encryption at rest."),
    },
    run: (input, client) =>
      client.createLedger({
        Name: asString(input.Name),
        PermissionsMode: input.PermissionsMode as "ALLOW_ALL" | "STANDARD",
        ...(input.Tags === undefined ? {} : { Tags: input.Tags as Record<string, string | null> }),
        ...(input.DeletionProtection === undefined
          ? {}
          : { DeletionProtection: Boolean(input.DeletionProtection) }),
        ...(input.KmsKey === undefined ? {} : { KmsKey: asString(input.KmsKey) }),
      }),
  },
  {
    name: "ListLedgers",
    summary: "Returns all ledgers associated with the account and Region.",
    method: "GET",
    path: "/ledgers",
    shape: { ...PAGINATION_SHAPE },
    run: (input, client) => client.listLedgers(paged(input)),
  },
  {
    name: "DeleteLedger",
    summary: "Deletes a ledger and all of its contents; this action is irreversible.",
    method: "DELETE",
    path: "/ledgers/{name}",
    shape: { name: LEDGER_NAME },
    run: (input, client) => client.deleteLedger(asString(input.name)),
  },
  {
    name: "DescribeLedger",
    summary: "Returns information about a ledger, including state and encryption settings.",
    method: "GET",
    path: "/ledgers/{name}",
    shape: { name: LEDGER_NAME },
    run: (input, client) => client.describeLedger(asString(input.name)),
  },
  {
    name: "UpdateLedger",
    summary: "Updates properties on a ledger, such as deletion protection or the KMS key.",
    method: "PATCH",
    path: "/ledgers/{name}",
    shape: {
      name: LEDGER_NAME,
      DeletionProtection: z.boolean().optional().describe("Protects the ledger from deletion."),
      KmsKey: z.string().max(1600).optional().describe("KMS key used for encryption at rest."),
    },
    run: (input, client) =>
      client.updateLedger(asString(input.name), {
        ...(input.DeletionProtection === undefined
          ? {}
          : { DeletionProtection: Boolean(input.DeletionProtection) }),
        ...(input.KmsKey === undefined ? {} : { KmsKey: asString(input.KmsKey) }),
      }),
  },
  {
    name: "DescribeJournalS3Export",
    summary: "Returns information about a journal export job.",
    method: "GET",
    path: "/ledgers/{name}/journal-s3-exports/{exportId}",
    shape: { name: LEDGER_NAME, exportId: UNIQUE_ID },
    run: (input, client) =>
      client.describeJournalS3Export(asString(input.name), asString(input.exportId)),
  },
  {
    name: "ExportJournalToS3",
    summary: "Exports journal contents within a time range into an S3 bucket.",
    method: "POST",
    path: "/ledgers/{name}/journal-s3-exports",
    shape: {
      name: LEDGER_NAME,
      InclusiveStartTime: TIMESTAMP,
      ExclusiveEndTime: TIMESTAMP,
      S3ExportConfiguration: z
        .object({
          Bucket: z.string().min(3).max(255),
          Prefix: z.string().max(128),
          EncryptionConfiguration: z.object({
            ObjectEncryptionType: z.enum(["SSE_KMS", "SSE_S3", "NO_ENCRYPTION"]),
            KmsKeyArn: z.string().min(20).max(1600).optional(),
          }),
        })
        .describe("The S3 bucket location in which the export job writes."),
      RoleArn: RESOURCE_ARN,
      OutputFormat: z.enum(["ION_BINARY", "ION_TEXT", "JSON"]).optional(),
    },
    run: (input, client) =>
      client.exportJournalToS3(asString(input.name), {
        InclusiveStartTime: asString(input.InclusiveStartTime),
        ExclusiveEndTime: asString(input.ExclusiveEndTime),
        S3ExportConfiguration: input.S3ExportConfiguration as {
          Bucket: string;
          Prefix: string;
          EncryptionConfiguration: {
            ObjectEncryptionType: "SSE_KMS" | "SSE_S3" | "NO_ENCRYPTION";
            KmsKeyArn?: string;
          };
        },
        RoleArn: asString(input.RoleArn),
        ...(input.OutputFormat === undefined
          ? {}
          : { OutputFormat: input.OutputFormat as "ION_BINARY" | "ION_TEXT" | "JSON" }),
      }),
  },
  {
    name: "ListJournalS3ExportsForLedger",
    summary: "Returns all journal export jobs for a specified ledger.",
    method: "GET",
    path: "/ledgers/{name}/journal-s3-exports",
    shape: { name: LEDGER_NAME, ...PAGINATION_SHAPE },
    run: (input, client) =>
      client.listJournalS3ExportsForLedger(asString(input.name), paged(input)),
  },
  {
    name: "GetBlock",
    summary: "Returns a journal block at a specified address, with an optional proof.",
    method: "POST",
    path: "/ledgers/{name}/block",
    shape: {
      name: LEDGER_NAME,
      BlockAddress: VALUE_HOLDER,
      DigestTipAddress: VALUE_HOLDER.optional(),
    },
    run: (input, client) => client.getBlock(asString(input.name), blockInput(input)),
  },
  {
    name: "GetDigest",
    summary: "Returns the digest of a ledger at the latest committed block.",
    method: "POST",
    path: "/ledgers/{name}/digest",
    shape: { name: LEDGER_NAME },
    run: (input, client) => client.getDigest(asString(input.name)),
  },
  {
    name: "GetRevision",
    summary: "Returns a revision of a document, with an optional proof.",
    method: "POST",
    path: "/ledgers/{name}/revision",
    shape: {
      name: LEDGER_NAME,
      BlockAddress: VALUE_HOLDER,
      DocumentId: UNIQUE_ID,
      DigestTipAddress: VALUE_HOLDER.optional(),
    },
    run: (input, client) => client.getRevision(asString(input.name), revisionInput(input)),
  },
  {
    name: "ListJournalKinesisStreamsForLedger",
    summary: "Returns all journal streams for a given ledger.",
    method: "GET",
    path: "/ledgers/{name}/journal-kinesis-streams",
    shape: { name: LEDGER_NAME, ...PAGINATION_SHAPE },
    run: (input, client) =>
      client.listJournalKinesisStreamsForLedger(asString(input.name), paged(input)),
  },
  {
    name: "StreamJournalToKinesis",
    summary: "Creates a journal stream that delivers committed revisions to Kinesis.",
    method: "POST",
    path: "/ledgers/{name}/journal-kinesis-streams",
    shape: {
      name: LEDGER_NAME,
      RoleArn: RESOURCE_ARN,
      InclusiveStartTime: TIMESTAMP,
      KinesisConfiguration: z.object({
        StreamArn: z.string().min(20).max(1600).optional(),
        AggregationEnabled: z.boolean().optional(),
      }),
      StreamName: LEDGER_NAME,
      Tags: TAGS.optional(),
      ExclusiveEndTime: TIMESTAMP.optional(),
    },
    run: (input, client) =>
      client.streamJournalToKinesis(asString(input.name), {
        RoleArn: asString(input.RoleArn),
        InclusiveStartTime: asString(input.InclusiveStartTime),
        KinesisConfiguration: input.KinesisConfiguration as {
          StreamArn?: string;
          AggregationEnabled?: boolean;
        },
        StreamName: asString(input.StreamName),
        ...(input.Tags === undefined ? {} : { Tags: input.Tags as Record<string, string | null> }),
        ...(input.ExclusiveEndTime === undefined
          ? {}
          : { ExclusiveEndTime: asString(input.ExclusiveEndTime) }),
      }),
  },
  {
    name: "ListJournalS3Exports",
    summary: "Returns all journal export jobs for all ledgers of the account and Region.",
    method: "GET",
    path: "/journal-s3-exports",
    shape: { ...PAGINATION_SHAPE },
    run: (input, client) => client.listJournalS3Exports(paged(input)),
  },
  {
    name: "ListTagsForResource",
    summary: "Returns all tags for a specified QLDB resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    shape: { resourceArn: RESOURCE_ARN },
    run: (input, client) => client.listTagsForResource(asString(input.resourceArn)),
  },
  {
    name: "TagResource",
    summary: "Adds one or more tags to a specified QLDB resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    shape: { resourceArn: RESOURCE_ARN, Tags: TAGS },
    run: (input, client) => client.tagResource(asString(input.resourceArn), tagBody(input)),
  },
  {
    name: "UntagResource",
    summary: "Removes one or more tags from a specified QLDB resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    shape: { resourceArn: RESOURCE_ARN, tagKeys: TAG_KEYS },
    run: (input, client) =>
      client.untagResource(asString(input.resourceArn), input.tagKeys as string[]),
  },
  {
    name: "UpdateLedgerPermissionsMode",
    summary: "Updates the permissions mode of a ledger.",
    method: "PATCH",
    path: "/ledgers/{name}/permissions-mode",
    shape: { name: LEDGER_NAME, PermissionsMode: PERMISSIONS_MODE },
    run: (input, client) =>
      client.updateLedgerPermissionsMode(asString(input.name), {
        PermissionsMode: input.PermissionsMode as "ALLOW_ALL" | "STANDARD",
      }),
  },
];

function buildTool(spec: ToolSpec): McpTool {
  const schema = z.object(spec.shape).strict();
  return {
    name: spec.name,
    description: `${spec.summary} Calls ${spec.method} ${spec.path}.`,
    method: spec.method,
    path: spec.path,
    inputSchema: schema,
    handler: (input: unknown, client?: QldbClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      return spec.run(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = TOOL_SPECS.map(buildTool);

let sharedClient: QldbClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): QldbClient {
  if (sharedClient === null) {
    sharedClient = new QldbClient();
  }
  return sharedClient;
}

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: QldbClient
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
