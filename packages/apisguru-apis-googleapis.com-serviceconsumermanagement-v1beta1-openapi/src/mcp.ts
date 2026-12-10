/**
 * Semantic MCP server for the Google Service Consumer Management API v1beta1.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to
 * {@link ServiceConsumerManagementClient}.
 */
import { z } from "zod";
import {
  ServiceConsumerManagementClient,
  type ClientConfig,
  type CommonQuery,
  type QuotaSafetyCheck,
  type QuotaView,
  type V1Beta1ImportProducerOverridesRequest,
  type V1Beta1QuotaOverride,
} from "./client.js";

const quotaSafetyCheck = z
  .enum(["QUOTA_SAFETY_CHECK_UNSPECIFIED", "LIMIT_DECREASE_BELOW_USAGE", "LIMIT_DECREASE_PERCENTAGE_TOO_HIGH"])
  .describe("Quota safety check that may be ignored during a mutation.");

const quotaView = z
  .enum(["QUOTA_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .describe("Level of detail for quota information in the response.");

const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying a subset of fields to include."),
  key: z.string().optional().describe("API key identifying the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return an indented response."),
  quotaUser: z.string().optional().describe("Opaque string used for quota purposes."),
  uploadProtocol: z.string().optional().describe("Upload protocol, e.g. 'raw'."),
  uploadType: z.string().optional().describe("Legacy upload protocol, e.g. 'media'."),
};

const resourceName = z
  .string()
  .min(1)
  .describe(
    "Resource name such as 'services/compute.googleapis.com/projects/123/consumerQuotaMetrics/compute.googleapis.com%2Fcpus/limits/%2Fproject%2Fregion'."
  );

const parentName = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. 'services/compute.googleapis.com/projects/123'.");

const overrideSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the producer override."),
    metric: z.string().optional().describe("Metric the override applies to."),
    unit: z.string().optional().describe("Limit unit the override applies to."),
    overrideValue: z.string().optional().describe("Overriding quota limit value, as an int64 string."),
    dimensions: z.record(z.string()).optional().describe("Dimension values the override is scoped to."),
    adminOverrideAncestor: z
      .string()
      .optional()
      .describe("Resource name of the ancestor that requested an admin override."),
  })
  .strict();

const importRequestSchema = z
  .object({
    force: z.boolean().optional().describe("Ignore every quota safety check."),
    forceOnly: z.array(quotaSafetyCheck).optional().describe("Ignore only these quota safety checks."),
    inlineSource: z
      .object({ overrides: z.array(overrideSchema).optional().describe("Overrides to create.") })
      .strict()
      .optional()
      .describe("Import data embedded in the request message."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ServiceConsumerManagementClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

function commonOf(input: CommonQuery): CommonQuery {
  const out: {
    dollarXgafv?: CommonQuery["dollarXgafv"];
    accessToken?: string;
    alt?: CommonQuery["alt"];
    callback?: string;
    fields?: string;
    key?: string;
    oauthToken?: string;
    prettyPrint?: boolean;
    quotaUser?: string;
    uploadProtocol?: string;
    uploadType?: string;
  } = {};
  if (input.dollarXgafv !== undefined) out.dollarXgafv = input.dollarXgafv;
  if (input.accessToken !== undefined) out.accessToken = input.accessToken;
  if (input.alt !== undefined) out.alt = input.alt;
  if (input.callback !== undefined) out.callback = input.callback;
  if (input.fields !== undefined) out.fields = input.fields;
  if (input.key !== undefined) out.key = input.key;
  if (input.oauthToken !== undefined) out.oauthToken = input.oauthToken;
  if (input.prettyPrint !== undefined) out.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) out.quotaUser = input.quotaUser;
  if (input.uploadProtocol !== undefined) out.uploadProtocol = input.uploadProtocol;
  if (input.uploadType !== undefined) out.uploadType = input.uploadType;
  return out;
}

interface MutateInput extends CommonQuery {
  readonly force?: boolean;
  readonly forceOnly?: QuotaSafetyCheck[];
}

interface LimitInput extends CommonQuery {
  readonly view?: QuotaView;
}

interface PatchInput extends MutateInput {
  readonly updateMask?: string;
}

interface MetricListInput extends CommonQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly view?: QuotaView;
}

interface OverrideListInput extends CommonQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

const emptySchema = z.object({}).strict();

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "serviceconsumermanagement_producerOverrides_delete",
    description: "Deletes a producer override on a quota limit.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.delete",
    inputSchema: z
      .object({
        name: resourceName,
        force: z.boolean().optional().describe("Ignore every quota safety check."),
        forceOnly: z.array(quotaSafetyCheck).optional().describe("Ignore only these quota safety checks."),
        ...commonShape,
      })
      .strict(),
    handler: (input: { name: string } & MutateInput, { client }) =>
      client.deleteProducerOverride(input.name, { ...commonOf(input), force: input.force, forceOnly: input.forceOnly }),
  }),
  defineTool({
    name: "serviceconsumermanagement_limits_get",
    description: "Retrieves a summary of quota information for a specific quota limit.",
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.get",
    inputSchema: z
      .object({
        name: resourceName,
        view: quotaView.optional(),
        ...commonShape,
      })
      .strict(),
    handler: (input: { name: string } & LimitInput, { client }) =>
      client.getConsumerQuotaLimit(input.name, { ...commonOf(input), view: input.view }),
  }),
  defineTool({
    name: "serviceconsumermanagement_producerOverrides_patch",
    description: "Updates a producer override on a quota limit.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.patch",
    inputSchema: z
      .object({
        name: resourceName,
        force: z.boolean().optional().describe("Ignore every quota safety check."),
        forceOnly: z.array(quotaSafetyCheck).optional().describe("Ignore only these quota safety checks."),
        updateMask: z.string().optional().describe("Comma separated list of fields to update."),
        override: overrideSchema.optional().describe("Producer override payload."),
        ...commonShape,
      })
      .strict(),
    handler: (input: { name: string; override?: V1Beta1QuotaOverride } & PatchInput, { client }) =>
      client.patchProducerOverride(input.name, input.override, {
        ...commonOf(input),
        force: input.force,
        forceOnly: input.forceOnly,
        updateMask: input.updateMask,
      }),
  }),
  defineTool({
    name: "serviceconsumermanagement_consumerQuotaMetrics_list",
    description: "Retrieves a summary of all quota information visible to the service producer.",
    method: "GET",
    path: "/v1beta1/{parent}/consumerQuotaMetrics",
    operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.list",
    inputSchema: z
      .object({
        parent: parentName,
        pageSize: z.number().int().positive().optional().describe("Requested page size."),
        pageToken: z.string().optional().describe("Token from a previous list call."),
        view: quotaView.optional(),
        ...commonShape,
      })
      .strict(),
    handler: (input: { parent: string } & MetricListInput, { client }) =>
      client.listConsumerQuotaMetrics(input.parent, {
        ...commonOf(input),
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "serviceconsumermanagement_importProducerOverrides",
    description: "Creates or updates multiple producer overrides atomically on one consumer.",
    method: "POST",
    path: "/v1beta1/{parent}/consumerQuotaMetrics:importProducerOverrides",
    operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.importProducerOverrides",
    inputSchema: z
      .object({
        parent: parentName,
        request: importRequestSchema.optional().describe("Import request payload."),
        ...commonShape,
      })
      .strict(),
    handler: (input: { parent: string; request?: V1Beta1ImportProducerOverridesRequest } & CommonQuery, { client }) =>
      client.importProducerOverrides(input.parent, input.request, commonOf(input)),
  }),
  defineTool({
    name: "serviceconsumermanagement_producerOverrides_list",
    description: "Lists all producer overrides on a quota limit.",
    method: "GET",
    path: "/v1beta1/{parent}/producerOverrides",
    operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.list",
    inputSchema: z
      .object({
        parent: parentName,
        pageSize: z.number().int().positive().optional().describe("Requested page size."),
        pageToken: z.string().optional().describe("Token from a previous list call."),
        ...commonShape,
      })
      .strict(),
    handler: (input: { parent: string } & OverrideListInput, { client }) =>
      client.listProducerOverrides(input.parent, {
        ...commonOf(input),
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "serviceconsumermanagement_producerOverrides_create",
    description: "Creates a producer override on a quota limit.",
    method: "POST",
    path: "/v1beta1/{parent}/producerOverrides",
    operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.create",
    inputSchema: z
      .object({
        parent: parentName,
        force: z.boolean().optional().describe("Ignore every quota safety check."),
        forceOnly: z.array(quotaSafetyCheck).optional().describe("Ignore only these quota safety checks."),
        override: overrideSchema.optional().describe("Producer override payload."),
        ...commonShape,
      })
      .strict(),
    handler: (input: { parent: string; override?: V1Beta1QuotaOverride } & MutateInput, { client }) =>
      client.createProducerOverride(input.parent, input.override, {
        ...commonOf(input),
        force: input.force,
        forceOnly: input.forceOnly,
      }),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ServiceConsumerManagementClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export const EMPTY_INPUT_SCHEMA = emptySchema;
