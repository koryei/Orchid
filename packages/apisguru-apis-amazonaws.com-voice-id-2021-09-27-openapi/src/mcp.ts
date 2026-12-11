/**
 * Semantic MCP server for Amazon Connect Voice ID (2021-09-27).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  VoiceIdClient,
  endpointFor,
  type EnrollmentConfig,
  type InputDataConfig,
  type JobStatus,
  type JsonObject,
  type OutputDataConfig,
  type PageQuery,
  type RegistrationConfig,
  type Tag,
  type VoiceIdInput,
  type VoiceIdOperation,
} from "./client";

const ALNUM22 = z
  .string()
  .length(22)
  .regex(/^[a-zA-Z0-9]{22}$/);
const DOMAIN_ID = ALNUM22.describe(
  "Identifier of the Voice ID domain, 22 alphanumeric characters."
);
const WATCHLIST_ID = ALNUM22.describe(
  "Identifier of the watchlist, 22 alphanumeric characters."
);
const JOB_ID = ALNUM22.describe("Identifier of a batch job, 22 alphanumeric characters.");
const FRAUDSTER_ID = z
  .string()
  .length(25)
  .regex(/^id#[a-zA-Z0-9]{22}$/)
  .describe("Service-generated fraudster identifier of the form id# followed by 22 characters.");
const SPEAKER_ID = z
  .string()
  .min(1)
  .max(256)
  .regex(/^(id#[a-zA-Z0-9]{22}|[a-zA-Z0-9][a-zA-Z0-9_-]*)$/)
  .describe("Customer-provided speaker identifier, or a service-generated id# identifier.");
const RESOURCE_ARN = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:aws(-[^:]+)?:voiceid.+:[0-9]{12}:domain\/[a-zA-Z0-9]{22}$/)
  .describe("Amazon Resource Name of a Voice ID domain resource.");
const CLIENT_TOKEN = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .optional()
  .describe("Idempotency token so retries of the same call are deduplicated.");
const NEXT_TOKEN = z
  .string()
  .max(8192)
  .optional()
  .describe("Opaque pagination token returned by a previous truncated listing.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results returned in one page.");
const JOB_STATUS = z
  .enum(["SUBMITTED", "IN_PROGRESS", "COMPLETED", "COMPLETED_WITH_ERRORS", "FAILED"])
  .optional()
  .describe("Filter the listed batch jobs by status.");
const KMS_KEY_ID = z
  .string()
  .min(1)
  .max(2048)
  .describe("Identifier of the KMS key used to encrypt data stored by Voice ID.");
const DESCRIPTION = z
  .string()
  .min(1)
  .max(1024)
  .optional()
  .describe("Human readable description of the resource.");
const NAME = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
  .describe("Name of the resource: starts alphanumeric, then letters, digits, '_' or '-'.");
const TAG = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key/value pair attached to a Voice ID resource.");
const TAG_LIST = z.array(TAG).max(200).describe("Tags to attach to the resource.");
const TAG_KEY_LIST = z.array(z.string().min(1).max(128)).max(200).describe("Tag keys to remove.");
const S3_URI = z
  .string()
  .max(1024)
  .regex(/^s3:\/\/[a-z0-9][a-z0-9.-]{1,61}[a-z0-9](\/.*)?$/)
  .describe("S3 location, for example s3://bucket/prefix/file.json.");
const IAM_ROLE_ARN = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:aws(-[^:]+)?:iam::[0-9]{12}:role\/.+$/)
  .describe("IAM role ARN granting Voice ID access to the job input and output buckets.");
const JOB_NAME = NAME.optional().describe("Client-provided name for the batch job.");
const INPUT_DATA_CONFIG = z
  .object({ S3Uri: S3_URI })
  .describe("Input manifest location for the batch job.");
const OUTPUT_DATA_CONFIG = z
  .object({
    KmsKeyId: KMS_KEY_ID.optional().describe("KMS key used to encrypt the job output file."),
    S3Uri: S3_URI.describe("Folder where Voice ID writes the job output file."),
  })
  .describe("Output location and encryption key for the batch job.");
const REGISTRATION_CONFIG = z
  .object({
    DuplicateRegistrationAction: z
      .enum(["SKIP", "REGISTER_AS_NEW"])
      .optional()
      .describe("Action when a fraudster is detected as a duplicate."),
    FraudsterSimilarityThreshold: z
      .number()
      .int()
      .min(0)
      .max(100)
      .optional()
      .describe("Similarity score above which two fraudsters are considered duplicates."),
    WatchlistIds: z
      .array(WATCHLIST_ID)
      .min(1)
      .max(1)
      .optional()
      .describe("Watchlist the registered fraudsters belong to."),
  })
  .describe("Registration behaviour of a fraudster registration job.");
const ENROLLMENT_CONFIG = z
  .object({
    ExistingEnrollmentAction: z
      .enum(["SKIP", "OVERWRITE"])
      .optional()
      .describe("Action when the speaker is already enrolled."),
    FraudDetectionConfig: z
      .object({
        FraudDetectionAction: z
          .enum(["IGNORE", "FAIL"])
          .optional()
          .describe("Action when the speaker is flagged as fraudulent."),
        RiskThreshold: z
          .number()
          .int()
          .min(0)
          .max(100)
          .optional()
          .describe("Risk score above which a speaker is considered a fraudster."),
        WatchlistIds: z
          .array(WATCHLIST_ID)
          .min(1)
          .max(1)
          .optional()
          .describe("Watchlist against which fraud detection is performed."),
      })
      .optional()
      .describe("Fraud detection settings of the enrollment job."),
  })
  .describe("Enrollment behaviour of a speaker enrollment job.");
const SESSION_NAME_OR_ID = z
  .string()
  .min(1)
  .max(36)
  .regex(/^(id#[a-zA-Z0-9]{22}|[a-zA-Z0-9][a-zA-Z0-9_-]*)$/)
  .describe("Session identifier or session name (the Contact-Id) to evaluate.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: VoiceIdClient) => Promise<unknown>;
}

type ToolCall = (client: VoiceIdClient, input: JsonObject) => Promise<unknown>;

interface ToolMeta {
  readonly operationId: VoiceIdOperation;
  readonly summary: string;
  readonly shape: z.ZodRawShape;
  readonly call: ToolCall;
}

const str = (value: unknown): string => String(value);

/** Maps camelCase tool input to the PascalCase pagination fields of the API. */
function page(input: JsonObject): PageQuery {
  const out: PageQuery = {};
  if (input.maxResults !== undefined) {
    out.MaxResults = Number(input.maxResults);
  }
  if (input.nextToken !== undefined) {
    out.NextToken = str(input.nextToken);
  }
  return out;
}

const TOOL_META: ReadonlyArray<ToolMeta> = [
  {
    operationId: "AssociateFraudster",
    summary: "Associates a known fraudster with a watchlist in the same domain.",
    shape: { domainId: DOMAIN_ID, fraudsterId: FRAUDSTER_ID, watchlistId: WATCHLIST_ID },
    call: (c, i) =>
      c.associateFraudster({
        DomainId: str(i.domainId),
        FraudsterId: str(i.fraudsterId),
        WatchlistId: str(i.watchlistId),
      }),
  },
  {
    operationId: "CreateDomain",
    summary: "Creates a domain holding speakers, fraudsters and audio, with a default watchlist.",
    shape: {
      clientToken: CLIENT_TOKEN,
      description: DESCRIPTION,
      name: NAME,
      kmsKeyId: KMS_KEY_ID,
      tags: TAG_LIST.optional(),
    },
    call: (c, i) => {
      const body: VoiceIdInput<"CreateDomain"> = {
        Name: str(i.name),
        ServerSideEncryptionConfiguration: { KmsKeyId: str(i.kmsKeyId) },
      };
      if (i.clientToken !== undefined) {
        body.ClientToken = str(i.clientToken);
      }
      if (i.description !== undefined) {
        body.Description = str(i.description);
      }
      if (Array.isArray(i.tags)) {
        body.Tags = i.tags as Tag[];
      }
      return c.createDomain(body);
    },
  },
  {
    operationId: "CreateWatchlist",
    summary: "Creates a watchlist that fraudsters can be a part of.",
    shape: { clientToken: CLIENT_TOKEN, description: DESCRIPTION, domainId: DOMAIN_ID, name: NAME },
    call: (c, i) => {
      const body: VoiceIdInput<"CreateWatchlist"> = {
        DomainId: str(i.domainId),
        Name: str(i.name),
      };
      if (i.clientToken !== undefined) {
        body.ClientToken = str(i.clientToken);
      }
      if (i.description !== undefined) {
        body.Description = str(i.description);
      }
      return c.createWatchlist(body);
    },
  },
  {
    operationId: "DeleteDomain",
    summary: "Deletes a domain and every resource it contains.",
    shape: { domainId: DOMAIN_ID },
    call: (c, i) => c.deleteDomain({ DomainId: str(i.domainId) }),
  },
  {
    operationId: "DeleteFraudster",
    summary: "Deletes a fraudster and disassociates it from all of its watchlists.",
    shape: { domainId: DOMAIN_ID, fraudsterId: FRAUDSTER_ID },
    call: (c, i) => c.deleteFraudster({ DomainId: str(i.domainId), FraudsterId: str(i.fraudsterId) }),
  },
  {
    operationId: "DeleteSpeaker",
    summary: "Deletes a speaker from a domain.",
    shape: { domainId: DOMAIN_ID, speakerId: SPEAKER_ID },
    call: (c, i) => c.deleteSpeaker({ DomainId: str(i.domainId), SpeakerId: str(i.speakerId) }),
  },
  {
    operationId: "DeleteWatchlist",
    summary: "Deletes a watchlist that no longer contains fraudsters.",
    shape: { domainId: DOMAIN_ID, watchlistId: WATCHLIST_ID },
    call: (c, i) =>
      c.deleteWatchlist({ DomainId: str(i.domainId), WatchlistId: str(i.watchlistId) }),
  },
  {
    operationId: "DescribeDomain",
    summary: "Returns the configuration and status of a domain.",
    shape: { domainId: DOMAIN_ID },
    call: (c, i) => c.describeDomain({ DomainId: str(i.domainId) }),
  },
  {
    operationId: "DescribeFraudster",
    summary: "Returns the watchlists a fraudster belongs to.",
    shape: { domainId: DOMAIN_ID, fraudsterId: FRAUDSTER_ID },
    call: (c, i) =>
      c.describeFraudster({ DomainId: str(i.domainId), FraudsterId: str(i.fraudsterId) }),
  },
  {
    operationId: "DescribeFraudsterRegistrationJob",
    summary: "Returns the status and details of a fraudster registration job.",
    shape: { domainId: DOMAIN_ID, jobId: JOB_ID },
    call: (c, i) =>
      c.describeFraudsterRegistrationJob({ DomainId: str(i.domainId), JobId: str(i.jobId) }),
  },
  {
    operationId: "DescribeSpeaker",
    summary: "Returns the enrollment status of a speaker.",
    shape: { domainId: DOMAIN_ID, speakerId: SPEAKER_ID },
    call: (c, i) => c.describeSpeaker({ DomainId: str(i.domainId), SpeakerId: str(i.speakerId) }),
  },
  {
    operationId: "DescribeSpeakerEnrollmentJob",
    summary: "Returns the status and details of a speaker enrollment job.",
    shape: { domainId: DOMAIN_ID, jobId: JOB_ID },
    call: (c, i) =>
      c.describeSpeakerEnrollmentJob({ DomainId: str(i.domainId), JobId: str(i.jobId) }),
  },
  {
    operationId: "DescribeWatchlist",
    summary: "Returns the configuration of a watchlist.",
    shape: { domainId: DOMAIN_ID, watchlistId: WATCHLIST_ID },
    call: (c, i) =>
      c.describeWatchlist({ DomainId: str(i.domainId), WatchlistId: str(i.watchlistId) }),
  },
  {
    operationId: "DisassociateFraudster",
    summary: "Removes a fraudster from a watchlist, keeping at least one association.",
    shape: { domainId: DOMAIN_ID, fraudsterId: FRAUDSTER_ID, watchlistId: WATCHLIST_ID },
    call: (c, i) =>
      c.disassociateFraudster({
        DomainId: str(i.domainId),
        FraudsterId: str(i.fraudsterId),
        WatchlistId: str(i.watchlistId),
      }),
  },
  {
    operationId: "EvaluateSession",
    summary: "Evaluates a session with authentication and fraud detection results.",
    shape: { domainId: DOMAIN_ID, sessionNameOrId: SESSION_NAME_OR_ID },
    call: (c, i) =>
      c.evaluateSession({ DomainId: str(i.domainId), SessionNameOrId: str(i.sessionNameOrId) }),
  },
  {
    operationId: "ListDomains",
    summary: "Lists the domains of the AWS account with pagination.",
    shape: { maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN },
    call: (c, i) => c.listDomains(page(i)),
  },
  {
    operationId: "ListFraudsterRegistrationJobs",
    summary: "Lists the fraudster registration jobs of a domain, optionally by status.",
    shape: {
      domainId: DOMAIN_ID,
      jobStatus: JOB_STATUS,
      maxResults: MAX_RESULTS,
      nextToken: NEXT_TOKEN,
    },
    call: (c, i) =>
      c.listFraudsterRegistrationJobs({
        DomainId: str(i.domainId),
        JobStatus: i.jobStatus as JobStatus | undefined,
        ...page(i),
      }),
  },
  {
    operationId: "ListFraudsters",
    summary: "Lists the fraudsters of a watchlist, or of the whole domain.",
    shape: {
      domainId: DOMAIN_ID,
      watchlistId: WATCHLIST_ID.optional(),
      maxResults: MAX_RESULTS,
      nextToken: NEXT_TOKEN,
    },
    call: (c, i) =>
      c.listFraudsters({
        DomainId: str(i.domainId),
        WatchlistId: i.watchlistId === undefined ? undefined : str(i.watchlistId),
        ...page(i),
      }),
  },
  {
    operationId: "ListSpeakerEnrollmentJobs",
    summary: "Lists the speaker enrollment jobs of a domain, optionally by status.",
    shape: {
      domainId: DOMAIN_ID,
      jobStatus: JOB_STATUS,
      maxResults: MAX_RESULTS,
      nextToken: NEXT_TOKEN,
    },
    call: (c, i) =>
      c.listSpeakerEnrollmentJobs({
        DomainId: str(i.domainId),
        JobStatus: i.jobStatus as JobStatus | undefined,
        ...page(i),
      }),
  },
  {
    operationId: "ListSpeakers",
    summary: "Lists the speakers of a domain with pagination.",
    shape: { domainId: DOMAIN_ID, maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN },
    call: (c, i) => c.listSpeakers({ DomainId: str(i.domainId), ...page(i) }),
  },
  {
    operationId: "ListTagsForResource",
    summary: "Lists the tags attached to a Voice ID resource.",
    shape: { resourceArn: RESOURCE_ARN },
    call: (c, i) => c.listTagsForResource({ ResourceArn: str(i.resourceArn) }),
  },
  {
    operationId: "ListWatchlists",
    summary: "Lists the watchlists of a domain with pagination.",
    shape: { domainId: DOMAIN_ID, maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN },
    call: (c, i) => c.listWatchlists({ DomainId: str(i.domainId), ...page(i) }),
  },
  {
    operationId: "OptOutSpeaker",
    summary: "Opts a speaker out so no voice embeddings are stored for it.",
    shape: { domainId: DOMAIN_ID, speakerId: SPEAKER_ID },
    call: (c, i) => c.optOutSpeaker({ DomainId: str(i.domainId), SpeakerId: str(i.speakerId) }),
  },
  {
    operationId: "StartFraudsterRegistrationJob",
    summary: "Starts a batch fraudster registration job from an S3 manifest.",
    shape: {
      clientToken: CLIENT_TOKEN,
      dataAccessRoleArn: IAM_ROLE_ARN,
      domainId: DOMAIN_ID,
      inputDataConfig: INPUT_DATA_CONFIG,
      jobName: JOB_NAME,
      outputDataConfig: OUTPUT_DATA_CONFIG,
      registrationConfig: REGISTRATION_CONFIG.optional(),
    },
    call: (c, i) => {
      const body: VoiceIdInput<"StartFraudsterRegistrationJob"> = {
        DataAccessRoleArn: str(i.dataAccessRoleArn),
        DomainId: str(i.domainId),
        InputDataConfig: i.inputDataConfig as InputDataConfig,
        OutputDataConfig: i.outputDataConfig as OutputDataConfig,
      };
      if (i.clientToken !== undefined) {
        body.ClientToken = str(i.clientToken);
      }
      if (i.jobName !== undefined) {
        body.JobName = str(i.jobName);
      }
      if (i.registrationConfig !== undefined) {
        body.RegistrationConfig = i.registrationConfig as RegistrationConfig;
      }
      return c.startFraudsterRegistrationJob(body);
    },
  },
  {
    operationId: "StartSpeakerEnrollmentJob",
    summary: "Starts a batch speaker enrollment job from an S3 manifest.",
    shape: {
      clientToken: CLIENT_TOKEN,
      dataAccessRoleArn: IAM_ROLE_ARN,
      domainId: DOMAIN_ID,
      enrollmentConfig: ENROLLMENT_CONFIG.optional(),
      inputDataConfig: INPUT_DATA_CONFIG,
      jobName: JOB_NAME,
      outputDataConfig: OUTPUT_DATA_CONFIG,
    },
    call: (c, i) => {
      const body: VoiceIdInput<"StartSpeakerEnrollmentJob"> = {
        DataAccessRoleArn: str(i.dataAccessRoleArn),
        DomainId: str(i.domainId),
        InputDataConfig: i.inputDataConfig as InputDataConfig,
        OutputDataConfig: i.outputDataConfig as OutputDataConfig,
      };
      if (i.clientToken !== undefined) {
        body.ClientToken = str(i.clientToken);
      }
      if (i.enrollmentConfig !== undefined) {
        body.EnrollmentConfig = i.enrollmentConfig as EnrollmentConfig;
      }
      if (i.jobName !== undefined) {
        body.JobName = str(i.jobName);
      }
      return c.startSpeakerEnrollmentJob(body);
    },
  },
  {
    operationId: "TagResource",
    summary: "Tags a Voice ID resource with the provided key/value pairs.",
    shape: { resourceArn: RESOURCE_ARN, tags: TAG_LIST },
    call: (c, i) =>
      c.tagResource({
        ResourceArn: str(i.resourceArn),
        Tags: Array.isArray(i.tags) ? (i.tags as Tag[]) : [],
      }),
  },
  {
    operationId: "UntagResource",
    summary: "Removes the given tag keys from a Voice ID resource.",
    shape: { resourceArn: RESOURCE_ARN, tagKeys: TAG_KEY_LIST },
    call: (c, i) =>
      c.untagResource({
        ResourceArn: str(i.resourceArn),
        TagKeys: Array.isArray(i.tagKeys) ? i.tagKeys.map(str) : [],
      }),
  },
  {
    operationId: "UpdateDomain",
    summary: "Updates a domain, replacing all of its attributes.",
    shape: { description: DESCRIPTION, domainId: DOMAIN_ID, name: NAME, kmsKeyId: KMS_KEY_ID },
    call: (c, i) => {
      const body: VoiceIdInput<"UpdateDomain"> = {
        DomainId: str(i.domainId),
        Name: str(i.name),
        ServerSideEncryptionConfiguration: { KmsKeyId: str(i.kmsKeyId) },
      };
      if (i.description !== undefined) {
        body.Description = str(i.description);
      }
      return c.updateDomain(body);
    },
  },
  {
    operationId: "UpdateWatchlist",
    summary: "Updates the name or description of a watchlist.",
    shape: {
      description: DESCRIPTION,
      domainId: DOMAIN_ID,
      name: NAME.optional(),
      watchlistId: WATCHLIST_ID,
    },
    call: (c, i) => {
      const body: VoiceIdInput<"UpdateWatchlist"> = {
        DomainId: str(i.domainId),
        WatchlistId: str(i.watchlistId),
      };
      if (i.description !== undefined) {
        body.Description = str(i.description);
      }
      if (i.name !== undefined) {
        body.Name = str(i.name);
      }
      return c.updateWatchlist(body);
    },
  },
];

function buildTool(meta: ToolMeta): McpTool {
  const endpoint = endpointFor(meta.operationId);
  const schema = z.object(meta.shape).strict();
  return {
    name: meta.operationId,
    description: `${meta.summary} Calls ${endpoint.method} ${endpoint.path}.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: VoiceIdClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      return meta.call(client ?? getSharedClient(), parsed);
    },
  };
}

let sharedClient: VoiceIdClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): VoiceIdClient {
  if (sharedClient === null) {
    sharedClient = new VoiceIdClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = TOOL_META.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: VoiceIdClient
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
