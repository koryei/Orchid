import { z } from "zod";
import { ApiError, GraphClient, redactSecrets } from "./client.js";
import { SDK_ENDPOINTS, type OperationId } from "./routes.js";
import type { ClientOptions } from "./params.js";
import type { QueryValue } from "./models.js";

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

/** Semantic MCP server exposing every operation of the Graph RBAC API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-windows.net-graphrbac-1.6-openapi";
const SERVER_VERSION = "1.6.0";

const MAX_TEXT = 2048;
const MAX_SHORT_TEXT = 512;
const MAX_ARRAY = 256;
const MAX_DEPTH = 16;
const UNSAFE_PATH_VALUE = /[/\\\0]|\.\.|%2e|%2f|%5c/i;

/** Upper bound on strings accepted by MCP schemas (oversized payload defence). */
function boundedText(description: string, max = MAX_TEXT): z.ZodString {
  return z.string().min(1).max(max).describe(description);
}

/** Schema for one path placeholder: bounded and free of traversal payloads. */
function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_TEXT)
    .refine((value) => !UNSAFE_PATH_VALUE.test(value), {
      message: `Unsafe path parameter ${name}: separators, traversal and encoded slashes are rejected`,
    })
    .describe(`Path parameter ${name}`);
}

/** Iterative depth check so hostile nesting cannot exhaust the stack. */
export function exceedsMaxDepth(value: unknown, limit = MAX_DEPTH): boolean {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const current = entry.value;
    if (current !== null && typeof current === "object") {
      if (entry.depth >= limit) {
        return true;
      }
      for (const child of Object.values(current)) {
        stack.push({ value: child, depth: entry.depth + 1 });
      }
    }
  }
  return false;
}

const ownerSchema = z
  .object({
    url: boundedText(
      "Object URL of the owner, e.g. https://graph.windows.net/<tenant>/directoryObjects/<id>"
    ),
  })
  .strict();

const keyCredentialSchema = z
  .object({
    customKeyIdentifier: z.string().max(MAX_TEXT).optional(),
    endDate: z.string().max(MAX_SHORT_TEXT).optional(),
    keyId: z.string().max(MAX_SHORT_TEXT).optional(),
    startDate: z.string().max(MAX_SHORT_TEXT).optional(),
    type: z.string().max(MAX_SHORT_TEXT).optional(),
    usage: z.string().max(MAX_SHORT_TEXT).optional(),
    value: z.string().max(MAX_TEXT).optional(),
  })
  .strict();

const passwordCredentialSchema = z
  .object({
    customKeyIdentifier: z.string().max(MAX_TEXT).optional(),
    endDate: z.string().max(MAX_SHORT_TEXT).optional(),
    keyId: z.string().max(MAX_SHORT_TEXT).optional(),
    startDate: z.string().max(MAX_SHORT_TEXT).optional(),
    value: z.string().max(MAX_TEXT).optional(),
  })
  .strict();

const passwordProfileSchema = z
  .object({
    password: boundedText("Password value", MAX_SHORT_TEXT),
    forceChangePasswordNextLogin: z.boolean().optional(),
  })
  .strict();

/** Query parameter schemas keyed by operation. */
const QUERY_SCHEMAS: Partial<Record<OperationId, Record<string, z.ZodTypeAny>>> = {
  Applications_List: { "$filter": boundedText("OData filter expression").optional() },
  DeletedApplications_List: { "$filter": boundedText("OData filter expression").optional() },
  Domains_List: { "$filter": boundedText("OData filter expression").optional() },
  Groups_List: { "$filter": boundedText("OData filter expression").optional() },
  ServicePrincipals_List: { "$filter": boundedText("OData filter expression").optional() },
  OAuth2PermissionGrant_List: {
    "$filter": boundedText(
      "OData filter, e.g. clientId eq '<service principal object id>'"
    ).optional(),
  },
  Users_List: {
    "$filter": boundedText("OData filter expression").optional(),
    "$expand": boundedText("Expand value for the operation result").optional(),
    "$top": z.number().int().min(1).max(999).optional().describe("Maximum number of results per response"),
  },
};

/** Request body schemas keyed by operation. */
const BODY_SCHEMAS: Partial<Record<OperationId, z.ZodTypeAny>> = {
  Applications_Create: z
    .object({
      displayName: boundedText("The display name of the application"),
      identifierUris: z.array(boundedText("An identifier URI")).max(MAX_ARRAY).optional(),
    })
    .strict(),
  Applications_Patch: z
    .object({
      displayName: boundedText("The display name of the application").optional(),
      identifierUris: z.array(boundedText("An identifier URI")).max(MAX_ARRAY).optional(),
    })
    .strict(),
  Applications_AddOwner: ownerSchema,
  Groups_AddOwner: ownerSchema,
  ServicePrincipals_AddOwner: ownerSchema,
  Applications_UpdateKeyCredentials: z
    .object({ value: z.array(keyCredentialSchema).max(MAX_ARRAY) })
    .strict(),
  ServicePrincipals_UpdateKeyCredentials: z
    .object({ value: z.array(keyCredentialSchema).max(MAX_ARRAY) })
    .strict(),
  Applications_UpdatePasswordCredentials: z
    .object({ value: z.array(passwordCredentialSchema).max(MAX_ARRAY) })
    .strict(),
  ServicePrincipals_UpdatePasswordCredentials: z
    .object({ value: z.array(passwordCredentialSchema).max(MAX_ARRAY) })
    .strict(),
  Groups_Create: z
    .object({
      displayName: boundedText("Group display name"),
      mailEnabled: z.boolean().describe("Must be false: only pure security groups can be created"),
      mailNickname: boundedText("Mail nickname"),
      securityEnabled: z.boolean().describe("Must be true: only pure security groups can be created"),
    })
    .strict(),
  Groups_AddMember: z
    .object({
      url: boundedText("Member object URL inside the tenant directory"),
    })
    .strict(),
  Groups_GetMemberGroups: z.object({ securityEnabledOnly: z.boolean() }).strict(),
  Users_GetMemberGroups: z.object({ securityEnabledOnly: z.boolean() }).strict(),
  Groups_IsMemberOf: z
    .object({ groupId: boundedText("Group object id"), memberId: boundedText("Member object id") })
    .strict(),
  Objects_GetObjectsByObjectIds: z
    .object({
      objectIds: z.array(boundedText("Directory object id")).max(MAX_ARRAY).optional(),
      types: z.array(boundedText("Object type")).max(MAX_ARRAY).optional(),
      includeDirectoryObjectReferences: z.boolean().optional(),
    })
    .strict(),
  OAuth2PermissionGrant_Create: z
    .object({
      clientId: boundedText("Service principal object id of the client app"),
      consentType: z.enum(["AllPrincipals", "Principal"]).optional(),
      expiryTime: z.string().max(MAX_SHORT_TEXT).optional(),
      objectId: z.string().max(MAX_SHORT_TEXT).optional(),
      principalId: z.string().max(MAX_SHORT_TEXT).nullable().optional(),
      resourceId: z.string().max(MAX_SHORT_TEXT).optional(),
      scope: z.string().max(MAX_TEXT).optional(),
      startTime: z.string().max(MAX_SHORT_TEXT).optional(),
      "odata.type": z.string().max(MAX_SHORT_TEXT).optional(),
    })
    .strict(),
  ServicePrincipals_Create: z
    .object({
      appId: boundedText("The application ID"),
      accountEnabled: z.boolean().optional(),
      appRoleAssignmentRequired: z.boolean().optional(),
      servicePrincipalType: z.string().max(MAX_SHORT_TEXT).optional(),
      tags: z.array(z.string().max(MAX_SHORT_TEXT)).max(MAX_ARRAY).optional(),
    })
    .strict(),
  ServicePrincipals_Update: z
    .object({
      accountEnabled: z.boolean().optional(),
      appRoleAssignmentRequired: z.boolean().optional(),
      servicePrincipalType: z.string().max(MAX_SHORT_TEXT).optional(),
      tags: z.array(z.string().max(MAX_SHORT_TEXT)).max(MAX_ARRAY).optional(),
    })
    .strict(),
  Users_Create: z
    .object({
      accountEnabled: z.boolean(),
      displayName: boundedText("Display name"),
      mailNickname: boundedText("Mail nickname"),
      userPrincipalName: boundedText("User principal name"),
      passwordProfile: passwordProfileSchema,
      mail: z.string().max(MAX_TEXT).optional(),
    })
    .strict(),
  Users_Update: z
    .object({
      accountEnabled: z.boolean().optional(),
      displayName: boundedText("Display name").optional(),
      mail: z.string().max(MAX_TEXT).optional(),
      mailNickname: boundedText("Mail nickname").optional(),
      userPrincipalName: boundedText("User principal name").optional(),
      passwordProfile: passwordProfileSchema.optional(),
    })
    .strict(),
};

/** Human readable description for every operation. */
const DESCRIPTIONS: Record<OperationId, string> = {
  Applications_List: "Lists applications by filter parameters.",
  Applications_Create: "Create a new application.",
  Applications_Delete: "Delete an application.",
  Applications_Get: "Get an application by object ID.",
  Applications_Patch: "Update an existing application.",
  Applications_AddOwner: "Add an owner to an application.",
  Applications_RemoveOwner: "Remove an owner from an application.",
  Applications_ListKeyCredentials: "Get the keyCredentials associated with an application.",
  Applications_UpdateKeyCredentials: "Update the keyCredentials associated with an application.",
  Applications_ListOwners: "List the directory objects that are owners of an application.",
  Applications_ListPasswordCredentials: "Get the passwordCredentials associated with an application.",
  Applications_UpdatePasswordCredentials: "Update the passwordCredentials associated with an application.",
  DeletedApplications_List: "Gets a list of deleted applications in the directory.",
  DeletedApplications_HardDelete: "Hard-delete a deleted application.",
  DeletedApplications_Restore: "Restores the deleted application in the directory.",
  Domains_List: "Gets a list of domains for the current tenant.",
  Domains_Get: "Gets a specific domain in the current tenant.",
  Objects_GetObjectsByObjectIds: "Gets the directory objects specified in a list of object IDs.",
  Groups_List: "Gets a list of groups for the current tenant.",
  Groups_Create: "Create a group in the directory.",
  Groups_AddMember: "Add a member to a group.",
  Groups_RemoveMember: "Remove a member from a group.",
  Groups_Delete: "Delete a group from the directory.",
  Groups_Get: "Gets group information from the directory.",
  Groups_AddOwner: "Add an owner to a group.",
  Groups_RemoveOwner: "Remove an owner from a group.",
  Groups_GetMemberGroups: "Gets the object IDs of groups of which the specified group is a member.",
  Groups_GetGroupMembers: "Gets the members of a group.",
  Groups_ListOwners: "List the directory objects that are owners of a group.",
  Groups_IsMemberOf: "Checks whether a principal is a direct or transitive member of a group.",
  SignedInUser_Get: "Gets the details for the currently logged-in user.",
  SignedInUser_ListOwnedObjects: "Get the list of directory objects that are owned by the signed-in user.",
  OAuth2PermissionGrant_List: "Queries OAuth2 permission grants for the relevant service principal object id.",
  OAuth2PermissionGrant_Create: "Grants OAuth2 permissions for the relevant resource ids of an app.",
  OAuth2PermissionGrant_Delete: "Delete an OAuth2 permission grant.",
  ServicePrincipals_List: "Gets a list of service principals from the current tenant.",
  ServicePrincipals_Create: "Creates a service principal in the directory.",
  ServicePrincipals_Delete: "Deletes a service principal from the directory.",
  ServicePrincipals_Get: "Gets service principal information from the directory.",
  ServicePrincipals_Update: "Updates a service principal in the directory.",
  ServicePrincipals_AddOwner: "Add an owner to a service principal.",
  ServicePrincipals_RemoveOwner: "Remove an owner from a service principal.",
  ServicePrincipals_ListAppRoleAssignedTo: "Principals assigned to this service principal.",
  ServicePrincipals_ListAppRoleAssignments: "Applications that the service principal is assigned to.",
  ServicePrincipals_ListKeyCredentials: "Get the keyCredentials associated with a service principal.",
  ServicePrincipals_UpdateKeyCredentials: "Update the keyCredentials associated with a service principal.",
  ServicePrincipals_ListOwners: "List the directory objects that are owners of a service principal.",
  ServicePrincipals_ListPasswordCredentials: "Gets the passwordCredentials associated with a service principal.",
  ServicePrincipals_UpdatePasswordCredentials:
    "Updates the passwordCredentials associated with a service principal.",
  Applications_GetServicePrincipalsIdByAppId: "Gets an object id for a given application id from the current tenant.",
  Users_List: "Gets a list of users for the current tenant.",
  Users_Create: "Create a new user.",
  Users_GetMemberGroups: "Gets the object IDs of groups of which the user is a member.",
  Users_Delete: "Delete a user.",
  Users_Get: "Gets user information from the directory.",
  Users_Update: "Updates a user.",
};

/** Path placeholders of one operation, excluding the tenant identifier. */
function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name.length > 0 && name !== "tenantID") {
      names.push(name);
    }
  }
  return names;
}

/** Snake-case tool name derived from an operation id. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

function buildSchema(operationId: OperationId, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathParamSchema(name);
  }
  for (const [key, schema] of Object.entries(QUERY_SCHEMAS[operationId] ?? {})) {
    shape[key] = schema;
  }
  const bodySchema = BODY_SCHEMAS[operationId];
  if (bodySchema) {
    shape["body"] = bodySchema.describe("JSON request body");
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GraphClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const operationId = endpoint.operationId;
    const inputSchema = buildSchema(operationId, endpoint.path);
    const paramNames = pathParamNames(endpoint.path);
    const queryKeys = Object.keys(QUERY_SCHEMAS[operationId] ?? {});
    const hasBody = BODY_SCHEMAS[operationId] !== undefined;
    return {
      name: toolName(operationId),
      description: DESCRIPTIONS[operationId],
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        if (exceedsMaxDepth(input)) {
          return errorResult(new Error("Input nesting too deep"));
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const data = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const name of paramNames) {
          pathParams[name] = String(data[name]);
        }
        const query: Record<string, QueryValue> = {};
        for (const key of queryKeys) {
          const value = data[key];
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            query[key] = value;
          }
        }
        try {
          const result = await client.request(operationId, {
            pathParams,
            query,
            body: hasBody ? data["body"] : undefined,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GraphClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GraphClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GraphClient());

export type { ClientOptions };
