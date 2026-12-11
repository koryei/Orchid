import { z } from "zod";
import { ApiError, OrchidClient, type HttpMethod, type JsonObject, type JsonValue } from "./client";
import { MAX_PARAM_LENGTH, MAX_STRING_LENGTH, jsonValueError, redactSecrets } from "./guard";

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
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Data Lake Store API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-store-account-2016-11-01-swagger";
const SERVER_VERSION = "2016-11-01";
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const BEARER = /(Bearer\s+)[^\s"',;)]+/gi;
const JWT_LIKE = /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*/g;

function scrub(text: string): string {
  return redactSecrets(text.replace(BEARER, "$1[REDACTED]").replace(JWT_LIKE, "[REDACTED]"), []);
}

const boundedString = z.string().max(MAX_STRING_LENGTH);

const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    boundedString,
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(z.string(), jsonValue),
  ])
);

const jsonBody = z
  .unknown()
  .superRefine((value, ctx) => {
    const reason = jsonValueError(value, true);
    if (reason !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Request body ${reason}` });
    }
  })
  .pipe(z.record(z.string().max(MAX_PARAM_LENGTH), jsonValue))
  .describe("Request body as a JSON object, as described by the OpenAPI requestBody schema");

const subscriptionField = z
  .string()
  .min(1)
  .max(MAX_PARAM_LENGTH)
  .optional()
  .describe("Azure subscription id; falls back to the client default subscription id");

const nameField = (description: string): z.ZodString => z.string().min(1).max(MAX_PARAM_LENGTH).describe(description);

const accountFields = {
  subscriptionId: subscriptionField,
  resourceGroupName: nameField("The name of the Azure resource group"),
  accountName: nameField("The name of the Data Lake Store account"),
};

const listFields = {
  filter: boundedString.optional().describe("OData filter"),
  top: z.number().int().min(1).optional().describe("The number of items to return"),
  skip: z.number().int().min(1).optional().describe("The number of items to skip over"),
  select: boundedString.optional().describe("OData select statement"),
  orderby: boundedString.optional().describe("OData orderby clause"),
  count: z.boolean().optional().describe("Request a count of the matching resources"),
};

const operationsListSchema = z.object({}).strict();
const accountsListSchema = z.object({ subscriptionId: subscriptionField, ...listFields }).strict();

const locationSchema = z
  .object({ subscriptionId: subscriptionField, location: nameField("The resource location, e.g. EastUS2") })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionField,
    location: nameField("The resource location, e.g. EastUS2"),
    body: jsonBody,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionField,
    resourceGroupName: nameField("The name of the Azure resource group"),
    ...listFields,
  })
  .strict();

const accountSchema = z.object(accountFields).strict();
const accountBodySchema = z.object({ ...accountFields, body: jsonBody }).strict();
const firewallRuleSchema = z
  .object({ ...accountFields, firewallRuleName: nameField("The name of the firewall rule") })
  .strict();
const firewallRuleBodySchema = z
  .object({ ...accountFields, firewallRuleName: nameField("The name of the firewall rule"), body: jsonBody })
  .strict();
const trustedIdProviderSchema = z
  .object({ ...accountFields, trustedIdProviderName: nameField("The name of the trusted identity provider") })
  .strict();
const trustedIdProviderBodySchema = z
  .object({
    ...accountFields,
    trustedIdProviderName: nameField("The name of the trusted identity provider"),
    body: jsonBody,
  })
  .strict();
const virtualNetworkRuleSchema = z
  .object({ ...accountFields, virtualNetworkRuleName: nameField("The name of the virtual network rule") })
  .strict();
const virtualNetworkRuleBodySchema = z
  .object({
    ...accountFields,
    virtualNetworkRuleName: nameField("The name of the virtual network rule"),
    body: jsonBody,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: scrub(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = scrub(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Validate the raw tool input before Zod touches it: Zod's record parsing can
 * turn a `__proto__` key into the parsed object's prototype, so a hostile key
 * must be rejected on the wire shape first.
 */
function rawInputError(input: unknown): string | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return "must be a JSON object";
  }
  for (const key of Object.keys(input)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return "contains a forbidden key";
    }
    const value = (input as Record<string, unknown>)[key];
    if (key === "body") {
      const reason = jsonValueError(value, true);
      if (reason !== null) {
        return `body ${reason}`;
      }
      continue;
    }
    if (typeof value === "string" && value.length > MAX_PARAM_LENGTH) {
      return `parameter "${key}" is too long`;
    }
  }
  return null;
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const rawReason = rawInputError(input);
  if (rawReason !== null) {
    return errorResult(new Error(`Invalid input (${rawReason})`));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const where = first && first.path.length > 0 ? `${first.path.join(".")}: ` : "";
    const detail = first ? first.message : "schema mismatch";
    return errorResult(new Error(`Invalid input (${where}${detail})`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly call: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(client: OrchidClient, spec: ToolSpec<Schema>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, (parsed) => spec.call(client, parsed)),
  };
}

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}";
const FIREWALL_PATH = `${ACCOUNT_PATH}/firewallRules/{firewallRuleName}`;
const TRUSTED_PATH = `${ACCOUNT_PATH}/trustedIdProviders/{trustedIdProviderName}`;
const NETWORK_PATH = `${ACCOUNT_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(client, {
      name: "operations_list",
      description: "Lists all of the available Data Lake Store REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.DataLakeStore/operations",
      operationId: "Operations_List",
      schema: operationsListSchema,
      call: (c) => c.operationsList(),
    }),
    makeTool(client, {
      name: "accounts_list",
      description: "Lists the Data Lake Store accounts within the subscription, paged via nextLink.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts",
      operationId: "Accounts_List",
      schema: accountsListSchema,
      call: (c, p) => c.accountsList(p),
    }),
    makeTool(client, {
      name: "locations_get_capability",
      description: "Gets subscription-level properties and limits for Data Lake Store by location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/capability",
      operationId: "Locations_GetCapability",
      schema: locationSchema,
      call: (c, p) => c.locationsGetCapability(p),
    }),
    makeTool(client, {
      name: "accounts_check_name_availability",
      description: "Checks whether the specified Data Lake Store account name is available or taken.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/checkNameAvailability",
      operationId: "Accounts_CheckNameAvailability",
      schema: checkNameSchema,
      call: (c, p) => c.accountsCheckNameAvailability(p),
    }),
    makeTool(client, {
      name: "locations_get_usage",
      description: "Gets the current usage count and the limit for the resources of the location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/usages",
      operationId: "Locations_GetUsage",
      schema: locationSchema,
      call: (c, p) => c.locationsGetUsage(p),
    }),
    makeTool(client, {
      name: "accounts_list_by_resource_group",
      description: "Lists the Data Lake Store accounts within a specific resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts",
      operationId: "Accounts_ListByResourceGroup",
      schema: resourceGroupSchema,
      call: (c, p) => c.accountsListByResourceGroup(p),
    }),
    makeTool(client, {
      name: "accounts_delete",
      description: "Deletes the specified Data Lake Store account.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Delete",
      schema: accountSchema,
      call: (c, p) => c.accountsDelete(p),
    }),
    makeTool(client, {
      name: "accounts_get",
      description: "Gets the specified Data Lake Store account.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Get",
      schema: accountSchema,
      call: (c, p) => c.accountsGet(p),
    }),
    makeTool(client, {
      name: "accounts_update",
      description: "Updates the specified Data Lake Store account information.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Update",
      schema: accountBodySchema,
      call: (c, p) => c.accountsUpdate(p),
    }),
    makeTool(client, {
      name: "accounts_create",
      description: "Creates the specified Data Lake Store account.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Create",
      schema: accountBodySchema,
      call: (c, p) => c.accountsCreate(p),
    }),
    makeTool(client, {
      name: "accounts_enable_key_vault",
      description: "Enables a user managed Key Vault for encryption of the specified account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/enableKeyVault`,
      operationId: "Accounts_EnableKeyVault",
      schema: accountSchema,
      call: (c, p) => c.accountsEnableKeyVault(p),
    }),
    makeTool(client, {
      name: "firewall_rules_list_by_account",
      description: "Lists the firewall rules within the specified Data Lake Store account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/firewallRules`,
      operationId: "FirewallRules_ListByAccount",
      schema: accountSchema,
      call: (c, p) => c.firewallRulesListByAccount(p),
    }),
    makeTool(client, {
      name: "firewall_rules_delete",
      description: "Deletes the specified firewall rule from the account.",
      method: "DELETE",
      path: FIREWALL_PATH,
      operationId: "FirewallRules_Delete",
      schema: firewallRuleSchema,
      call: (c, p) => c.firewallRulesDelete(p),
    }),
    makeTool(client, {
      name: "firewall_rules_get",
      description: "Gets the specified Data Lake Store firewall rule.",
      method: "GET",
      path: FIREWALL_PATH,
      operationId: "FirewallRules_Get",
      schema: firewallRuleSchema,
      call: (c, p) => c.firewallRulesGet(p),
    }),
    makeTool(client, {
      name: "firewall_rules_update",
      description: "Updates the specified firewall rule.",
      method: "PATCH",
      path: FIREWALL_PATH,
      operationId: "FirewallRules_Update",
      schema: firewallRuleBodySchema,
      call: (c, p) => c.firewallRulesUpdate(p),
    }),
    makeTool(client, {
      name: "firewall_rules_create_or_update",
      description: "Creates or replaces the specified firewall rule.",
      method: "PUT",
      path: FIREWALL_PATH,
      operationId: "FirewallRules_CreateOrUpdate",
      schema: firewallRuleBodySchema,
      call: (c, p) => c.firewallRulesCreateOrUpdate(p),
    }),
    makeTool(client, {
      name: "trusted_id_providers_list_by_account",
      description: "Lists the trusted identity providers within the account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/trustedIdProviders`,
      operationId: "TrustedIdProviders_ListByAccount",
      schema: accountSchema,
      call: (c, p) => c.trustedIdProvidersListByAccount(p),
    }),
    makeTool(client, {
      name: "trusted_id_providers_delete",
      description: "Deletes the specified trusted identity provider from the account.",
      method: "DELETE",
      path: TRUSTED_PATH,
      operationId: "TrustedIdProviders_Delete",
      schema: trustedIdProviderSchema,
      call: (c, p) => c.trustedIdProvidersDelete(p),
    }),
    makeTool(client, {
      name: "trusted_id_providers_get",
      description: "Gets the specified trusted identity provider.",
      method: "GET",
      path: TRUSTED_PATH,
      operationId: "TrustedIdProviders_Get",
      schema: trustedIdProviderSchema,
      call: (c, p) => c.trustedIdProvidersGet(p),
    }),
    makeTool(client, {
      name: "trusted_id_providers_update",
      description: "Updates the specified trusted identity provider.",
      method: "PATCH",
      path: TRUSTED_PATH,
      operationId: "TrustedIdProviders_Update",
      schema: trustedIdProviderBodySchema,
      call: (c, p) => c.trustedIdProvidersUpdate(p),
    }),
    makeTool(client, {
      name: "trusted_id_providers_create_or_update",
      description: "Creates or replaces the specified trusted identity provider.",
      method: "PUT",
      path: TRUSTED_PATH,
      operationId: "TrustedIdProviders_CreateOrUpdate",
      schema: trustedIdProviderBodySchema,
      call: (c, p) => c.trustedIdProvidersCreateOrUpdate(p),
    }),
    makeTool(client, {
      name: "virtual_network_rules_list_by_account",
      description: "Lists the virtual network rules within the specified account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/virtualNetworkRules`,
      operationId: "VirtualNetworkRules_ListByAccount",
      schema: accountSchema,
      call: (c, p) => c.virtualNetworkRulesListByAccount(p),
    }),
    makeTool(client, {
      name: "virtual_network_rules_delete",
      description: "Deletes the specified virtual network rule from the account.",
      method: "DELETE",
      path: NETWORK_PATH,
      operationId: "VirtualNetworkRules_Delete",
      schema: virtualNetworkRuleSchema,
      call: (c, p) => c.virtualNetworkRulesDelete(p),
    }),
    makeTool(client, {
      name: "virtual_network_rules_get",
      description: "Gets the specified virtual network rule.",
      method: "GET",
      path: NETWORK_PATH,
      operationId: "VirtualNetworkRules_Get",
      schema: virtualNetworkRuleSchema,
      call: (c, p) => c.virtualNetworkRulesGet(p),
    }),
    makeTool(client, {
      name: "virtual_network_rules_update",
      description: "Updates the specified virtual network rule.",
      method: "PATCH",
      path: NETWORK_PATH,
      operationId: "VirtualNetworkRules_Update",
      schema: virtualNetworkRuleBodySchema,
      call: (c, p) => c.virtualNetworkRulesUpdate(p),
    }),
    makeTool(client, {
      name: "virtual_network_rules_create_or_update",
      description: "Creates or replaces the specified virtual network rule.",
      method: "PUT",
      path: NETWORK_PATH,
      operationId: "VirtualNetworkRules_CreateOrUpdate",
      schema: virtualNetworkRuleBodySchema,
      call: (c, p) => c.virtualNetworkRulesCreateOrUpdate(p),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${scrub(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions } from "./client";
export type { JsonObject };
