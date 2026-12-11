/**
 * Semantic MCP server for Amazon Verified Permissions (2021-12-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Raw tool input is sanitised before validation, so prototype-pollution keys
 * and pathologically nested payloads are neutralised before Zod sees them.
 */
import { z } from "zod";
import {
  VerifiedPermissionsClient,
  type CreateIdentitySourceRequest,
  type CreatePolicyRequest,
  type CreatePolicyStoreRequest,
  type CreatePolicyTemplateRequest,
  type DeleteIdentitySourceRequest,
  type DeletePolicyRequest,
  type DeletePolicyStoreRequest,
  type DeletePolicyTemplateRequest,
  type GetIdentitySourceRequest,
  type GetPolicyRequest,
  type GetPolicyStoreRequest,
  type GetPolicyTemplateRequest,
  type GetSchemaRequest,
  type IsAuthorizedRequest,
  type IsAuthorizedWithTokenRequest,
  type JsonObject,
  type ListIdentitySourcesRequest,
  type ListPoliciesRequest,
  type ListPolicyStoresRequest,
  type ListPolicyTemplatesRequest,
  type PutSchemaRequest,
  type UpdateIdentitySourceRequest,
  type UpdatePolicyRequest,
  type UpdatePolicyStoreRequest,
  type UpdatePolicyTemplateRequest,
} from "./client";
import { sanitizeJson } from "./security";

const policyStoreIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Identifier of the policy store, e.g. PSEXAMPLEabcdefg111111.");

const policyIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Identifier of a policy, e.g. SPEXAMPLEabcdefg111111.");

const policyTemplateIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Identifier of a policy template, e.g. PTEXAMPLEabcdefg111111.");

const identitySourceIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Identifier of an identity source, e.g. ISEXAMPLEabcdefg111111.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Idempotency token, typically a UUID, so retries are safe.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(8000)
  .describe("Pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .describe("Maximum number of items to return on one page.");

const principalEntityTypeSchema = z
  .string()
  .min(1)
  .max(200)
  .describe('Cedar entity type of principals, e.g. "User".');

const timestampSchema = z.string().describe("ISO-8601 date-time returned by the service.");

const entityIdentifierSchema = z
  .object({
    entityType: z.string().min(1).max(200).describe("Cedar entity type, e.g. User."),
    entityId: z.string().min(1).max(200).describe("Unique entity identifier."),
  })
  .describe("Identifier of a Cedar entity, including its type and id.");

const actionIdentifierSchema = z
  .object({
    actionType: z.string().min(1).max(200).describe("Cedar action type, e.g. Action."),
    actionId: z.string().min(1).max(200).describe("Cedar action id, e.g. readPhoto."),
  })
  .describe("Identifier of the action being authorized.");

const attributeValueSchema: z.ZodType<JsonObject> = z
  .object({
    boolean: z.boolean().optional(),
    entityIdentifier: entityIdentifierSchema.optional(),
    long: z.number().optional(),
    string: z.string().optional(),
    set: z.array(z.lazy(() => attributeValueSchema)).optional(),
    record: z.record(z.lazy(() => attributeValueSchema)).optional(),
  })
  .describe("One Cedar attribute value.");

const contextDefinitionSchema = z
  .object({
    contextMap: z
      .record(attributeValueSchema)
      .describe("Attributes available to when/unless clauses.")
      .optional(),
  })
  .describe("Additional context for the authorization request.");

const entitiesDefinitionSchema = z
  .object({
    entityList: z
      .array(
        z.object({
          identifier: entityIdentifierSchema,
          attributes: z.record(attributeValueSchema).optional(),
          parents: z.array(entityIdentifierSchema).optional(),
        })
      )
      .describe("Entities needed to evaluate the request.")
      .optional(),
  })
  .describe("Entities considered while evaluating an authorization request.");

const validationSettingsSchema = z
  .object({
    mode: z.enum(["OFF", "STRICT"]).describe("Validation mode of the policy store."),
  })
  .describe("Policy validation settings of the policy store.");

const cognitoUserPoolConfigurationSchema = z
  .object({
    userPoolArn: z
      .string()
      .min(1)
      .max(255)
      .describe("ARN of the Amazon Cognito user pool."),
    clientIds: z
      .array(z.string().min(1).max(255))
      .describe("Application client IDs of the user pool.")
      .optional(),
  })
  .describe("Amazon Cognito user pool used as an identity provider.");

const configurationSchema = z
  .object({ cognitoUserPoolConfiguration: cognitoUserPoolConfigurationSchema.optional() })
  .describe("Configuration of a new identity source.");

const updateConfigurationSchema = z
  .object({
    cognitoUserPoolConfiguration: z
      .object({
        userPoolArn: z.string().min(1).max(255).describe("ARN of the user pool."),
        clientIds: z.array(z.string().min(1).max(255)).optional(),
      })
      .optional(),
  })
  .describe("Replacement configuration for an existing identity source.");

const policyDefinitionSchema = z
  .object({
    static: z
      .object({
        description: z.string().max(150).optional(),
        statement: z.string().min(1).max(10000).describe("Cedar policy text."),
      })
      .optional(),
    templateLinked: z
      .object({
        policyTemplateId: policyTemplateIdSchema,
        principal: entityIdentifierSchema.optional(),
        resource: entityIdentifierSchema.optional(),
      })
      .optional(),
  })
  .describe("Definition of a new policy: either static or templateLinked.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: VerifiedPermissionsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: VerifiedPermissionsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: VerifiedPermissionsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

/** Largest serialised tool payload accepted before validation. */
export const MAX_TOOL_INPUT_CHARS = 1_000_000;

let sharedClient: VerifiedPermissionsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): VerifiedPermissionsClient {
  if (sharedClient === null) {
    sharedClient = new VerifiedPermissionsClient();
  }
  return sharedClient;
}

/**
 * Strips prototype-polluting keys, bounds nesting depth and rejects oversized
 * payloads before a schema is allowed to inspect hostile tool input.
 */
export function hardenToolInput(input: unknown): unknown {
  const sanitized = sanitizeJson(input);
  const serialized = JSON.stringify(sanitized ?? null);
  if (serialized !== undefined && serialized.length > MAX_TOOL_INPUT_CHARS) {
    throw new Error(`MCP tool input exceeds ${MAX_TOOL_INPUT_CHARS} characters`);
  }
  return sanitized;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: VerifiedPermissionsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(hardenToolInput(input)) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const PREFIX = "/#X-Amz-Target=VerifiedPermissions.";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateIdentitySource",
    description:
      "Creates a reference to an Amazon Cognito user pool as an external identity provider.",
    method: "POST",
    path: `${PREFIX}CreateIdentitySource`,
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      policyStoreId: policyStoreIdSchema,
      configuration: configurationSchema,
      principalEntityType: principalEntityTypeSchema.optional(),
    }),
    handler: (input, client) =>
      client.createIdentitySource(input as CreateIdentitySourceRequest),
  }),
  defineTool({
    name: "CreatePolicy",
    description: "Creates a Cedar policy and saves it in the specified policy store.",
    method: "POST",
    path: `${PREFIX}CreatePolicy`,
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      policyStoreId: policyStoreIdSchema,
      definition: policyDefinitionSchema,
    }),
    handler: (input, client) => client.createPolicy(input as CreatePolicyRequest),
  }),
  defineTool({
    name: "CreatePolicyStore",
    description: "Creates a policy store, the container for policies, templates and schemas.",
    method: "POST",
    path: `${PREFIX}CreatePolicyStore`,
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      validationSettings: validationSettingsSchema,
    }),
    handler: (input, client) => client.createPolicyStore(input as CreatePolicyStoreRequest),
  }),
  defineTool({
    name: "CreatePolicyTemplate",
    description: "Creates a policy template that can be instantiated into concrete policies.",
    method: "POST",
    path: `${PREFIX}CreatePolicyTemplate`,
    inputSchema: z.object({
      clientToken: clientTokenSchema.optional(),
      policyStoreId: policyStoreIdSchema,
      description: z.string().max(150).describe("Description of the template.").optional(),
      statement: z.string().min(1).max(10000).describe("Cedar policy template text."),
    }),
    handler: (input, client) => client.createPolicyTemplate(input as CreatePolicyTemplateRequest),
  }),
  defineTool({
    name: "DeleteIdentitySource",
    description: "Deletes an identity source that references an identity provider such as Cognito.",
    method: "POST",
    path: `${PREFIX}DeleteIdentitySource`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      identitySourceId: identitySourceIdSchema,
    }),
    handler: (input, client) => client.deleteIdentitySource(input as DeleteIdentitySourceRequest),
  }),
  defineTool({
    name: "DeletePolicy",
    description: "Deletes the specified policy from the policy store.",
    method: "POST",
    path: `${PREFIX}DeletePolicy`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      policyId: policyIdSchema,
    }),
    handler: (input, client) => client.deletePolicy(input as DeletePolicyRequest),
  }),
  defineTool({
    name: "DeletePolicyStore",
    description: "Deletes the specified policy store.",
    method: "POST",
    path: `${PREFIX}DeletePolicyStore`,
    inputSchema: z.object({ policyStoreId: policyStoreIdSchema }),
    handler: (input, client) => client.deletePolicyStore(input as DeletePolicyStoreRequest),
  }),
  defineTool({
    name: "DeletePolicyTemplate",
    description: "Deletes the specified policy template and every policy created from it.",
    method: "POST",
    path: `${PREFIX}DeletePolicyTemplate`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      policyTemplateId: policyTemplateIdSchema,
    }),
    handler: (input, client) => client.deletePolicyTemplate(input as DeletePolicyTemplateRequest),
  }),
  defineTool({
    name: "GetIdentitySource",
    description: "Retrieves the details about the specified identity source.",
    method: "POST",
    path: `${PREFIX}GetIdentitySource`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      identitySourceId: identitySourceIdSchema,
    }),
    handler: (input, client) => client.getIdentitySource(input as GetIdentitySourceRequest),
  }),
  defineTool({
    name: "GetPolicy",
    description: "Retrieves information about the specified policy.",
    method: "POST",
    path: `${PREFIX}GetPolicy`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      policyId: policyIdSchema,
    }),
    handler: (input, client) => client.getPolicy(input as GetPolicyRequest),
  }),
  defineTool({
    name: "GetPolicyStore",
    description: "Retrieves details about a policy store.",
    method: "POST",
    path: `${PREFIX}GetPolicyStore`,
    inputSchema: z.object({ policyStoreId: policyStoreIdSchema }),
    handler: (input, client) => client.getPolicyStore(input as GetPolicyStoreRequest),
  }),
  defineTool({
    name: "GetPolicyTemplate",
    description: "Retrieves the details for the specified policy template.",
    method: "POST",
    path: `${PREFIX}GetPolicyTemplate`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      policyTemplateId: policyTemplateIdSchema,
    }),
    handler: (input, client) => client.getPolicyTemplate(input as GetPolicyTemplateRequest),
  }),
  defineTool({
    name: "GetSchema",
    description: "Retrieves the details for the specified schema in the specified policy store.",
    method: "POST",
    path: `${PREFIX}GetSchema`,
    inputSchema: z.object({ policyStoreId: policyStoreIdSchema }),
    handler: (input, client) => client.getSchema(input as GetSchemaRequest),
  }),
  defineTool({
    name: "IsAuthorized",
    description: "Makes an authorization decision about a service request described in the parameters.",
    method: "POST",
    path: `${PREFIX}IsAuthorized`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      principal: entityIdentifierSchema.optional(),
      action: actionIdentifierSchema.optional(),
      resource: entityIdentifierSchema.optional(),
      context: contextDefinitionSchema.optional(),
      entities: entitiesDefinitionSchema.optional(),
    }),
    handler: (input, client) => client.isAuthorized(input as IsAuthorizedRequest),
  }),
  defineTool({
    name: "IsAuthorizedWithToken",
    description: "Makes an authorization decision where the principal comes from an identity token.",
    method: "POST",
    path: `${PREFIX}IsAuthorizedWithToken`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      identityToken: z.string().min(1).max(131072).describe("Identity token from the IdP.").optional(),
      accessToken: z.string().min(1).max(131072).describe("Access token from the IdP.").optional(),
      action: actionIdentifierSchema.optional(),
      resource: entityIdentifierSchema.optional(),
      context: contextDefinitionSchema.optional(),
      entities: entitiesDefinitionSchema.optional(),
    }),
    handler: (input, client) =>
      client.isAuthorizedWithToken(input as IsAuthorizedWithTokenRequest),
  }),
  defineTool({
    name: "ListIdentitySources",
    description: "Returns a paginated list of all identity sources in the specified policy store.",
    method: "POST",
    path: `${PREFIX}ListIdentitySources`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: z
        .array(z.object({ principalEntityType: principalEntityTypeSchema.optional() }))
        .max(10)
        .describe("Filters limiting the returned identity sources.")
        .optional(),
    }),
    handler: (input, client) => client.listIdentitySources(input as ListIdentitySourcesRequest),
  }),
  defineTool({
    name: "ListPolicies",
    description: "Returns a paginated list of all policies stored in the specified policy store.",
    method: "POST",
    path: `${PREFIX}ListPolicies`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filter: z
        .object({
          principal: z
            .object({
              unspecified: z.boolean().optional(),
              identifier: entityIdentifierSchema.optional(),
            })
            .optional(),
          resource: z
            .object({
              unspecified: z.boolean().optional(),
              identifier: entityIdentifierSchema.optional(),
            })
            .optional(),
          policyType: z.enum(["STATIC", "TEMPLATE_LINKED"]).optional(),
          policyTemplateId: policyTemplateIdSchema.optional(),
        })
        .describe("Filter limiting the returned policies.")
        .optional(),
    }),
    handler: (input, client) => client.listPolicies(input as ListPoliciesRequest),
  }),
  defineTool({
    name: "ListPolicyStores",
    description: "Returns a paginated list of all policy stores in the calling AWS account.",
    method: "POST",
    path: `${PREFIX}ListPolicyStores`,
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listPolicyStores(input as ListPolicyStoresRequest),
  }),
  defineTool({
    name: "ListPolicyTemplates",
    description: "Returns a paginated list of all policy templates in the specified policy store.",
    method: "POST",
    path: `${PREFIX}ListPolicyTemplates`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listPolicyTemplates(input as ListPolicyTemplatesRequest),
  }),
  defineTool({
    name: "PutSchema",
    description: "Creates or updates the policy schema in the specified policy store.",
    method: "POST",
    path: `${PREFIX}PutSchema`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      definition: z.object({
        cedarJson: z.string().min(1).max(10000).describe("Cedar schema JSON.").optional(),
      }),
    }),
    handler: (input, client) => client.putSchema(input as PutSchemaRequest),
  }),
  defineTool({
    name: "UpdateIdentitySource",
    description: "Updates the specified identity source to use a new IdP configuration.",
    method: "POST",
    path: `${PREFIX}UpdateIdentitySource`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      identitySourceId: identitySourceIdSchema,
      updateConfiguration: updateConfigurationSchema,
      principalEntityType: principalEntityTypeSchema.optional(),
    }),
    handler: (input, client) => client.updateIdentitySource(input as UpdateIdentitySourceRequest),
  }),
  defineTool({
    name: "UpdatePolicy",
    description: "Modifies a Cedar static policy in the specified policy store.",
    method: "POST",
    path: `${PREFIX}UpdatePolicy`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      policyId: policyIdSchema,
      definition: z.object({
        static: z
          .object({
            description: z.string().max(150).optional(),
            statement: z.string().min(1).max(10000).describe("Updated Cedar policy text."),
          })
          .optional(),
      }),
    }),
    handler: (input, client) => client.updatePolicy(input as UpdatePolicyRequest),
  }),
  defineTool({
    name: "UpdatePolicyStore",
    description: "Modifies the validation setting for a policy store.",
    method: "POST",
    path: `${PREFIX}UpdatePolicyStore`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      validationSettings: validationSettingsSchema,
    }),
    handler: (input, client) => client.updatePolicyStore(input as UpdatePolicyStoreRequest),
  }),
  defineTool({
    name: "UpdatePolicyTemplate",
    description: "Updates the specified policy template.",
    method: "POST",
    path: `${PREFIX}UpdatePolicyTemplate`,
    inputSchema: z.object({
      policyStoreId: policyStoreIdSchema,
      policyTemplateId: policyTemplateIdSchema,
      description: z.string().max(150).describe("New description of the template.").optional(),
      statement: z.string().min(1).max(10000).describe("New Cedar template text."),
    }),
    handler: (input, client) => client.updatePolicyTemplate(input as UpdatePolicyTemplateRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: VerifiedPermissionsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Timestamp of the most recent policy store update, if the payload has one. */
export function lastUpdatedAt(payload: JsonObject): string | undefined {
  const value = payload.lastUpdatedDate;
  return typeof value === "string" ? value : undefined;
}

/** Timestamp schema shared with consumers that validate responses. */
export const createdAtSchema = timestampSchema;
