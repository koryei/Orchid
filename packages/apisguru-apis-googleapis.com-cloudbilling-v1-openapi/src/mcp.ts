import { z } from "zod";
import { ApiError, CloudBillingClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Billing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudbilling-v1-openapi";
const SERVER_VERSION = "0.0.1";

const resourceName = z.string().min(1);
const pageSize = z.number().int().min(0).optional();
const pageToken = z.string().min(1).optional();
const filter = z.string().optional();

const billingAccountBody = z
  .object({
    displayName: z.string().optional(),
    masterBillingAccount: z.string().optional(),
    name: z.string().optional(),
    open: z.boolean().optional(),
    parent: z.string().optional(),
  })
  .strict();

const projectBillingInfoBody = z
  .object({
    billingAccountName: z.string().optional(),
    billingEnabled: z.boolean().optional(),
    name: z.string().optional(),
    projectId: z.string().optional(),
  })
  .strict();

const policyBody = z
  .object({
    auditConfigs: z
      .array(
        z
          .object({
            auditLogConfigs: z
              .array(z.object({ exemptedMembers: z.array(z.string()).optional(), logType: z.string().optional() }).strict())
              .optional(),
            service: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    bindings: z
      .array(
        z
          .object({
            condition: z
              .object({
                description: z.string().optional(),
                expression: z.string().optional(),
                location: z.string().optional(),
                title: z.string().optional(),
              })
              .strict()
              .optional(),
            members: z.array(z.string()).optional(),
            role: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    etag: z.string().optional(),
    version: z.number().int().optional(),
  })
  .strict();

const billingAccountsListSchema = z.object({ filter, pageSize, pageToken, parent: z.string().optional() }).strict();
const billingAccountsCreateSchema = z.object({ parent: z.string().optional(), body: billingAccountBody.optional() }).strict();
const servicesListSchema = z.object({ pageSize, pageToken }).strict();
const organizationsMoveSchema = z.object({ destinationParent: resourceName, name: resourceName }).strict();
const nameSchema = z.object({ name: resourceName }).strict();
const patchSchema = z.object({ name: resourceName, updateMask: z.string().optional(), body: billingAccountBody.optional() }).strict();
const updateBillingInfoSchema = z.object({ name: resourceName, body: projectBillingInfoBody.optional() }).strict();
const projectsListSchema = z.object({ name: resourceName, pageSize, pageToken }).strict();
const moveSchema = z.object({ name: resourceName, body: z.object({ destinationParent: z.string().optional() }).strict().optional() }).strict();
const parentBillingAccountsListSchema = z.object({ parent: resourceName, filter, pageSize, pageToken }).strict();
const parentBillingAccountsCreateSchema = z.object({ parent: resourceName, body: billingAccountBody.optional() }).strict();
const skusListSchema = z
  .object({
    parent: resourceName,
    currencyCode: z.string().optional(),
    endTime: z.string().optional(),
    pageSize,
    pageToken,
    startTime: z.string().optional(),
  })
  .strict();
const subAccountsListSchema = z.object({ parent: resourceName, filter, pageSize, pageToken }).strict();
const subAccountsCreateSchema = z.object({ parent: resourceName, body: billingAccountBody.optional() }).strict();
const getIamPolicySchema = z.object({ resource: resourceName, optionsRequestedPolicyVersion: z.number().int().min(0).optional() }).strict();
const setIamPolicySchema = z
  .object({ resource: resourceName, body: z.object({ policy: policyBody.optional(), updateMask: z.string().optional() }).strict().optional() })
  .strict();
const testIamPermissionsSchema = z
  .object({ resource: resourceName, body: z.object({ permissions: z.array(z.string()).optional() }).strict().optional() })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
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
export function createMcpTools(client: CloudBillingClient): readonly McpTool[] {
  return [
    {
      name: "billing_accounts_list",
      description: "List billing accounts the caller can view (GET /v1/billingAccounts), with filter, paging and parent.",
      method: "GET",
      path: "/v1/billingAccounts",
      operationId: "cloudbilling.billingAccounts.list",
      inputSchema: billingAccountsListSchema,
      handler: (input) =>
        run(billingAccountsListSchema, input, (parsed) =>
          client.billingAccountsList({ filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken, parent: parsed.parent })
        ),
    },
    {
      name: "billing_accounts_create",
      description: "Create a billing subaccount (POST /v1/billingAccounts) optionally under a parent billing account.",
      method: "POST",
      path: "/v1/billingAccounts",
      operationId: "cloudbilling.billingAccounts.create",
      inputSchema: billingAccountsCreateSchema,
      handler: (input) =>
        run(billingAccountsCreateSchema, input, (parsed) => client.billingAccountsCreate({ parent: parsed.parent, body: parsed.body })),
    },
    {
      name: "services_list",
      description: "List all public cloud services (GET /v1/services) with paging.",
      method: "GET",
      path: "/v1/services",
      operationId: "cloudbilling.services.list",
      inputSchema: servicesListSchema,
      handler: (input) =>
        run(servicesListSchema, input, (parsed) => client.servicesList({ pageSize: parsed.pageSize, pageToken: parsed.pageToken })),
    },
    {
      name: "organizations_billing_accounts_move",
      description: "Change which organization a billing account belongs to (GET /v1/{destinationParent}/{name}:move).",
      method: "GET",
      path: "/v1/{destinationParent}/{name}:move",
      operationId: "cloudbilling.organizations.billingAccounts.move",
      inputSchema: organizationsMoveSchema,
      handler: (input) =>
        run(organizationsMoveSchema, input, (parsed) =>
          client.organizationsBillingAccountsMove({ destinationParent: parsed.destinationParent, name: parsed.name })
        ),
    },
    {
      name: "billing_accounts_get",
      description: "Get a single billing account by resource name (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "cloudbilling.billingAccounts.get",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, (parsed) => client.billingAccountsGet({ name: parsed.name })),
    },
    {
      name: "billing_accounts_patch",
      description: "Update billing account fields such as displayName (PATCH /v1/{name}) with an optional update mask.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "cloudbilling.billingAccounts.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, (parsed) => client.billingAccountsPatch({ name: parsed.name, updateMask: parsed.updateMask, body: parsed.body })),
    },
    {
      name: "projects_get_billing_info",
      description: "Get the billing information of a project (GET /v1/{name}/billingInfo).",
      method: "GET",
      path: "/v1/{name}/billingInfo",
      operationId: "cloudbilling.projects.getBillingInfo",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, (parsed) => client.projectsGetBillingInfo({ name: parsed.name })),
    },
    {
      name: "projects_update_billing_info",
      description: "Set or clear the billing account associated with a project (PUT /v1/{name}/billingInfo).",
      method: "PUT",
      path: "/v1/{name}/billingInfo",
      operationId: "cloudbilling.projects.updateBillingInfo",
      inputSchema: updateBillingInfoSchema,
      handler: (input) =>
        run(updateBillingInfoSchema, input, (parsed) => client.projectsUpdateBillingInfo({ name: parsed.name, body: parsed.body })),
    },
    {
      name: "billing_accounts_projects_list",
      description: "List the projects associated with a billing account (GET /v1/{name}/projects).",
      method: "GET",
      path: "/v1/{name}/projects",
      operationId: "cloudbilling.billingAccounts.projects.list",
      inputSchema: projectsListSchema,
      handler: (input) =>
        run(projectsListSchema, input, (parsed) =>
          client.billingAccountsProjectsList({ name: parsed.name, pageSize: parsed.pageSize, pageToken: parsed.pageToken })
        ),
    },
    {
      name: "billing_accounts_move",
      description: "Move a billing account to another organization (POST /v1/{name}:move).",
      method: "POST",
      path: "/v1/{name}:move",
      operationId: "cloudbilling.billingAccounts.move",
      inputSchema: moveSchema,
      handler: (input) => run(moveSchema, input, (parsed) => client.billingAccountsMove({ name: parsed.name, body: parsed.body })),
    },
    {
      name: "organizations_billing_accounts_list",
      description: "List billing accounts under an organization or parent billing account (GET /v1/{parent}/billingAccounts).",
      method: "GET",
      path: "/v1/{parent}/billingAccounts",
      operationId: "cloudbilling.organizations.billingAccounts.list",
      inputSchema: parentBillingAccountsListSchema,
      handler: (input) =>
        run(parentBillingAccountsListSchema, input, (parsed) =>
          client.organizationsBillingAccountsList({
            parent: parsed.parent,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "organizations_billing_accounts_create",
      description: "Create a billing subaccount under a parent resource (POST /v1/{parent}/billingAccounts).",
      method: "POST",
      path: "/v1/{parent}/billingAccounts",
      operationId: "cloudbilling.organizations.billingAccounts.create",
      inputSchema: parentBillingAccountsCreateSchema,
      handler: (input) =>
        run(parentBillingAccountsCreateSchema, input, (parsed) =>
          client.organizationsBillingAccountsCreate({ parent: parsed.parent, body: parsed.body })
        ),
    },
    {
      name: "services_skus_list",
      description: "List publicly available SKUs for a cloud service (GET /v1/{parent}/skus) with currency and time range filters.",
      method: "GET",
      path: "/v1/{parent}/skus",
      operationId: "cloudbilling.services.skus.list",
      inputSchema: skusListSchema,
      handler: (input) =>
        run(skusListSchema, input, (parsed) =>
          client.servicesSkusList({
            parent: parsed.parent,
            currencyCode: parsed.currencyCode,
            endTime: parsed.endTime,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            startTime: parsed.startTime,
          })
        ),
    },
    {
      name: "billing_accounts_sub_accounts_list",
      description: "List subaccounts of a billing account (GET /v1/{parent}/subAccounts).",
      method: "GET",
      path: "/v1/{parent}/subAccounts",
      operationId: "cloudbilling.billingAccounts.subAccounts.list",
      inputSchema: subAccountsListSchema,
      handler: (input) =>
        run(subAccountsListSchema, input, (parsed) =>
          client.billingAccountsSubAccountsList({
            parent: parsed.parent,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "billing_accounts_sub_accounts_create",
      description: "Create a billing subaccount under a parent billing account (POST /v1/{parent}/subAccounts).",
      method: "POST",
      path: "/v1/{parent}/subAccounts",
      operationId: "cloudbilling.billingAccounts.subAccounts.create",
      inputSchema: subAccountsCreateSchema,
      handler: (input) =>
        run(subAccountsCreateSchema, input, (parsed) => client.billingAccountsSubAccountsCreate({ parent: parsed.parent, body: parsed.body })),
    },
    {
      name: "billing_accounts_get_iam_policy",
      description: "Get the IAM access control policy of a billing account (GET /v1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "cloudbilling.billingAccounts.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, (parsed) =>
          client.billingAccountsGetIamPolicy({
            resource: parsed.resource,
            optionsRequestedPolicyVersion: parsed.optionsRequestedPolicyVersion,
          })
        ),
    },
    {
      name: "billing_accounts_set_iam_policy",
      description: "Replace the IAM access control policy of a billing account (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "cloudbilling.billingAccounts.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, (parsed) => client.billingAccountsSetIamPolicy({ resource: parsed.resource, body: parsed.body })),
    },
    {
      name: "billing_accounts_test_iam_permissions",
      description: "Test a set of IAM permissions against a billing account (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "cloudbilling.billingAccounts.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, (parsed) =>
          client.billingAccountsTestIamPermissions({ resource: parsed.resource, body: parsed.body })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudBillingClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudBillingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudBillingClient());

export type { ClientOptions };
