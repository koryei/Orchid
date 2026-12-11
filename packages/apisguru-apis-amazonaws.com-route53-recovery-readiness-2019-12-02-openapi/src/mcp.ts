import { z } from "zod";
import {
  ApiError,
  RecoveryReadinessClient,
  type Cell,
  type GetArchitectureRecommendationsResponse,
  type GetCellReadinessSummaryResponse,
  type GetReadinessCheckResourceStatusResponse,
  type GetReadinessCheckStatusResponse,
  type GetRecoveryGroupReadinessSummaryResponse,
  type ListCellsResponse,
  type ListCrossAccountAuthorizationsResponse,
  type ListReadinessChecksResponse,
  type ListRecoveryGroupsResponse,
  type ListResourceSetsResponse,
  type ListRulesResponse,
  type ListTagsForResourcesResponse,
  type ReadinessCheck,
  type RecoveryGroup,
  type ResourceSet,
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

/** Semantic MCP server exposing every operation of AWS Route 53 Recovery Readiness. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi";
const SERVER_VERSION = "2019-12-02";

const CRLF_PATTERN = /[\r\n\0]/;
const FORBIDDEN_KEY_PATTERN = /^(?:__proto__|constructor|prototype)$/;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const MAX_NAME = 64;
const MAX_ARN = 2048;
const MAX_TOKEN = 2048;
const MAX_TAG_COUNT = 50;
const MAX_TAG_KEY = 128;
const MAX_TAG_VALUE = 256;
const MAX_LIST_ITEMS = 600;
const MAX_HEADERS = 32;
const MAX_HEADER_VALUE = 1024;
const MAX_RESOURCES = 200;
const MAX_MESSAGE_PREVIEW = 300;
const MAX_INPUT_DEPTH = 16;
const REDACTED = "[REDACTED]";
const SENSITIVE_KEY_PATTERN =
  /(token|secret|password|passwd|credential|authorization|signature|api[-_]?key|cookie)/i;

function hasForbiddenKeys(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== "object") {
    return false;
  }
  const entries: readonly (readonly [string, unknown])[] = Array.isArray(value)
    ? value.map((item, index) => [String(index), item] as const)
    : Object.entries(value);
  for (const [key, item] of entries) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) {
      return true;
    }
    if (hasForbiddenKeys(item, depth + 1)) {
      return true;
    }
  }
  return false;
}

function depthOf(value: unknown, depth = 0): number {
  if (depth > 64 || value === null || typeof value !== "object") {
    return depth;
  }
  const entries: readonly unknown[] = Array.isArray(value) ? value : Object.values(value);
  let deepest = depth;
  for (const item of entries) {
    deepest = Math.max(deepest, depthOf(item, depth + 1));
  }
  return deepest;
}

function cleanLabel(label: string): string {
  return label.replace(CRLF_PATTERN, "");
}

const nameSchema = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .regex(/^[A-Za-z0-9_-]+$/, { message: "must match [a-zA-Z0-9_-]+" })
  .describe("Name of the resource, at most 64 characters of [a-zA-Z0-9_-]");

const arnSchema = z
  .string()
  .min(1)
  .max(MAX_ARN)
  .refine((value) => !CRLF_PATTERN.test(value), { message: "must not contain CR, LF or NUL" })
  .describe("Amazon Resource Name (ARN) identifying the resource");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("The number of objects to return in this call (1-1000)");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(MAX_TOKEN)
  .refine((value) => !CRLF_PATTERN.test(value), { message: "must not contain CR, LF or NUL" })
  .describe("Pagination token from a previous NextToken response");

const tagsSchema = z
  .record(z.string().max(MAX_TAG_VALUE))
  .refine((value) => Object.keys(value).length <= MAX_TAG_COUNT, {
    message: `at most ${MAX_TAG_COUNT} tags`,
  })
  .refine((value) => Object.keys(value).every((key) => key.length <= MAX_TAG_KEY), {
    message: `tag keys must be at most ${MAX_TAG_KEY} characters`,
  })
  .refine((value) => !hasForbiddenKeys(value), { message: "forbidden tag key" })
  .describe("A collection of tags associated with a resource");

const resourceSetTypeSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/^AWS::[A-Za-z0-9]+::[A-Za-z0-9]+$/, { message: "must match AWS::<service>::<type>" })
  .describe("Resource type of the resources in the set, e.g. AWS::EC2::Volume");

const stringListSchema = z
  .array(z.string().max(MAX_ARN))
  .max(MAX_LIST_ITEMS)
  .describe("A list of string values");

const resourceSchema = z
  .object({
    ComponentId: z.string().max(MAX_ARN).optional(),
    DnsTargetResource: z
      .object({
        DomainName: z.string().max(MAX_ARN).optional(),
        HostedZoneArn: z.string().max(MAX_ARN).optional(),
        RecordSetId: z.string().max(MAX_ARN).optional(),
        RecordType: z.string().max(64).optional(),
        TargetResource: z
          .object({
            NLBResource: z.object({ Arn: z.string().max(MAX_ARN).optional() }).strict().optional(),
            R53Resource: z
              .object({
                DomainName: z.string().max(MAX_ARN).optional(),
                RecordSetId: z.string().max(MAX_ARN).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    ReadinessScopes: z.array(z.string().max(MAX_ARN)).max(MAX_LIST_ITEMS).optional(),
    ResourceArn: z.string().max(MAX_ARN).optional(),
  })
  .strict()
  .refine((value) => !hasForbiddenKeys(value), { message: "forbidden key" })
  .describe("A resource element of a resource set");

const resourcesSchema = z
  .array(resourceSchema)
  .max(MAX_RESOURCES)
  .describe("A list of resource objects");

const pagingShape = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
  MaxResults: z.string().max(32).optional().describe("Pagination limit (header-style alias)"),
  NextToken: nextTokenSchema.optional().describe("Pagination token (header-style alias)"),
};

const headerSchema = z
  .record(z.string().max(MAX_HEADER_VALUE))
  .refine((value) => Object.keys(value).length <= MAX_HEADERS, {
    message: `at most ${MAX_HEADERS} headers`,
  })
  .refine((value) => Object.keys(value).every((key) => HEADER_NAME_PATTERN.test(key)), {
    message: "invalid header name",
  })
  .refine((value) => Object.values(value).every((item) => !CRLF_PATTERN.test(item)), {
    message: "must not contain CR, LF or NUL",
  })
  .refine((value) => !hasForbiddenKeys(value), { message: "forbidden header name" });

const callHeaders = {
  headers: headerSchema.optional().describe("Extra request headers, typically X-Amz-* SigV4 values"),
};

const pagedSchema = z.object({ ...pagingShape, ...callHeaders }).strict();

const createCellSchema = z
  .object({
    cellName: nameSchema,
    cells: stringListSchema.optional(),
    tags: tagsSchema.optional(),
    ...callHeaders,
  })
  .strict();

const createCrossAccountAuthorizationSchema = z
  .object({ crossAccountAuthorization: arnSchema, ...callHeaders })
  .strict();

const createReadinessCheckSchema = z
  .object({
    readinessCheckName: nameSchema,
    resourceSetName: nameSchema,
    tags: tagsSchema.optional(),
    ...callHeaders,
  })
  .strict();

const createRecoveryGroupSchema = z
  .object({
    recoveryGroupName: nameSchema,
    cells: stringListSchema.optional(),
    tags: tagsSchema.optional(),
    ...callHeaders,
  })
  .strict();

const createResourceSetSchema = z
  .object({
    resourceSetName: nameSchema,
    resourceSetType: resourceSetTypeSchema,
    resources: resourcesSchema,
    tags: tagsSchema.optional(),
    ...callHeaders,
  })
  .strict();

const cellNameSchema = z.object({ cellName: nameSchema, ...callHeaders }).strict();

const cellNamePagedSchema = z
  .object({ cellName: nameSchema, ...pagingShape, ...callHeaders })
  .strict();

const updateCellSchema = z
  .object({ cellName: nameSchema, cells: stringListSchema, ...callHeaders })
  .strict();

const deleteCrossAccountAuthorizationSchema = z
  .object({ crossAccountAuthorization: arnSchema, ...callHeaders })
  .strict();

const readinessCheckNameSchema = z
  .object({ readinessCheckName: nameSchema, ...callHeaders })
  .strict();

const readinessCheckNamePagedSchema = z
  .object({ readinessCheckName: nameSchema, ...pagingShape, ...callHeaders })
  .strict();

const updateReadinessCheckSchema = z
  .object({ readinessCheckName: nameSchema, resourceSetName: nameSchema, ...callHeaders })
  .strict();

const recoveryGroupNameSchema = z
  .object({ recoveryGroupName: nameSchema, ...callHeaders })
  .strict();

const recoveryGroupNamePagedSchema = z
  .object({ recoveryGroupName: nameSchema, ...pagingShape, ...callHeaders })
  .strict();

const updateRecoveryGroupSchema = z
  .object({ recoveryGroupName: nameSchema, cells: stringListSchema, ...callHeaders })
  .strict();

const resourceSetNameSchema = z
  .object({ resourceSetName: nameSchema, ...callHeaders })
  .strict();

const updateResourceSetSchema = z
  .object({
    resourceSetName: nameSchema,
    resourceSetType: resourceSetTypeSchema,
    resources: resourcesSchema,
    ...callHeaders,
  })
  .strict();

const architectureRecommendationsSchema = z
  .object({
    recoveryGroupName: nameSchema,
    maxResults: maxResultsSchema.optional(),
    nextToken: nextTokenSchema.optional(),
    ...callHeaders,
  })
  .strict();

const readinessCheckResourceStatusSchema = z
  .object({
    readinessCheckName: nameSchema,
    resourceIdentifier: arnSchema,
    ...pagingShape,
    ...callHeaders,
  })
  .strict();

const listRulesSchema = z
  .object({
    resourceType: z
      .string()
      .max(MAX_NAME)
      .regex(/^[A-Za-z0-9_:.-]+$/, { message: "must match [a-zA-Z0-9_:.-]+" })
      .optional(),
    ...pagingShape,
    ...callHeaders,
  })
  .strict();

const resourceArnSchema = z.object({ resourceArn: arnSchema, ...callHeaders }).strict();

const tagResourceSchema = z
  .object({ resourceArn: arnSchema, tags: tagsSchema, ...callHeaders })
  .strict();

const untagResourceSchema = z
  .object({ resourceArn: arnSchema, tagKeys: stringListSchema, ...callHeaders })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "success" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function sanitize(text: string): string {
  const scrubbed = text
    .replace(/(X-Amz-(?:Security-Token|Credential|Signature)=?)[^\s&,;"']+/gi, `$1${REDACTED}`)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, `$1${REDACTED}`)
    .replace(/(AKIA[0-9A-Z]{12})[0-9A-Z]{4}/g, `$1${REDACTED}`)
    .replace(
      /("\w*(?:token|secret|password|credential|authorization|signature)\w*"\s*:\s*)"?[^",}]*/gi,
      `$1"${REDACTED}"`
    );
  return scrubbed.length > MAX_MESSAGE_PREVIEW
    ? `${scrubbed.slice(0, MAX_MESSAGE_PREVIEW)}[TRUNCATED]`
    : scrubbed;
}

function redactBody(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (depth > 4) {
    return REDACTED;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 32).map((item) => redactBody(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redactBody(item, depth + 1);
  }
  return out;
}

function errorResult(error: unknown): McpToolResult {
  const message = sanitize(error instanceof Error ? cleanLabel(error.message) : "Unknown error");
  if (error instanceof ApiError) {
    const detail =
      error.body === undefined ? "" : ` ${sanitize(JSON.stringify(redactBody(error.body)))}`;
    return {
      content: [{ type: "text", text: `${error.status}: ${message}${detail}` }],
      isError: true,
    };
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (hasForbiddenKeys(input) || depthOf(input) > MAX_INPUT_DEPTH) {
    return {
      content: [{ type: "text", text: "Invalid input: unsafe object shape" }],
      isError: true,
    };
  }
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
export function createMcpTools(client: RecoveryReadinessClient): readonly McpTool[] {
  return [
    {
      name: "create_cell",
      description:
        "Creates a cell in an account (POST /cells). A cell is a logical grouping of resources, and can be nested inside another cell.",
      method: "POST",
      path: "/cells",
      operationId: "CreateCell",
      inputSchema: createCellSchema,
      handler: (input) =>
        run(createCellSchema, input, async (parsed): Promise<Cell> =>
          client.createCell({
            cellName: parsed.cellName,
            cells: parsed.cells,
            tags: parsed.tags,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "list_cells",
      description: "Lists the cells for an account (GET /cells).",
      method: "GET",
      path: "/cells",
      operationId: "ListCells",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<ListCellsResponse> =>
          client.listCells({
            maxResults: parsed.maxResults,
            nextToken: parsed.nextToken,
            MaxResults: parsed.MaxResults,
            NextToken: parsed.NextToken,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "create_cross_account_authorization",
      description:
        "Creates a cross-account readiness authorization so another account can work with the application (POST /crossaccountauthorizations).",
      method: "POST",
      path: "/crossaccountauthorizations",
      operationId: "CreateCrossAccountAuthorization",
      inputSchema: createCrossAccountAuthorizationSchema,
      handler: (input) =>
        run(
          createCrossAccountAuthorizationSchema,
          input,
          async (parsed): Promise<{ readonly CrossAccountAuthorization?: string }> =>
            client.createCrossAccountAuthorization({
              crossAccountAuthorization: parsed.crossAccountAuthorization,
              headers: parsed.headers,
            })
        ),
    },
    {
      name: "list_cross_account_authorizations",
      description:
        "Lists the cross-account readiness authorizations in place for an account (GET /crossaccountauthorizations).",
      method: "GET",
      path: "/crossaccountauthorizations",
      operationId: "ListCrossAccountAuthorizations",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<ListCrossAccountAuthorizationsResponse> =>
          client.listCrossAccountAuthorizations({
            maxResults: parsed.maxResults,
            nextToken: parsed.nextToken,
            MaxResults: parsed.MaxResults,
            NextToken: parsed.NextToken,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "create_readiness_check",
      description:
        "Creates a readiness check that monitors a resource set for recovery readiness (POST /readinesschecks).",
      method: "POST",
      path: "/readinesschecks",
      operationId: "CreateReadinessCheck",
      inputSchema: createReadinessCheckSchema,
      handler: (input) =>
        run(createReadinessCheckSchema, input, async (parsed): Promise<ReadinessCheck> =>
          client.createReadinessCheck({
            readinessCheckName: parsed.readinessCheckName,
            resourceSetName: parsed.resourceSetName,
            tags: parsed.tags,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "list_readiness_checks",
      description: "Lists the readiness checks for an account (GET /readinesschecks).",
      method: "GET",
      path: "/readinesschecks",
      operationId: "ListReadinessChecks",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<ListReadinessChecksResponse> =>
          client.listReadinessChecks({
            maxResults: parsed.maxResults,
            nextToken: parsed.nextToken,
            MaxResults: parsed.MaxResults,
            NextToken: parsed.NextToken,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "create_recovery_group",
      description:
        "Creates a recovery group, which corresponds to an application and includes the cells that make it up (POST /recoverygroups).",
      method: "POST",
      path: "/recoverygroups",
      operationId: "CreateRecoveryGroup",
      inputSchema: createRecoveryGroupSchema,
      handler: (input) =>
        run(createRecoveryGroupSchema, input, async (parsed): Promise<RecoveryGroup> =>
          client.createRecoveryGroup({
            recoveryGroupName: parsed.recoveryGroupName,
            cells: parsed.cells,
            tags: parsed.tags,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "list_recovery_groups",
      description: "Lists the recovery groups in an account (GET /recoverygroups).",
      method: "GET",
      path: "/recoverygroups",
      operationId: "ListRecoveryGroups",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<ListRecoveryGroupsResponse> =>
          client.listRecoveryGroups({
            maxResults: parsed.maxResults,
            nextToken: parsed.nextToken,
            MaxResults: parsed.MaxResults,
            NextToken: parsed.NextToken,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "create_resource_set",
      description:
        "Creates a resource set: resources of one type that span multiple cells (POST /resourcesets).",
      method: "POST",
      path: "/resourcesets",
      operationId: "CreateResourceSet",
      inputSchema: createResourceSetSchema,
      handler: (input) =>
        run(createResourceSetSchema, input, async (parsed): Promise<ResourceSet> =>
          client.createResourceSet({
            resourceSetName: parsed.resourceSetName,
            resourceSetType: parsed.resourceSetType,
            resources: parsed.resources,
            tags: parsed.tags,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "list_resource_sets",
      description: "Lists the resource sets in an account (GET /resourcesets).",
      method: "GET",
      path: "/resourcesets",
      operationId: "ListResourceSets",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<ListResourceSetsResponse> =>
          client.listResourceSets({
            maxResults: parsed.maxResults,
            nextToken: parsed.nextToken,
            MaxResults: parsed.MaxResults,
            NextToken: parsed.NextToken,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "delete_cell",
      description: "Deletes a cell (DELETE /cells/{cellName}).",
      method: "DELETE",
      path: "/cells/{cellName}",
      operationId: "DeleteCell",
      inputSchema: cellNameSchema,
      handler: (input) =>
        run(cellNameSchema, input, async (parsed): Promise<void> => {
          await client.deleteCell({ cellName: parsed.cellName, headers: parsed.headers });
        }),
    },
    {
      name: "get_cell",
      description:
        "Gets information about a cell including its name, ARN, nested cell ARNs and readiness scopes (GET /cells/{cellName}).",
      method: "GET",
      path: "/cells/{cellName}",
      operationId: "GetCell",
      inputSchema: cellNameSchema,
      handler: (input) =>
        run(cellNameSchema, input, async (parsed): Promise<Cell> =>
          client.getCell({ cellName: parsed.cellName, headers: parsed.headers })
        ),
    },
    {
      name: "update_cell",
      description:
        "Replaces the list of nested cells of a cell with a new list (PUT /cells/{cellName}).",
      method: "PUT",
      path: "/cells/{cellName}",
      operationId: "UpdateCell",
      inputSchema: updateCellSchema,
      handler: (input) =>
        run(updateCellSchema, input, async (parsed): Promise<Cell> =>
          client.updateCell({
            cellName: parsed.cellName,
            cells: parsed.cells,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "delete_cross_account_authorization",
      description:
        "Deletes a cross-account readiness authorization (DELETE /crossaccountauthorizations/{crossAccountAuthorization}).",
      method: "DELETE",
      path: "/crossaccountauthorizations/{crossAccountAuthorization}",
      operationId: "DeleteCrossAccountAuthorization",
      inputSchema: deleteCrossAccountAuthorizationSchema,
      handler: (input) =>
        run(
          deleteCrossAccountAuthorizationSchema,
          input,
          async (parsed): Promise<{ readonly [key: string]: unknown }> =>
            client.deleteCrossAccountAuthorization({
              crossAccountAuthorization: parsed.crossAccountAuthorization,
              headers: parsed.headers,
            })
        ),
    },
    {
      name: "delete_readiness_check",
      description: "Deletes a readiness check (DELETE /readinesschecks/{readinessCheckName}).",
      method: "DELETE",
      path: "/readinesschecks/{readinessCheckName}",
      operationId: "DeleteReadinessCheck",
      inputSchema: readinessCheckNameSchema,
      handler: (input) =>
        run(readinessCheckNameSchema, input, async (parsed): Promise<void> => {
          await client.deleteReadinessCheck({
            readinessCheckName: parsed.readinessCheckName,
            headers: parsed.headers,
          });
        }),
    },
    {
      name: "get_readiness_check",
      description: "Gets details about a readiness check (GET /readinesschecks/{readinessCheckName}).",
      method: "GET",
      path: "/readinesschecks/{readinessCheckName}",
      operationId: "GetReadinessCheck",
      inputSchema: readinessCheckNameSchema,
      handler: (input) =>
        run(readinessCheckNameSchema, input, async (parsed): Promise<ReadinessCheck> =>
          client.getReadinessCheck({
            readinessCheckName: parsed.readinessCheckName,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "update_readiness_check",
      description:
        "Updates the resource set monitored by a readiness check (PUT /readinesschecks/{readinessCheckName}).",
      method: "PUT",
      path: "/readinesschecks/{readinessCheckName}",
      operationId: "UpdateReadinessCheck",
      inputSchema: updateReadinessCheckSchema,
      handler: (input) =>
        run(updateReadinessCheckSchema, input, async (parsed): Promise<ReadinessCheck> =>
          client.updateReadinessCheck({
            readinessCheckName: parsed.readinessCheckName,
            resourceSetName: parsed.resourceSetName,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "delete_recovery_group",
      description: "Deletes a recovery group (DELETE /recoverygroups/{recoveryGroupName}).",
      method: "DELETE",
      path: "/recoverygroups/{recoveryGroupName}",
      operationId: "DeleteRecoveryGroup",
      inputSchema: recoveryGroupNameSchema,
      handler: (input) =>
        run(recoveryGroupNameSchema, input, async (parsed): Promise<void> => {
          await client.deleteRecoveryGroup({
            recoveryGroupName: parsed.recoveryGroupName,
            headers: parsed.headers,
          });
        }),
    },
    {
      name: "get_recovery_group",
      description:
        "Gets details about a recovery group including its cells (GET /recoverygroups/{recoveryGroupName}).",
      method: "GET",
      path: "/recoverygroups/{recoveryGroupName}",
      operationId: "GetRecoveryGroup",
      inputSchema: recoveryGroupNameSchema,
      handler: (input) =>
        run(recoveryGroupNameSchema, input, async (parsed): Promise<RecoveryGroup> =>
          client.getRecoveryGroup({
            recoveryGroupName: parsed.recoveryGroupName,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "update_recovery_group",
      description:
        "Replaces the cells of a recovery group (PUT /recoverygroups/{recoveryGroupName}).",
      method: "PUT",
      path: "/recoverygroups/{recoveryGroupName}",
      operationId: "UpdateRecoveryGroup",
      inputSchema: updateRecoveryGroupSchema,
      handler: (input) =>
        run(updateRecoveryGroupSchema, input, async (parsed): Promise<RecoveryGroup> =>
          client.updateRecoveryGroup({
            recoveryGroupName: parsed.recoveryGroupName,
            cells: parsed.cells,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "delete_resource_set",
      description: "Deletes a resource set (DELETE /resourcesets/{resourceSetName}).",
      method: "DELETE",
      path: "/resourcesets/{resourceSetName}",
      operationId: "DeleteResourceSet",
      inputSchema: resourceSetNameSchema,
      handler: (input) =>
        run(resourceSetNameSchema, input, async (parsed): Promise<void> => {
          await client.deleteResourceSet({
            resourceSetName: parsed.resourceSetName,
            headers: parsed.headers,
          });
        }),
    },
    {
      name: "get_resource_set",
      description:
        "Displays details about a resource set including its resources (GET /resourcesets/{resourceSetName}).",
      method: "GET",
      path: "/resourcesets/{resourceSetName}",
      operationId: "GetResourceSet",
      inputSchema: resourceSetNameSchema,
      handler: (input) =>
        run(resourceSetNameSchema, input, async (parsed): Promise<ResourceSet> =>
          client.getResourceSet({
            resourceSetName: parsed.resourceSetName,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "update_resource_set",
      description:
        "Updates the type and resources of a resource set (PUT /resourcesets/{resourceSetName}).",
      method: "PUT",
      path: "/resourcesets/{resourceSetName}",
      operationId: "UpdateResourceSet",
      inputSchema: updateResourceSetSchema,
      handler: (input) =>
        run(updateResourceSetSchema, input, async (parsed): Promise<ResourceSet> =>
          client.updateResourceSet({
            resourceSetName: parsed.resourceSetName,
            resourceSetType: parsed.resourceSetType,
            resources: parsed.resources,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "get_architecture_recommendations",
      description:
        "Gets resiliency architecture recommendations for a recovery group (GET /recoverygroups/{recoveryGroupName}/architectureRecommendations).",
      method: "GET",
      path: "/recoverygroups/{recoveryGroupName}/architectureRecommendations",
      operationId: "GetArchitectureRecommendations",
      inputSchema: architectureRecommendationsSchema,
      handler: (input) =>
        run(
          architectureRecommendationsSchema,
          input,
          async (parsed): Promise<GetArchitectureRecommendationsResponse> =>
            client.getArchitectureRecommendations({
              recoveryGroupName: parsed.recoveryGroupName,
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
              headers: parsed.headers,
            })
        ),
    },
    {
      name: "get_cell_readiness_summary",
      description:
        "Aggregates the readiness of all resources associated with a cell into a single value (GET /cellreadiness/{cellName}).",
      method: "GET",
      path: "/cellreadiness/{cellName}",
      operationId: "GetCellReadinessSummary",
      inputSchema: cellNamePagedSchema,
      handler: (input) =>
        run(cellNamePagedSchema, input, async (parsed): Promise<GetCellReadinessSummaryResponse> =>
          client.getCellReadinessSummary({
            cellName: parsed.cellName,
            maxResults: parsed.maxResults,
            nextToken: parsed.nextToken,
            MaxResults: parsed.MaxResults,
            NextToken: parsed.NextToken,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "get_readiness_check_resource_status",
      description:
        "Gets the readiness status of one resource for a readiness check (GET /readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status).",
      method: "GET",
      path: "/readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status",
      operationId: "GetReadinessCheckResourceStatus",
      inputSchema: readinessCheckResourceStatusSchema,
      handler: (input) =>
        run(
          readinessCheckResourceStatusSchema,
          input,
          async (parsed): Promise<GetReadinessCheckResourceStatusResponse> =>
            client.getReadinessCheckResourceStatus({
              readinessCheckName: parsed.readinessCheckName,
              resourceIdentifier: parsed.resourceIdentifier,
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
              MaxResults: parsed.MaxResults,
              NextToken: parsed.NextToken,
              headers: parsed.headers,
            })
        ),
    },
    {
      name: "get_readiness_check_status",
      description:
        "Gets the readiness status of an individual readiness check (GET /readinesschecks/{readinessCheckName}/status).",
      method: "GET",
      path: "/readinesschecks/{readinessCheckName}/status",
      operationId: "GetReadinessCheckStatus",
      inputSchema: readinessCheckNamePagedSchema,
      handler: (input) =>
        run(
          readinessCheckNamePagedSchema,
          input,
          async (parsed): Promise<GetReadinessCheckStatusResponse> =>
            client.getReadinessCheckStatus({
              readinessCheckName: parsed.readinessCheckName,
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
              MaxResults: parsed.MaxResults,
              NextToken: parsed.NextToken,
              headers: parsed.headers,
            })
        ),
    },
    {
      name: "get_recovery_group_readiness_summary",
      description:
        "Summarises the readiness status of a recovery group and its readiness checks (GET /recoverygroupreadiness/{recoveryGroupName}).",
      method: "GET",
      path: "/recoverygroupreadiness/{recoveryGroupName}",
      operationId: "GetRecoveryGroupReadinessSummary",
      inputSchema: recoveryGroupNamePagedSchema,
      handler: (input) =>
        run(
          recoveryGroupNamePagedSchema,
          input,
          async (parsed): Promise<GetRecoveryGroupReadinessSummaryResponse> =>
            client.getRecoveryGroupReadinessSummary({
              recoveryGroupName: parsed.recoveryGroupName,
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
              MaxResults: parsed.MaxResults,
              NextToken: parsed.NextToken,
              headers: parsed.headers,
            })
        ),
    },
    {
      name: "list_rules",
      description:
        "Lists all readiness rules, or the readiness rules for a specific resource type (GET /rules).",
      method: "GET",
      path: "/rules",
      operationId: "ListRules",
      inputSchema: listRulesSchema,
      handler: (input) =>
        run(listRulesSchema, input, async (parsed): Promise<ListRulesResponse> =>
          client.listRules({
            resourceType: parsed.resourceType,
            maxResults: parsed.maxResults,
            nextToken: parsed.nextToken,
            MaxResults: parsed.MaxResults,
            NextToken: parsed.NextToken,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "list_tags_for_resources",
      description: "Lists the tags for a resource (GET /tags/{resource-arn}).",
      method: "GET",
      path: "/tags/{resource-arn}",
      operationId: "ListTagsForResources",
      inputSchema: resourceArnSchema,
      handler: (input) =>
        run(resourceArnSchema, input, async (parsed): Promise<ListTagsForResourcesResponse> =>
          client.listTagsForResources({
            resourceArn: parsed.resourceArn,
            headers: parsed.headers,
          })
        ),
    },
    {
      name: "tag_resource",
      description: "Adds tags to a resource (POST /tags/{resource-arn}).",
      method: "POST",
      path: "/tags/{resource-arn}",
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) =>
        run(
          tagResourceSchema,
          input,
          async (parsed): Promise<{ readonly [key: string]: unknown }> =>
            client.tagResource({
              resourceArn: parsed.resourceArn,
              tags: parsed.tags,
              headers: parsed.headers,
            })
        ),
    },
    {
      name: "untag_resource",
      description: "Removes tags from a resource (DELETE /tags/{resource-arn}#tagKeys).",
      method: "DELETE",
      path: "/tags/{resource-arn}#tagKeys",
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) =>
        run(untagResourceSchema, input, async (parsed): Promise<void> => {
          await client.untagResource({
            resourceArn: parsed.resourceArn,
            tagKeys: parsed.tagKeys,
            headers: parsed.headers,
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RecoveryReadinessClient): McpServer {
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
        return {
          content: [{ type: "text", text: `Unknown tool: ${sanitize(name)}` }],
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RecoveryReadinessClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RecoveryReadinessClient());
