/**
 * Semantic MCP server for the AWS Security Hub API (2018-10-26).
 *
 * Every operation of the table becomes one MCP tool. The envelope schema is
 * generated from the operation row: path parameter names come from the path
 * template, and query/body fields come from the small shape tables below, so
 * no tool is typed out by hand.
 */
import { z } from "zod";
import { assertSafePayload, redactText } from "./guards";
import { OPERATIONS, pathParamNames, type OperationId } from "./operations";
import { hasQuery, type Shape } from "./schema";
import { SecurityHubClient, type JsonObject, type QueryValue } from "./transport";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SecurityHubClient) => Promise<unknown>;
}

let sharedClient: SecurityHubClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SecurityHubClient {
  if (sharedClient === null) {
    sharedClient = new SecurityHubClient();
  }
  return sharedClient;
}

const text = (description: string, max = 2048): z.ZodString =>
  z.string().min(1).max(max).describe(description);
const arn = (description: string): z.ZodString => text(description);
const accountIds = z
  .array(z.string().regex(/^\d{12}$/).describe("12-digit Amazon Web Services account ID."))
  .min(1)
  .max(500)
  .describe("Account identifiers to operate on.");
const nextToken = z
  .string()
  .min(1)
  .max(4096)
  .optional()
  .describe("Pagination token returned with the previous page of results.");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results to return (1-100).");
const bodyWith = (shape: Shape, description: string): z.ZodTypeAny =>
  z.object(shape).passthrough().describe(description);

/** Query fields per operation; anything absent defaults to the pagination pair. */
const QUERY_SHAPES: Partial<Record<OperationId, Shape>> = {
  ListMembers: {
    OnlyAssociated: z
      .boolean()
      .optional()
      .describe("When true, only member accounts with an ENABLED relationship are returned."),
    MaxResults: z.number().int().min(1).max(50).optional().describe("Maximum items to return."),
    NextToken: nextToken,
  },
  DescribeActionTargets: {
    MaxResults: z.string().optional().describe("Pagination limit."),
    NextToken: z.string().optional().describe("Pagination token."),
  },
  DescribeHub: { HubArn: arn("ARN of the Hub resource.").optional() },
  DescribeProducts: {
    NextToken: nextToken,
    MaxResults: maxResults,
    ProductArn: arn("ARN of the integration to return.").optional(),
  },
  GetEnabledStandards: {
    MaxResults: z.string().optional().describe("Pagination limit."),
    NextToken: z.string().optional().describe("Pagination token."),
  },
  GetFindingHistory: {
    MaxResults: z.string().optional().describe("Pagination limit."),
    NextToken: z.string().optional().describe("Pagination token."),
  },
  GetFindings: {
    MaxResults: z.string().optional().describe("Pagination limit."),
    NextToken: z.string().optional().describe("Pagination token."),
  },
  GetInsights: {
    MaxResults: z.string().optional().describe("Pagination limit."),
    NextToken: z.string().optional().describe("Pagination token."),
  },
  ListInvitations: {
    MaxResults: z.number().int().min(1).max(50).optional().describe("Maximum items to return."),
    NextToken: nextToken,
  },
  ListOrganizationAdminAccounts: {
    MaxResults: z.number().int().min(1).max(10).optional().describe("Maximum items to return."),
    NextToken: nextToken,
  },
  ListSecurityControlDefinitions: {
    StandardsArn: arn("ARN of the standard.").optional(),
    NextToken: nextToken,
    MaxResults: maxResults,
  },
  ListStandardsControlAssociations: {
    SecurityControlId: arn("Security control ID or ARN."),
    NextToken: nextToken,
    MaxResults: maxResults,
  },
  UntagResource: {
    tagKeys: z
      .array(z.string().min(1).max(256))
      .min(1)
      .max(50)
      .describe("Tag keys to remove (up to 50)."),
  },
};

/** Body fields per operation; everything else accepts a free-form JSON object. */
const BODY_SHAPES: Partial<Record<OperationId, Shape>> = {
  GetMembers: { AccountIds: accountIds.describe("Member account IDs to describe.") },
  DeclineInvitations: {
    AccountIds: accountIds.describe("Prospective member account IDs to decline."),
  },
  DeleteInvitations: {
    AccountIds: accountIds.describe("Member account IDs whose invitations are deleted."),
  },
  DeleteMembers: { AccountIds: accountIds.describe("Member account IDs to delete.") },
  DisassociateMembers: { AccountIds: accountIds.describe("Member account IDs to disassociate.") },
  InviteMembers: { AccountIds: accountIds.describe("Account IDs to invite.") },
};

/** Human-readable tool description derived from the operation ID. */
function describeOperation(operationId: string, method: string, path: string): string {
  const words = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(" ");
  return `${words.join(" ")} on the AWS Security Hub API (${method} ${path}).`;
}

/** Builds one MCP tool from its operation ID. */
function defineTool(operationId: OperationId): McpTool {
  const [method, path, kinds = ""] = OPERATIONS[operationId];
  const pathParams: Shape = {};
  for (const name of pathParamNames(path)) {
    pathParams[name] = arn(`ARN of the ${name}.`);
  }
  const query = hasQuery(operationId)
    ? (QUERY_SHAPES[operationId] ?? { NextToken: nextToken, MaxResults: maxResults })
    : undefined;
  const bodyShape = BODY_SHAPES[operationId];
  const body = !kinds.includes("B")
    ? undefined
    : bodyShape === undefined
      ? z.record(z.unknown()).describe("Request body.")
      : bodyWith(bodyShape, "Request body.");
  const envelope = z.object({
    ...pathParams,
    ...(query ?? {}),
    ...(body === undefined ? {} : { body: body.optional() }),
  });
  const schema = envelope.strict().superRefine((value, ctx) => {
    try {
      assertSafePayload(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "unsafe payload",
      });
    }
  });
  const name = operationId;
  return {
    name,
    description: describeOperation(name, method, path),
    method,
    path,
    inputSchema: schema,
    handler: async (input: unknown, client?: SecurityHubClient): Promise<unknown> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        throw new Error(redactText(`Invalid input for MCP tool ${name}: ${details}`));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, string> = {};
      for (const key of Object.keys(pathParams)) {
        pathValues[key] = String(values[key]);
      }
      const queryValues: Record<string, QueryValue> = {};
      for (const key of Object.keys(query ?? {})) {
        const value = values[key];
        if (value !== undefined) {
          queryValues[key] = value as QueryValue;
        }
      }
      const requestBody = body === undefined ? undefined : (values.body as JsonObject | undefined);
      return (client ?? getSharedClient()).call(name, {
        pathParams: pathValues,
        query: queryValues,
        body: requestBody,
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = (Object.keys(OPERATIONS) as OperationId[]).map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SecurityHubClient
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
