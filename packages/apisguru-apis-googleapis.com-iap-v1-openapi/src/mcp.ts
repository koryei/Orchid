/**
 * Semantic MCP server for the Cloud Identity-Aware Proxy API (v1).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { IapClient } from "./client";
import { IapClient as IapClientImpl } from "./client";

/** Query parameters shared by every Google API operation. */
export const commonQuerySchema = z
  .object({
    /** V1 error format. */
    "$.xgafv": z.enum(["1", "2"]).optional(),
    /** OAuth access token. */
    access_token: z.string().optional(),
    /** Data format for response. */
    alt: z.enum(["json", "media", "proto"]).optional(),
    /** JSONP callback. */
    callback: z.string().optional(),
    /** Selector specifying which fields to include in a partial response. */
    fields: z.string().optional(),
    /** API key. Identifies your project and provides API access and quota. */
    key: z.string().optional(),
    /** OAuth 2.0 token for the current user. */
    oauth_token: z.string().optional(),
    /** Returns response with indentations and line breaks. */
    prettyPrint: z.boolean().optional(),
    /** Quota bucket, an arbitrary string of at most 40 characters. */
    quotaUser: z.string().max(40).optional(),
    /** Legacy upload protocol for media. */
    uploadType: z.string().optional(),
    /** Upload protocol for media. */
    upload_protocol: z.string().optional(),
  })
  .strict();

/** A Google resource name such as `projects/123/brands/456`. */
export const resourceNameSchema = z
  .string()
  .min(1)
  .refine((value) => !value.split("/").some((segment) => segment.length === 0 || segment === "." || segment === ".."), {
    message: "resource name must not contain empty, '.' or '..' segments",
  });

/** Expression object used inside IAM bindings. */
export const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

/** Associates members (principals) with a role. */
export const bindingSchema = z
  .object({
    condition: exprSchema.optional(),
    members: z.array(z.string()).optional(),
    role: z.string().optional(),
  })
  .strict();

/** An IAM policy. */
export const policySchema = z
  .object({
    bindings: z.array(bindingSchema).optional(),
    etag: z.string().optional(),
    version: z.number().int().optional(),
  })
  .strict();

/** Encapsulates settings provided to GetIamPolicy. */
export const getPolicyOptionsSchema = z
  .object({
    requestedPolicyVersion: z.number().int().optional(),
  })
  .strict();

/** A TunnelDestGroup. */
export const tunnelDestGroupSchema = z
  .object({
    cidrs: z.array(z.string()).optional(),
    fqdns: z.array(z.string()).optional(),
    name: z.string().optional(),
  })
  .strict();

/** OAuth brand data. */
export const brandSchema = z
  .object({
    applicationTitle: z.string().optional(),
    name: z.string().optional(),
    orgInternalOnly: z.boolean().optional(),
    supportEmail: z.string().optional(),
  })
  .strict();

/** An IAP owned OAuth client. */
export const identityAwareProxyClientSchema = z
  .object({
    displayName: z.string().optional(),
    name: z.string().optional(),
    secret: z.string().optional(),
  })
  .strict();

/** Reauth settings for IAP. */
export const reauthSettingsSchema = z
  .object({
    maxAge: z.string().optional(),
    method: z
      .enum(["METHOD_UNSPECIFIED", "LOGIN", "PASSWORD", "SECURE_KEY", "ENROLLED_SECOND_FACTORS"])
      .optional(),
    policyType: z.enum(["POLICY_TYPE_UNSPECIFIED", "MINIMUM", "DEFAULT"]).optional(),
  })
  .strict();

/** Access related settings for IAP protected apps. */
export const accessSettingsSchema = z
  .object({
    allowedDomainsSettings: z
      .object({
        domains: z.array(z.string()).optional(),
        enable: z.boolean().optional(),
      })
      .strict()
      .optional(),
    corsSettings: z
      .object({
        allowHttpOptions: z.boolean().optional(),
      })
      .strict()
      .optional(),
    gcipSettings: z
      .object({
        loginPageUri: z.string().optional(),
        tenantIds: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    oauthSettings: z
      .object({
        loginHint: z.string().optional(),
        programmaticClients: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    policyDelegationSettings: z
      .object({
        iamPermission: z.string().optional(),
        iamServiceName: z.string().optional(),
        policyName: z
          .object({
            id: z.string().optional(),
            region: z.string().optional(),
            type: z.string().optional(),
          })
          .strict()
          .optional(),
        resource: z
          .object({
            expectedNextState: z.record(z.unknown()).optional(),
            labels: z.record(z.string()).optional(),
            name: z.string().optional(),
            service: z.string().optional(),
            type: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    reauthSettings: reauthSettingsSchema.optional(),
  })
  .strict();

/** The IAP configurable settings. */
export const iapSettingsSchema = z
  .object({
    accessSettings: accessSettingsSchema.optional(),
    applicationSettings: z
      .object({
        accessDeniedPageSettings: z
          .object({
            accessDeniedPageUri: z.string().optional(),
            generateTroubleshootingUri: z.boolean().optional(),
            remediationTokenGenerationEnabled: z.boolean().optional(),
          })
          .strict()
          .optional(),
        attributePropagationSettings: z
          .object({
            enable: z.boolean().optional(),
            expression: z.string().optional(),
            outputCredentials: z
              .array(z.enum(["OUTPUT_CREDENTIALS_UNSPECIFIED", "HEADER", "JWT", "RCTOKEN"]))
              .optional(),
          })
          .strict()
          .optional(),
        cookieDomain: z.string().optional(),
        csmSettings: z
          .object({
            rctokenAud: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    name: z.string().optional(),
  })
  .strict();

/** Schema for tools that take no arguments. */
export const emptyInputSchema = z.object({}).strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: IapClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "delete_tunnel_dest_group",
    description: "Deletes a TunnelDestGroup by its full resource name.",
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "iap.projects.iap_tunnel.locations.destGroups.delete",
    inputSchema: z.object({ name: resourceNameSchema, query: commonQuerySchema.optional() }).strict(),
    handler: async (client, args) => {
      const input = z
        .object({ name: resourceNameSchema, query: commonQuerySchema.optional() })
        .strict()
        .parse(args);
      return client.deleteTunnelDestGroup(input.name, input.query);
    },
  },
  {
    name: "get_tunnel_dest_group",
    description: "Retrieves an existing TunnelDestGroup by its full resource name.",
    method: "GET",
    path: "/v1/{name}",
    operationId: "iap.projects.iap_tunnel.locations.destGroups.get",
    inputSchema: z.object({ name: resourceNameSchema, query: commonQuerySchema.optional() }).strict(),
    handler: async (client, args) => {
      const input = z
        .object({ name: resourceNameSchema, query: commonQuerySchema.optional() })
        .strict()
        .parse(args);
      return client.getTunnelDestGroup(input.name, input.query);
    },
  },
  {
    name: "update_tunnel_dest_group",
    description: "Updates a TunnelDestGroup, optionally limited by a field mask.",
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "iap.projects.iap_tunnel.locations.destGroups.patch",
    inputSchema: z
      .object({
        name: resourceNameSchema,
        body: tunnelDestGroupSchema,
        updateMask: z.string().optional(),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          name: resourceNameSchema,
          body: tunnelDestGroupSchema,
          updateMask: z.string().optional(),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.updateTunnelDestGroup(input.name, input.body, {
        ...input.query,
        updateMask: input.updateMask,
      });
    },
  },
  {
    name: "get_iap_settings",
    description: "Gets the IAP settings on a particular IAP protected resource.",
    method: "GET",
    path: "/v1/{name}:iapSettings",
    operationId: "iap.getIapSettings",
    inputSchema: z.object({ name: resourceNameSchema, query: commonQuerySchema.optional() }).strict(),
    handler: async (client, args) => {
      const input = z
        .object({ name: resourceNameSchema, query: commonQuerySchema.optional() })
        .strict()
        .parse(args);
      return client.getIapSettings(input.name, input.query);
    },
  },
  {
    name: "update_iap_settings",
    description: "Updates the IAP settings on a particular IAP protected resource.",
    method: "PATCH",
    path: "/v1/{name}:iapSettings",
    operationId: "iap.updateIapSettings",
    inputSchema: z
      .object({
        name: resourceNameSchema,
        body: iapSettingsSchema,
        updateMask: z.string().optional(),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          name: resourceNameSchema,
          body: iapSettingsSchema,
          updateMask: z.string().optional(),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.updateIapSettings(input.name, input.body, {
        ...input.query,
        updateMask: input.updateMask,
      });
    },
  },
  {
    name: "reset_identity_aware_proxy_client_secret",
    description: "Resets an IAP OAuth client secret for a compromised client owned by IAP.",
    method: "POST",
    path: "/v1/{name}:resetSecret",
    operationId: "iap.projects.brands.identityAwareProxyClients.resetSecret",
    inputSchema: z.object({ name: resourceNameSchema, query: commonQuerySchema.optional() }).strict(),
    handler: async (client, args) => {
      const input = z
        .object({ name: resourceNameSchema, query: commonQuerySchema.optional() })
        .strict()
        .parse(args);
      return client.resetIdentityAwareProxyClientSecret(input.name, {}, input.query);
    },
  },
  {
    name: "validate_attribute_expression",
    description: "Validates that a CEL expression conforms to IAP restrictions.",
    method: "POST",
    path: "/v1/{name}:validateAttributeExpression",
    operationId: "iap.validateAttributeExpression",
    inputSchema: z
      .object({
        name: resourceNameSchema,
        expression: z.string().optional(),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          name: resourceNameSchema,
          expression: z.string().optional(),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.validateAttributeExpression(input.name, {
        ...input.query,
        expression: input.expression,
      });
    },
  },
  {
    name: "list_brands",
    description: "Lists the existing OAuth brands for the project.",
    method: "GET",
    path: "/v1/{parent}/brands",
    operationId: "iap.projects.brands.list",
    inputSchema: z.object({ parent: resourceNameSchema, query: commonQuerySchema.optional() }).strict(),
    handler: async (client, args) => {
      const input = z
        .object({ parent: resourceNameSchema, query: commonQuerySchema.optional() })
        .strict()
        .parse(args);
      return client.listBrands(input.parent, input.query);
    },
  },
  {
    name: "create_brand",
    description: "Constructs a new internal-only OAuth brand for the project if one does not exist.",
    method: "POST",
    path: "/v1/{parent}/brands",
    operationId: "iap.projects.brands.create",
    inputSchema: z
      .object({ parent: resourceNameSchema, body: brandSchema, query: commonQuerySchema.optional() })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({ parent: resourceNameSchema, body: brandSchema, query: commonQuerySchema.optional() })
        .strict()
        .parse(args);
      return client.createBrand(input.parent, input.body, input.query);
    },
  },
  {
    name: "list_tunnel_dest_groups",
    description:
      "Lists the existing TunnelDestGroups. Use '-' as the location ID to group across all locations.",
    method: "GET",
    path: "/v1/{parent}/destGroups",
    operationId: "iap.projects.iap_tunnel.locations.destGroups.list",
    inputSchema: z
      .object({
        parent: resourceNameSchema,
        pageSize: z.number().int().min(0).max(1000).optional(),
        pageToken: z.string().optional(),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceNameSchema,
          pageSize: z.number().int().min(0).max(1000).optional(),
          pageToken: z.string().optional(),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.listTunnelDestGroups(input.parent, {
        ...input.query,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      });
    },
  },
  {
    name: "create_tunnel_dest_group",
    description: "Creates a new TunnelDestGroup under a project and location.",
    method: "POST",
    path: "/v1/{parent}/destGroups",
    operationId: "iap.projects.iap_tunnel.locations.destGroups.create",
    inputSchema: z
      .object({
        parent: resourceNameSchema,
        body: tunnelDestGroupSchema,
        tunnelDestGroupId: z.string().optional(),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceNameSchema,
          body: tunnelDestGroupSchema,
          tunnelDestGroupId: z.string().optional(),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.createTunnelDestGroup(input.parent, input.body, {
        ...input.query,
        tunnelDestGroupId: input.tunnelDestGroupId,
      });
    },
  },
  {
    name: "list_identity_aware_proxy_clients",
    description: "Lists the existing IAP OAuth clients for the brand.",
    method: "GET",
    path: "/v1/{parent}/identityAwareProxyClients",
    operationId: "iap.projects.brands.identityAwareProxyClients.list",
    inputSchema: z
      .object({
        parent: resourceNameSchema,
        pageSize: z.number().int().min(0).max(1000).optional(),
        pageToken: z.string().optional(),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceNameSchema,
          pageSize: z.number().int().min(0).max(1000).optional(),
          pageToken: z.string().optional(),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.listIdentityAwareProxyClients(input.parent, {
        ...input.query,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      });
    },
  },
  {
    name: "create_identity_aware_proxy_client",
    description: "Creates an IAP OAuth client owned by IAP for an existing internal-only brand.",
    method: "POST",
    path: "/v1/{parent}/identityAwareProxyClients",
    operationId: "iap.projects.brands.identityAwareProxyClients.create",
    inputSchema: z
      .object({
        parent: resourceNameSchema,
        body: identityAwareProxyClientSchema,
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceNameSchema,
          body: identityAwareProxyClientSchema,
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.createIdentityAwareProxyClient(input.parent, input.body, input.query);
    },
  },
  {
    name: "get_iam_policy",
    description: "Gets the access control policy for an IAP protected resource.",
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "iap.getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceNameSchema,
        body: z.object({ options: getPolicyOptionsSchema.optional() }).strict().default({}),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          resource: resourceNameSchema,
          body: z.object({ options: getPolicyOptionsSchema.optional() }).strict().default({}),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.getIamPolicy(input.resource, input.body, input.query);
    },
  },
  {
    name: "set_iam_policy",
    description: "Sets the access control policy for an IAP protected resource, replacing any existing policy.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "iap.setIamPolicy",
    inputSchema: z
      .object({
        resource: resourceNameSchema,
        body: z.object({ policy: policySchema.optional() }).strict(),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          resource: resourceNameSchema,
          body: z.object({ policy: policySchema.optional() }).strict(),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.setIamPolicy(input.resource, input.body, input.query);
    },
  },
  {
    name: "test_iam_permissions",
    description: "Returns permissions that a caller has on the IAP protected resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "iap.testIamPermissions",
    inputSchema: z
      .object({
        resource: resourceNameSchema,
        body: z.object({ permissions: z.array(z.string()).optional() }).strict().default({}),
        query: commonQuerySchema.optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          resource: resourceNameSchema,
          body: z.object({ permissions: z.array(z.string()).optional() }).strict().default({}),
          query: commonQuerySchema.optional(),
        })
        .strict()
        .parse(args);
      return client.testIamPermissions(input.resource, input.body, input.query);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: IapClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: IapClient = new IapClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
