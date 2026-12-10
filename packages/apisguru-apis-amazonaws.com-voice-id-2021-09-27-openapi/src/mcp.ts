/**
 * Semantic MCP server for Amazon Connect Voice ID (2021-09-27).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  VoiceIdClient,
  type CreateDomainInput,
  type InputDataConfig,
  type JsonObject,
  type OutputDataConfig,
  type RegistrationConfig,
  type StartFraudsterRegistrationJobInput,
  type StartSpeakerEnrollmentJobInput,
  type Tag,
  type UpdateDomainInput,
  type UpdateWatchlistInput,
} from "./client";

const DOMAIN_ID = z
  .string()
  .length(22)
  .regex(/^[a-zA-Z0-9]{22}$/)
  .describe("Identifier of the Voice ID domain, 22 alphanumeric characters.");
const WATCHLIST_ID = z
  .string()
  .length(22)
  .regex(/^[a-zA-Z0-9]{22}$/)
  .describe("Identifier of the watchlist, 22 alphanumeric characters.");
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
const JOB_ID = z
  .string()
  .length(22)
  .regex(/^[a-zA-Z0-9]{22}$/)
  .describe("Identifier of a batch job, 22 alphanumeric characters.");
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
  readonly operationId: string;
  readonly summary: string;
  readonly shape: z.ZodRawShape;
  readonly call: ToolCall;
}

interface PageQuery extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
}

function pickListQuery(input: JsonObject): PageQuery {
  const out: PageQuery = {};
  if (input.maxResults !== undefined) {
    out.MaxResults = Number(input.maxResults);
  }
  if (input.nextToken !== undefined) {
    out.NextToken = String(input.nextToken);
  }
  return out;
}

const TOOL_META: ReadonlyArray<ToolMeta> = [
  {
    operationId: "AssociateFraudster",
    summary: "Associates a known fraudster with a watchlist in the same domain.",
    shape: {
      domainId: DOMAIN_ID,
      fraudsterId: FRAUDSTER_ID,
      watchlistId: WATCHLIST_ID,
    },
    call: (client, input) =>
      client.associateFraudster({
        DomainId: String(input.domainId),
        FraudsterId: String(input.fraudsterId),
        WatchlistId: String(input.watchlistId),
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
    call: (client, input) => {
      const request: CreateDomainInput = {
        Name: String(input.name),
        ServerSideEncryptionConfiguration: { KmsKeyId: String(input.kmsKeyId) },
      };
      if (input.clientToken !== undefined) {
        request.ClientToken = String(input.clientToken);
      }
      if (input.description !== undefined) {
        request.Description = String(input.description);
      }
      if (Array.isArray(input.tags)) {
        request.Tags = input.tags as Tag[];
      }
      return client.createDomain(request);
    },
  },
  {
    operationId: "CreateWatchlist",
    summary: "Creates a watchlist that fraudsters can be a part of.",
    shape: {
      clientToken: CLIENT_TOKEN,
      description: DESCRIPTION,
      domainId: DOMAIN_ID,
      name: NAME,
    },
    call: (client, input) =>
      client.createWatchlist({
        DomainId: String(input.domainId),
        Name: String(input.name),
        ...(input.clientToken === undefined ? {} : { ClientToken: String(input.clientToken) }),
        ...(input.description === undefined ? {} : { Description: String(input.description) }),
      }),
  },
  {
    operationId: "DeleteDomain",
    summary: "Deletes a domain and every resource it contains.",
    shape: { domainId: DOMAIN_ID },
    call: (client, input) => client.deleteDomain({ DomainId: String(input.domainId) }),
  },
  {
    operationId: "DeleteFraudster",
    summary: "Deletes a fraudster and disassociates it from all of its watchlists.",
    shape: { domainId: DOMAIN_ID, fraudsterId: FRAUDSTER_ID },
    call: (client, input) =>
      client.deleteFraudster({
        DomainId: String(input.domainId),
        FraudsterId: String(input.fraudsterId),
      }),
  },
  {
    operationId: "DeleteSpeaker",
    summary: "Deletes a speaker from a domain.",
    shape: { domainId: DOMAIN_ID, speakerId: SPEAKER_ID },
    call: (client, input) =>
      client.deleteSpeaker({
        DomainId: String(input.domainId),
        SpeakerId: String(input.speakerId),
      }),
  },
  {
    operationId: "DeleteWatchlist",
    summary: "Deletes a watchlist that no longer contains fraudsters.",
    shape: { domainId: DOMAIN_ID, watchlistId: WATCHLIST_ID },
    call: (client, input) =>
      client.deleteWatchlist({
        DomainId: String(input.domainId),
        WatchlistId: String(input.watchlistId),
      }),
  },
  {
    operationId: "DescribeDomain",
    summary: "Returns the configuration and status of a domain.",
    shape: { domainId: DOMAIN_ID },
    call: (client, input) => client.describeDomain({ DomainId: String(input.domainId) }),
  },
  {
    operationId: "DescribeFraudster",
    summary: "Returns the watchlists a fraudster belongs to.",
    shape: { domainId: DOMAIN_ID, fraudsterId: FRAUDSTER_ID },
    call: (client, input) =>
      client.describeFraudster({
        DomainId: String(input.domainId),
        FraudsterId: String(input.fraudsterId),
      }),
  },
  {
    operationId: "DescribeFraudsterRegistrationJob",
    summary: "Returns the status and details of a fraudster registration job.",
    shape: { domainId: DOMAIN_ID, jobId: JOB_ID },
    call: (client, input) =>
      client.describeFraudsterRegistrationJob({
        DomainId: String(input.domainId),
        JobId: String(input.jobId),
      }),
  },
  {
    operationId: "DescribeSpeaker",
    summary: "Returns the enrollment status of a speaker.",
    shape: { domainId: DOMAIN_ID, speakerId: SPEAKER_ID },
    call: (client, input) =>
      client.describeSpeaker({
        DomainId: String(input.domainId),
        SpeakerId: String(input.speakerId),
      }),
  },
  {
    operationId: "DescribeSpeakerEnrollmentJob",
    summary: "Returns the status and details of a speaker enrollment job.",
    shape: { domainId: DOMAIN_ID, jobId: JOB_ID },
    call: (client, input) =>
      client.describeSpeakerEnrollmentJob({
        DomainId: String(input.domainId),
        JobId: String(input.jobId),
      }),
  },
  {
    operationId: "DescribeWatchlist",
    summary: "Returns the configuration of a watchlist.",
    shape: { domainId: DOMAIN_ID, watchlistId: WATCHLIST_ID },
    call: (client, input) =>
      client.describeWatchlist({
        DomainId: String(input.domainId),
        WatchlistId: String(input.watchlistId),
      }),
  },
  {
    operationId: "DisassociateFraudster",
    summary: "Removes a fraudster from a watchlist, keeping at least one association.",
    shape: {
      domainId: DOMAIN_ID,
      fraudsterId: FRAUDSTER_ID,
      watchlistId: WATCHLIST_ID,
    },
    call: (client, input) =>
      client.disassociateFraudster({
        DomainId: String(input.domainId),
        FraudsterId: String(input.fraudsterId),
        WatchlistId: String(input.watchlistId),
      }),
  },
  {
    operationId: "EvaluateSession",
    summary: "Evaluates a session with authentication and fraud detection results.",
    shape: { domainId: DOMAIN_ID, sessionNameOrId: SESSION_NAME_OR_ID },
    call: (client, input) =>
      client.evaluateSession({
        DomainId: String(input.domainId),
        SessionNameOrId: String(input.sessionNameOrId),
      }),
  },
  {
    operationId: "ListDomains",
    summary: "Lists the domains of the AWS account with pagination.",
    shape: { maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN },
    call: (client, input) => client.listDomains(pickListQuery(input)),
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
    call: (client, input) =>
      client.listFraudsterRegistrationJobs({
        DomainId: String(input.domainId),
        JobStatus: input.jobStatus as
          | "SUBMITTED"
          | "IN_PROGRESS"
          | "COMPLETED"
          | "COMPLETED_WITH_ERRORS"
          | "FAILED"
          | undefined,
        ...pickListQuery(input),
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
    call: (client, input) =>
      client.listFraudsters({
        DomainId: String(input.domainId),
        WatchlistId: input.watchlistId === undefined ? undefined : String(input.watchlistId),
        ...pickListQuery(input),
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
    call: (client, input) =>
      client.listSpeakerEnrollmentJobs({
        DomainId: String(input.domainId),
        JobStatus: input.jobStatus as
          | "SUBMITTED"
          | "IN_PROGRESS"
          | "COMPLETED"
          | "COMPLETED_WITH_ERRORS"
          | "FAILED"
          | undefined,
        ...pickListQuery(input),
      }),
  },
  {
    operationId: "ListSpeakers",
    summary: "Lists the speakers of a domain with pagination.",
    shape: { domainId: DOMAIN_ID, maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN },
    call: (client, input) =>
      client.listSpeakers({ DomainId: String(input.domainId), ...pickListQuery(input) }),
  },
  {
    operationId: "ListTagsForResource",
    summary: "Lists the tags attached to a Voice ID resource.",
    shape: { resourceArn: RESOURCE_ARN },
    call: (client, input) => client.listTagsForResource({ ResourceArn: String(input.resourceArn) }),
  },
  {
    operationId: "ListWatchlists",
    summary: "Lists the watchlists of a domain with pagination.",
    shape: { domainId: DOMAIN_ID, maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN },
    call: (client, input) =>
      client.listWatchlists({ DomainId: String(input.domainId), ...pickListQuery(input) }),
  },
  {
    operationId: "OptOutSpeaker",
    summary: "Opts a speaker out so no voice embeddings are stored for it.",
    shape: { domainId: DOMAIN_ID, speakerId: SPEAKER_ID },
    call: (client, input) =>
      client.optOutSpeaker({
        DomainId: String(input.domainId),
        SpeakerId: String(input.speakerId),
      }),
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
    call: (client, input) => {
      const request: StartFraudsterRegistrationJobInput = {
        DataAccessRoleArn: String(input.dataAccessRoleArn),
        DomainId: String(input.domainId),
        InputDataConfig: input.inputDataConfig as InputDataConfig,
        OutputDataConfig: input.outputDataConfig as OutputDataConfig,
      };
      if (input.clientToken !== undefined) {
        request.ClientToken = String(input.clientToken);
      }
      if (input.jobName !== undefined) {
        request.JobName = String(input.jobName);
      }
      if (input.registrationConfig !== undefined) {
        request.RegistrationConfig = input.registrationConfig as RegistrationConfig;
      }
      return client.startFraudsterRegistrationJob(request);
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
    call: (client, input) => {
      const request: StartSpeakerEnrollmentJobInput = {
        DataAccessRoleArn: String(input.dataAccessRoleArn),
        DomainId: String(input.domainId),
        InputDataConfig: input.inputDataConfig as InputDataConfig,
        OutputDataConfig: input.outputDataConfig as OutputDataConfig,
      };
      if (input.clientToken !== undefined) {
        request.ClientToken = String(input.clientToken);
      }
      if (input.enrollmentConfig !== undefined) {
        request.EnrollmentConfig =
          input.enrollmentConfig as StartSpeakerEnrollmentJobInput["EnrollmentConfig"];
      }
      if (input.jobName !== undefined) {
        request.JobName = String(input.jobName);
      }
      return client.startSpeakerEnrollmentJob(request);
    },
  },
  {
    operationId: "TagResource",
    summary: "Tags a Voice ID resource with the provided key/value pairs.",
    shape: { resourceArn: RESOURCE_ARN, tags: TAG_LIST },
    call: (client, input) =>
      client.tagResource({
        ResourceArn: String(input.resourceArn),
        Tags: Array.isArray(input.tags) ? (input.tags as Tag[]) : [],
      }),
  },
  {
    operationId: "UntagResource",
    summary: "Removes the given tag keys from a Voice ID resource.",
    shape: { resourceArn: RESOURCE_ARN, tagKeys: TAG_KEY_LIST },
    call: (client, input) =>
      client.untagResource({
        ResourceArn: String(input.resourceArn),
        TagKeys: Array.isArray(input.tagKeys) ? input.tagKeys.map((key) => String(key)) : [],
      }),
  },
  {
    operationId: "UpdateDomain",
    summary: "Updates a domain, replacing all of its attributes.",
    shape: {
      description: DESCRIPTION,
      domainId: DOMAIN_ID,
      name: NAME,
      kmsKeyId: KMS_KEY_ID,
    },
    call: (client, input) => {
      const request: UpdateDomainInput = {
        DomainId: String(input.domainId),
        Name: String(input.name),
        ServerSideEncryptionConfiguration: { KmsKeyId: String(input.kmsKeyId) },
      };
      if (input.description !== undefined) {
        request.Description = String(input.description);
      }
      return client.updateDomain(request);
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
    call: (client, input) => {
      const request: UpdateWatchlistInput = {
        DomainId: String(input.domainId),
        WatchlistId: String(input.watchlistId),
      };
      if (input.description !== undefined) {
        request.Description = String(input.description);
      }
      if (input.name !== undefined) {
        request.Name = String(input.name);
      }
      return client.updateWatchlist(request);
    },
  },
];

function buildTool(meta: ToolMeta): McpTool {
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === meta.operationId);
  if (endpoint === undefined) {
    throw new Error(`No SDK endpoint registered for ${meta.operationId}`);
  }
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
