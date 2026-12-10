/**
 * Semantic MCP server for AWS Secrets Manager (2017-10-17).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPERATION_IDS,
  SecretsManagerClient,
  targetPath,
  type JsonObject,
  type SecretsManagerOperation,
} from "./client";

const SECRET_ID = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ARN or name of the secret.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The number of results to include in the response.");
const NEXT_TOKEN = z
  .string()
  .min(1)
  .max(4096)
  .optional()
  .describe("Pagination token from a previous truncated response.");
const VERSION_ID = z
  .string()
  .min(32)
  .max(64)
  .optional()
  .describe("The unique identifier of a secret version.");
const VERSION_STAGE = z
  .string()
  .min(1)
  .max(256)
  .describe("A staging label such as AWSCURRENT, AWSPENDING or AWSPREVIOUS.");
const CLIENT_REQUEST_TOKEN = z
  .string()
  .min(32)
  .max(64)
  .optional()
  .describe("Idempotency token for the new secret version, a UUID-type value.");
const TAGS = z
  .array(z.object({ Key: z.string().min(1).max(128), Value: z.string().max(256) }))
  .max(50)
  .describe("A list of tag key/value pairs.");
const TAG_KEYS = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("The tag key names to remove from the secret.");
const KMS_KEY_ID = z
  .string()
  .max(2048)
  .optional()
  .describe("The ARN, key ID or alias of the KMS key used to encrypt the secret.");
const SECRET_STRING = z
  .string()
  .min(1)
  .max(65536)
  .optional()
  .describe("The text data to encrypt and store in the secret version.");
const SECRET_BINARY = z
  .string()
  .min(1)
  .max(65536)
  .optional()
  .describe("The binary data, base64 encoded, to encrypt and store in the secret version.");
const RESOURCE_POLICY = z
  .string()
  .min(1)
  .max(20480)
  .describe("A JSON-formatted AWS resource-based policy document.");
const REPLICA_REGIONS = z
  .array(
    z.object({
      Region: z.string().min(1).max(128).describe("A Region code, for example eu-west-1."),
      KmsKeyId: z.string().max(2048).optional().describe("The KMS key for the replica."),
    })
  )
  .min(1)
  .describe("A list of Regions and KMS keys to replicate the secret to.");
const ROTATION_RULES = z
  .object({
    AutomaticallyAfterDays: z.number().int().min(1).max(1000).optional(),
    Duration: z.string().min(2).max(3).optional(),
    ScheduleExpression: z.string().min(1).max(256).optional(),
  })
  .optional()
  .describe("The rotation schedule configuration for the secret.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SecretsManagerClient) => Promise<unknown>;
}

interface ToolMeta {
  readonly summary: string;
  readonly shape: z.ZodRawShape;
}

const OPERATION_META: Record<SecretsManagerOperation, ToolMeta> = {
  CancelRotateSecret: {
    summary: "Turns off automatic rotation and cancels a rotation in progress.",
    shape: { secretId: SECRET_ID },
  },
  CreateSecret: {
    summary: "Creates a new secret, optionally with an initial version and tags.",
    shape: {
      name: z.string().min(1).max(512).describe("The name of the new secret."),
      clientRequestToken: CLIENT_REQUEST_TOKEN,
      description: z.string().max(2048).optional().describe("The description of the secret."),
      kmsKeyId: KMS_KEY_ID,
      secretBinary: SECRET_BINARY,
      secretString: SECRET_STRING,
      tags: TAGS.optional(),
      addReplicaRegions: REPLICA_REGIONS.optional(),
      forceOverwriteReplicaSecret: z
        .boolean()
        .optional()
        .describe("Whether to overwrite a replica secret with the same name."),
    },
  },
  DeleteResourcePolicy: {
    summary: "Deletes the resource-based permission policy attached to a secret.",
    shape: { secretId: SECRET_ID },
  },
  DeleteSecret: {
    summary: "Deletes a secret and all of its versions after a recovery window.",
    shape: {
      secretId: SECRET_ID,
      recoveryWindowInDays: z
        .number()
        .int()
        .min(7)
        .max(30)
        .optional()
        .describe("The number of days to wait before permanently deleting the secret."),
      forceDeleteWithoutRecovery: z
        .boolean()
        .optional()
        .describe("Delete immediately without a recovery window."),
    },
  },
  DescribeSecret: {
    summary: "Retrieves the details of a secret without its encrypted value.",
    shape: { secretId: SECRET_ID },
  },
  GetRandomPassword: {
    summary: "Generates a random password with configurable character classes.",
    shape: {
      passwordLength: z
        .number()
        .int()
        .min(1)
        .max(4096)
        .optional()
        .describe("The length of the password, 32 by default."),
      excludeCharacters: z
        .string()
        .max(4096)
        .optional()
        .describe("Characters that must not appear in the password."),
      excludeNumbers: z.boolean().optional().describe("Exclude numbers from the password."),
      excludePunctuation: z
        .boolean()
        .optional()
        .describe("Exclude punctuation characters from the password."),
      excludeUppercase: z.boolean().optional().describe("Exclude uppercase letters."),
      excludeLowercase: z.boolean().optional().describe("Exclude lowercase letters."),
      includeSpace: z.boolean().optional().describe("Include the space character."),
      requireEachIncludedType: z
        .boolean()
        .optional()
        .describe("Require at least one character of every included type."),
    },
  },
  GetResourcePolicy: {
    summary: "Retrieves the resource-based policy attached to a secret.",
    shape: { secretId: SECRET_ID },
  },
  GetSecretValue: {
    summary: "Retrieves the encrypted fields of a secret version.",
    shape: { secretId: SECRET_ID, versionId: VERSION_ID, versionStage: VERSION_STAGE.optional() },
  },
  ListSecretVersionIds: {
    summary: "Lists the versions of a secret with their staging labels.",
    shape: {
      secretId: SECRET_ID,
      maxResults: MAX_RESULTS,
      nextToken: NEXT_TOKEN,
      includeDeprecated: z
        .boolean()
        .optional()
        .describe("Include versions that have no staging labels attached."),
    },
  },
  ListSecrets: {
    summary: "Lists the secrets stored in the account and Region.",
    shape: {
      includePlannedDeletion: z
        .boolean()
        .optional()
        .describe("Include secrets scheduled for deletion."),
      maxResults: MAX_RESULTS,
      nextToken: NEXT_TOKEN,
      filters: z
        .array(
          z.object({
            Key: z
              .enum([
                "description",
                "name",
                "tag-key",
                "tag-value",
                "primary-region",
                "owning-service",
                "all",
              ])
              .describe("The filter key."),
            Values: z
              .array(z.string().max(512))
              .min(1)
              .max(10)
              .describe("The keyword values to filter for."),
          })
        )
        .max(10)
        .optional()
        .describe("The filters to apply to the list of secrets."),
      sortOrder: z.enum(["asc", "desc"]).optional().describe("The sort order of the results."),
    },
  },
  PutResourcePolicy: {
    summary: "Attaches a resource-based permission policy to a secret.",
    shape: {
      secretId: SECRET_ID,
      resourcePolicy: RESOURCE_POLICY,
      blockPublicPolicy: z
        .boolean()
        .optional()
        .describe("Block policies that grant broad access to the secret."),
    },
  },
  PutSecretValue: {
    summary: "Creates a new version of a secret with a new encrypted value.",
    shape: {
      secretId: SECRET_ID,
      clientRequestToken: CLIENT_REQUEST_TOKEN,
      secretBinary: SECRET_BINARY,
      secretString: SECRET_STRING,
      versionStages: z
        .array(VERSION_STAGE)
        .min(1)
        .max(20)
        .optional()
        .describe("Staging labels to attach to the new version."),
    },
  },
  RemoveRegionsFromReplication: {
    summary: "Deletes the secret replicas in the Regions you specify.",
    shape: {
      secretId: SECRET_ID,
      removeReplicaRegions: z
        .array(z.string().min(1).max(128))
        .min(1)
        .describe("The Regions of the replicas to remove."),
    },
  },
  ReplicateSecretToRegions: {
    summary: "Replicates a secret into additional Regions.",
    shape: {
      secretId: SECRET_ID,
      addReplicaRegions: REPLICA_REGIONS,
      forceOverwriteReplicaSecret: z
        .boolean()
        .optional()
        .describe("Whether to overwrite a replica secret with the same name."),
    },
  },
  RestoreSecret: {
    summary: "Cancels the scheduled deletion of a secret.",
    shape: { secretId: SECRET_ID },
  },
  RotateSecret: {
    summary: "Configures and starts the asynchronous rotation of a secret.",
    shape: {
      secretId: SECRET_ID,
      clientRequestToken: CLIENT_REQUEST_TOKEN,
      rotationLambdaARN: z
        .string()
        .max(2048)
        .optional()
        .describe("The ARN of the Lambda rotation function."),
      rotationRules: ROTATION_RULES,
      rotateImmediately: z
        .boolean()
        .optional()
        .describe("Rotate immediately instead of waiting for the next window."),
    },
  },
  StopReplicationToReplica: {
    summary: "Promotes a replica secret to a primary secret in its Region.",
    shape: { secretId: SECRET_ID },
  },
  TagResource: {
    summary: "Attaches tags to a secret.",
    shape: { secretId: SECRET_ID, tags: TAGS },
  },
  UntagResource: {
    summary: "Removes specific tags from a secret.",
    shape: { secretId: SECRET_ID, tagKeys: TAG_KEYS },
  },
  UpdateSecret: {
    summary: "Modifies the metadata or the value of a secret.",
    shape: {
      secretId: SECRET_ID,
      clientRequestToken: CLIENT_REQUEST_TOKEN,
      description: z.string().max(2048).optional().describe("The new description of the secret."),
      kmsKeyId: KMS_KEY_ID,
      secretBinary: SECRET_BINARY,
      secretString: SECRET_STRING,
    },
  },
  UpdateSecretVersionStage: {
    summary: "Modifies the staging labels attached to a secret version.",
    shape: {
      secretId: SECRET_ID,
      versionStage: VERSION_STAGE,
      removeFromVersionId: VERSION_ID.describe("The version to remove the staging label from."),
      moveToVersionId: VERSION_ID.describe("The version to add the staging label to."),
    },
  },
  ValidateResourcePolicy: {
    summary: "Validates that a resource policy does not grant broad access.",
    shape: {
      secretId: z
        .string()
        .min(1)
        .max(2048)
        .optional()
        .describe("Reserved for internal use."),
      resourcePolicy: RESOURCE_POLICY,
    },
  },
};

/** Converts camelCase tool input into the PascalCase Secrets Manager JSON body. */
export function toRequestBody(input: JsonObject): JsonObject {
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    body[`${key.charAt(0).toUpperCase()}${key.slice(1)}`] = value;
  }
  return body;
}

type OperationMethod =
  | "cancelRotateSecret"
  | "createSecret"
  | "deleteResourcePolicy"
  | "deleteSecret"
  | "describeSecret"
  | "getRandomPassword"
  | "getResourcePolicy"
  | "getSecretValue"
  | "listSecretVersionIds"
  | "listSecrets"
  | "putResourcePolicy"
  | "putSecretValue"
  | "removeRegionsFromReplication"
  | "replicateSecretToRegions"
  | "restoreSecret"
  | "rotateSecret"
  | "stopReplicationToReplica"
  | "tagResource"
  | "untagResource"
  | "updateSecret"
  | "updateSecretVersionStage"
  | "validateResourcePolicy";

const OPERATION_METHODS: Record<SecretsManagerOperation, OperationMethod> = {
  CancelRotateSecret: "cancelRotateSecret",
  CreateSecret: "createSecret",
  DeleteResourcePolicy: "deleteResourcePolicy",
  DeleteSecret: "deleteSecret",
  DescribeSecret: "describeSecret",
  GetRandomPassword: "getRandomPassword",
  GetResourcePolicy: "getResourcePolicy",
  GetSecretValue: "getSecretValue",
  ListSecretVersionIds: "listSecretVersionIds",
  ListSecrets: "listSecrets",
  PutResourcePolicy: "putResourcePolicy",
  PutSecretValue: "putSecretValue",
  RemoveRegionsFromReplication: "removeRegionsFromReplication",
  ReplicateSecretToRegions: "replicateSecretToRegions",
  RestoreSecret: "restoreSecret",
  RotateSecret: "rotateSecret",
  StopReplicationToReplica: "stopReplicationToReplica",
  TagResource: "tagResource",
  UntagResource: "untagResource",
  UpdateSecret: "updateSecret",
  UpdateSecretVersionStage: "updateSecretVersionStage",
  ValidateResourcePolicy: "validateResourcePolicy",
};

type JsonCall = (input: JsonObject) => Promise<unknown>;

let sharedClient: SecretsManagerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SecretsManagerClient {
  if (sharedClient === null) {
    sharedClient = new SecretsManagerClient();
  }
  return sharedClient;
}

function bindCall(client: SecretsManagerClient, method: OperationMethod): JsonCall {
  const fn = client[method] as unknown as (
    input: JsonObject,
    options?: { signal?: AbortSignal }
  ) => Promise<unknown>;
  return (input: JsonObject): Promise<unknown> => fn.call(client, input);
}

function buildTool(operationId: SecretsManagerOperation): McpTool {
  const meta = OPERATION_META[operationId];
  const schema = z.object(meta.shape).strict();
  return {
    name: operationId,
    description: `${meta.summary} Calls POST ${targetPath(operationId)}.`,
    method: "POST",
    path: targetPath(operationId),
    inputSchema: schema,
    handler: (input: unknown, client?: SecretsManagerClient): Promise<unknown> => {
      const parsed = schema.parse(input ?? {}) as JsonObject;
      const active = client ?? getSharedClient();
      return bindCall(active, OPERATION_METHODS[operationId])(toRequestBody(parsed));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = OPERATION_IDS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SecretsManagerClient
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
