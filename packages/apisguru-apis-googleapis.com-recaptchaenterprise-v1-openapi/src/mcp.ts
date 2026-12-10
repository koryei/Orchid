import { z } from "zod";
import {
  RecaptchaEnterpriseClient,
  type ClientOptions,
  type CommonParams,
} from "./client.js";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z
    .string()
    .min(1)
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  apiKey: z
    .string()
    .min(1)
    .optional()
    .describe("API key identifying the project, providing access, quota and reports."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Arbitrary string for quota purposes, up to 40 characters."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media, e.g. raw or multipart."),
  uploadType: z
    .string()
    .min(1)
    .optional()
    .describe("Legacy upload protocol for media, e.g. media or multipart."),
} as const;

function common(params: Record<string, unknown>): CommonParams {
  const out: CommonParams = {};
  const source = params as CommonParams;
  if (source.xgafv !== undefined) out.xgafv = source.xgafv;
  if (source.accessToken !== undefined) out.accessToken = source.accessToken;
  if (source.alt !== undefined) out.alt = source.alt;
  if (source.callback !== undefined) out.callback = source.callback;
  if (source.fields !== undefined) out.fields = source.fields;
  if (source.apiKey !== undefined) out.apiKey = source.apiKey;
  if (source.oauthToken !== undefined) out.oauthToken = source.oauthToken;
  if (source.prettyPrint !== undefined) out.prettyPrint = source.prettyPrint;
  if (source.quotaUser !== undefined) out.quotaUser = source.quotaUser;
  if (source.uploadProtocol !== undefined) out.uploadProtocol = source.uploadProtocol;
  if (source.uploadType !== undefined) out.uploadType = source.uploadType;
  return out;
}

function resourceName(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .refine((value) => !value.split("/").includes(".."), "path traversal is not allowed")
    .refine((value) => !value.split("/").includes("."), "current-directory segment is not allowed")
    .describe(description);
}

const keyName = resourceName("Resource name of a key in the format projects/{project}/keys/{key}.");
const metricsName = resourceName(
  "Resource name of the metrics in the format projects/{project}/keys/{key}/metrics."
);
const assessmentName = resourceName(
  "Resource name of an assessment in the format projects/{project}/assessments/{assessment}."
);
const projectName = resourceName("Project resource name in the format projects/{project}.");
const groupName = resourceName(
  "Group resource name in the format projects/{project}/relatedaccountgroups/{relatedaccountgroup}."
);

const jsonObject = z.record(z.unknown());

export const RetrieveLegacySecretKeyInput = z.object({ key: keyName, ...commonShape }).strict();

export const DeleteKeyInput = z
  .object({ name: keyName.describe("Required. The name of the key to be deleted."), ...commonShape })
  .strict();

export const GetKeyMetricsInput = z.object({ name: metricsName, ...commonShape }).strict();

export const PatchKeyInput = z
  .object({
    name: keyName.describe("Identifier. The resource name for the key."),
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. Mask controlling which fields of the key get updated."),
    keyResource: jsonObject.optional().describe("The key resource fields to apply."),
    ...commonShape,
  })
  .strict();

export const AnnotateAssessmentInput = z
  .object({
    name: assessmentName,
    annotation: z
      .enum([
        "ANNOTATION_UNSPECIFIED",
        "LEGITIMATE",
        "FRAUDULENT",
        "PASSWORD_CORRECT",
        "PASSWORD_INCORRECT",
      ])
      .optional()
      .describe("Optional. The annotation assigned to the event."),
    reasons: z
      .array(z.string().min(1))
      .optional()
      .describe("Optional. Reasons for the annotation assigned to the event."),
    accountId: z.string().min(1).optional().describe("Optional. Stable account identifier to apply."),
    hashedAccountId: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. Stable hashed account identifier to apply."),
    transactionEvent: jsonObject.optional().describe("Optional. Payment lifecycle event details."),
    ...commonShape,
  })
  .strict();

export const MigrateKeyInput = z
  .object({
    name: keyName.describe("Required. The name of the key to be migrated."),
    skipBillingCheck: z.boolean().optional().describe("Optional. Skips the billing account check."),
    ...commonShape,
  })
  .strict();

export const CreateAssessmentInput = z
  .object({
    parent: projectName.describe("Required. The project where the assessment will be created."),
    assessment: jsonObject.describe("The assessment to create, including the event being assessed."),
    ...commonShape,
  })
  .strict();

export const ListFirewallPoliciesInput = z
  .object({
    parent: projectName.describe("Required. The project whose policies are listed."),
    pageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Optional. Maximum number of policies to return."),
    pageToken: z.string().min(1).optional().describe("Optional. Token from a previous list call."),
    ...commonShape,
  })
  .strict();

export const CreateFirewallPolicyInput = z
  .object({
    parent: projectName.describe("Required. The project this policy applies to."),
    firewallPolicy: jsonObject.describe("The firewall policy to create."),
    ...commonShape,
  })
  .strict();

export const ReorderFirewallPoliciesInput = z
  .object({
    parent: projectName.describe("Required. The project whose policies are reordered."),
    names: z.array(z.string().min(1)).describe("Required. All policy names, in the new order."),
    ...commonShape,
  })
  .strict();

export const ListKeysInput = z
  .object({
    parent: projectName.describe("Required. The project containing the keys."),
    pageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Optional. Maximum number of keys to return."),
    pageToken: z.string().min(1).optional().describe("Optional. Token from a previous list call."),
    ...commonShape,
  })
  .strict();

export const CreateKeyInput = z
  .object({
    parent: projectName.describe("Required. The project in which the key will be created."),
    keyResource: jsonObject.describe("The key resource to create."),
    ...commonShape,
  })
  .strict();

export const ListMembershipsInput = z
  .object({
    parent: groupName.describe("Required. The related account group to list memberships for."),
    pageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Optional. Maximum number of accounts to return."),
    pageToken: z.string().min(1).optional().describe("Optional. Token from a previous list call."),
    ...commonShape,
  })
  .strict();

export const ListRelatedAccountGroupsInput = z
  .object({
    parent: projectName.describe("Required. The project to list related account groups from."),
    pageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Optional. Maximum number of groups to return."),
    pageToken: z.string().min(1).optional().describe("Optional. Token from a previous list call."),
    ...commonShape,
  })
  .strict();

export const SearchRelatedAccountGroupMembershipsInput = z
  .object({
    project: projectName.describe("Required. The project to search memberships from."),
    accountId: z.string().min(1).optional().describe("Optional. Stable account identifier to search."),
    hashedAccountId: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. Deprecated hashed account identifier."),
    pageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Optional. Maximum number of groups to return."),
    pageToken: z.string().min(1).optional().describe("Optional. Token from a previous search call."),
    ...commonShape,
  })
  .strict();

/** Wire-format description of a tool exposed by the semantic MCP server. */
export interface McpTool<TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<TOutput>;
}

function defineTool<TOutput>(config: McpTool<TOutput>): McpTool<TOutput> {
  return config;
}

export function createRecaptchaTools(
  options: ClientOptions = {}
): ReadonlyArray<McpTool<unknown>> {
  const client = new RecaptchaEnterpriseClient(options);

  return [
    defineTool({
      name: "retrieve_legacy_secret_key",
      description:
        "Returns the legacy secret key related to the specified public key, for 3rd party legacy reCAPTCHA integrations.",
      method: "GET",
      path: "/v1/{key}:retrieveLegacySecretKey",
      operationId: "recaptchaenterprise.projects.keys.retrieveLegacySecretKey",
      inputSchema: RetrieveLegacySecretKeyInput,
      handler: async (input) => client.retrieveLegacySecretKey(RetrieveLegacySecretKeyInput.parse(input)),
    }),
    defineTool({
      name: "delete_key",
      description: "Deletes the specified reCAPTCHA Enterprise key.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "recaptchaenterprise.projects.keys.delete",
      inputSchema: DeleteKeyInput,
      handler: async (input) => client.deleteKey(DeleteKeyInput.parse(input)),
    }),
    defineTool({
      name: "get_key_metrics",
      description: "Returns aggregated score and challenge metrics for a key, suitable for dashboards.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "recaptchaenterprise.projects.keys.getMetrics",
      inputSchema: GetKeyMetricsInput,
      handler: async (input) => client.getKeyMetrics(GetKeyMetricsInput.parse(input)),
    }),
    defineTool({
      name: "patch_key",
      description: "Updates the specified reCAPTCHA Enterprise key, optionally limited by an update mask.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "recaptchaenterprise.projects.keys.patch",
      inputSchema: PatchKeyInput,
      handler: async (input) => {
        const parsed = PatchKeyInput.parse(input);
        return client.patchKey({
          name: parsed.name,
          updateMask: parsed.updateMask,
          body: parsed.keyResource,
          ...common(parsed),
        });
      },
    }),
    defineTool({
      name: "annotate_assessment",
      description:
        "Annotates a previously created assessment with whether the event turned out to be authentic or fraudulent.",
      method: "POST",
      path: "/v1/{name}:annotate",
      operationId: "recaptchaenterprise.projects.assessments.annotate",
      inputSchema: AnnotateAssessmentInput,
      handler: async (input) => {
        const parsed = AnnotateAssessmentInput.parse(input);
        return client.annotateAssessment({
          name: parsed.name,
          body: {
            annotation: parsed.annotation,
            reasons: parsed.reasons,
            accountId: parsed.accountId,
            hashedAccountId: parsed.hashedAccountId,
            transactionEvent: parsed.transactionEvent,
          },
          ...common(parsed),
        });
      },
    }),
    defineTool({
      name: "migrate_key",
      description: "Migrates an existing key from reCAPTCHA to reCAPTCHA Enterprise.",
      method: "POST",
      path: "/v1/{name}:migrate",
      operationId: "recaptchaenterprise.projects.keys.migrate",
      inputSchema: MigrateKeyInput,
      handler: async (input) => {
        const parsed = MigrateKeyInput.parse(input);
        return client.migrateKey({
          name: parsed.name,
          body: { skipBillingCheck: parsed.skipBillingCheck },
          ...common(parsed),
        });
      },
    }),
    defineTool({
      name: "create_assessment",
      description: "Creates an assessment of the likelihood an event is legitimate.",
      method: "POST",
      path: "/v1/{parent}/assessments",
      operationId: "recaptchaenterprise.projects.assessments.create",
      inputSchema: CreateAssessmentInput,
      handler: async (input) => {
        const parsed = CreateAssessmentInput.parse(input);
        return client.createAssessment({
          parent: parsed.parent,
          body: parsed.assessment,
          ...common(parsed),
        });
      },
    }),
    defineTool({
      name: "list_firewall_policies",
      description: "Returns the list of all firewall policies that belong to a project.",
      method: "GET",
      path: "/v1/{parent}/firewallpolicies",
      operationId: "recaptchaenterprise.projects.firewallpolicies.list",
      inputSchema: ListFirewallPoliciesInput,
      handler: async (input) => client.listFirewallPolicies(ListFirewallPoliciesInput.parse(input)),
    }),
    defineTool({
      name: "create_firewall_policy",
      description:
        "Creates a new firewall policy specifying conditions at which reCAPTCHA Enterprise actions execute.",
      method: "POST",
      path: "/v1/{parent}/firewallpolicies",
      operationId: "recaptchaenterprise.projects.firewallpolicies.create",
      inputSchema: CreateFirewallPolicyInput,
      handler: async (input) => {
        const parsed = CreateFirewallPolicyInput.parse(input);
        return client.createFirewallPolicy({
          parent: parsed.parent,
          body: parsed.firewallPolicy,
          ...common(parsed),
        });
      },
    }),
    defineTool({
      name: "reorder_firewall_policies",
      description: "Reorders all firewall policies of a project into the supplied order.",
      method: "POST",
      path: "/v1/{parent}/firewallpolicies:reorder",
      operationId: "recaptchaenterprise.projects.firewallpolicies.reorder",
      inputSchema: ReorderFirewallPoliciesInput,
      handler: async (input) => {
        const parsed = ReorderFirewallPoliciesInput.parse(input);
        return client.reorderFirewallPolicies({
          parent: parsed.parent,
          body: { names: parsed.names },
          ...common(parsed),
        });
      },
    }),
    defineTool({
      name: "list_keys",
      description: "Returns the list of all reCAPTCHA Enterprise keys that belong to a project.",
      method: "GET",
      path: "/v1/{parent}/keys",
      operationId: "recaptchaenterprise.projects.keys.list",
      inputSchema: ListKeysInput,
      handler: async (input) => client.listKeys(ListKeysInput.parse(input)),
    }),
    defineTool({
      name: "create_key",
      description: "Creates a new reCAPTCHA Enterprise key in the given project.",
      method: "POST",
      path: "/v1/{parent}/keys",
      operationId: "recaptchaenterprise.projects.keys.create",
      inputSchema: CreateKeyInput,
      handler: async (input) => {
        const parsed = CreateKeyInput.parse(input);
        return client.createKey({
          parent: parsed.parent,
          body: parsed.keyResource,
          ...common(parsed),
        });
      },
    }),
    defineTool({
      name: "list_related_account_group_memberships",
      description: "Gets memberships in a group of related accounts.",
      method: "GET",
      path: "/v1/{parent}/memberships",
      operationId: "recaptchaenterprise.projects.relatedaccountgroups.memberships.list",
      inputSchema: ListMembershipsInput,
      handler: async (input) =>
        client.listRelatedAccountGroupMemberships(ListMembershipsInput.parse(input)),
    }),
    defineTool({
      name: "list_related_account_groups",
      description: "Lists groups of related accounts.",
      method: "GET",
      path: "/v1/{parent}/relatedaccountgroups",
      operationId: "recaptchaenterprise.projects.relatedaccountgroups.list",
      inputSchema: ListRelatedAccountGroupsInput,
      handler: async (input) =>
        client.listRelatedAccountGroups(ListRelatedAccountGroupsInput.parse(input)),
    }),
    defineTool({
      name: "search_related_account_group_memberships",
      description: "Searches group memberships related to a given account.",
      method: "POST",
      path: "/v1/{project}/relatedaccountgroupmemberships:search",
      operationId: "recaptchaenterprise.projects.relatedaccountgroupmemberships.search",
      inputSchema: SearchRelatedAccountGroupMembershipsInput,
      handler: async (input) => {
        const parsed = SearchRelatedAccountGroupMembershipsInput.parse(input);
        return client.searchRelatedAccountGroupMemberships({
          project: parsed.project,
          body: {
            accountId: parsed.accountId,
            hashedAccountId: parsed.hashedAccountId,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          },
          ...common(parsed),
        });
      },
    }),
  ];
}

export const MCP_TOOLS: ReadonlyArray<McpTool<unknown>> = createRecaptchaTools();

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
