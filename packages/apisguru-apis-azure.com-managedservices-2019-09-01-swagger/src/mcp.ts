import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MarketplaceRegistrationDefinitionList,
  type OperationList,
  type RegistrationAssignment,
  type RegistrationAssignmentList,
  type RegistrationDefinition,
  type RegistrationDefinitionList,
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

/** Semantic MCP server exposing every operation of the Azure Managed Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-managedservices-2019-09-01-swagger";
const SERVER_VERSION = "2019-09-01";

const scope = z
  .string()
  .min(1)
  .optional()
  .describe("ARM scope, e.g. subscriptions/{subscriptionId} or subscriptions/{id}/resourceGroups/{rg}");
const registrationDefinitionId = z.string().min(1).describe("Guid of the registration definition");
const registrationAssignmentId = z.string().min(1).describe("Guid of the registration assignment");
const marketplaceIdentifier = z
  .string()
  .min(1)
  .describe("Marketplace identifier: {publisher}.{product}.{planName}.{version}");

const authorization = z
  .object({
    principalId: z.string().optional().describe("Principal id of the user, group or service principal"),
    roleDefinitionId: z.string().optional().describe("Built-in role definition id granted to the principal"),
  })
  .strict();

const plan = z
  .object({
    name: z.string().optional(),
    product: z.string().optional(),
    publisher: z.string().optional(),
    version: z.string().optional(),
  })
  .strict();

const registrationDefinitionProperties = z
  .object({
    authorizations: z.array(authorization).optional(),
    description: z.string().optional(),
    managedByTenantId: z.string().optional(),
    managedByTenantName: z.string().optional(),
    provisioningState: z.string().optional(),
    registrationDefinitionName: z.string().optional(),
  })
  .strict();

const registrationDefinitionBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    plan: plan.optional(),
    properties: registrationDefinitionProperties.optional(),
  })
  .strict();

const assignmentDefinitionProperties = z
  .object({
    authorizations: z.array(authorization).optional(),
    description: z.string().optional(),
    managedByTenantId: z.string().optional(),
    managedByTenantName: z.string().optional(),
    manageeTenantId: z.string().optional(),
    manageeTenantName: z.string().optional(),
    provisioningState: z.string().optional(),
    registrationDefinitionName: z.string().optional(),
  })
  .strict();

const registrationAssignmentBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        registrationDefinitionId: z.string().optional(),
        registrationDefinition: z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            type: z.string().optional(),
            plan: plan.optional(),
            properties: assignmentDefinitionProperties.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const operationsListSchema = z.object({}).strict();
const marketplaceListSchema = z
  .object({
    scope,
    filter: z.string().optional().describe("Filter by plan identifier, publisher, version and so on"),
  })
  .strict();
const marketplaceGetSchema = z.object({ scope, marketplaceIdentifier }).strict();
const assignmentsListSchema = z
  .object({
    scope,
    expandRegistrationDefinition: z
      .boolean()
      .optional()
      .describe("Return the registration definition details along with the assignment"),
  })
  .strict();
const assignmentsKeySchema = z.object({ scope, registrationAssignmentId }).strict();
const assignmentsGetSchema = z
  .object({
    scope,
    registrationAssignmentId,
    expandRegistrationDefinition: z.boolean().optional(),
  })
  .strict();
const assignmentsCreateSchema = z
  .object({ scope, registrationAssignmentId, body: registrationAssignmentBody })
  .strict();
const definitionsListSchema = z.object({ scope }).strict();
const definitionsKeySchema = z.object({ scope, registrationDefinitionId }).strict();
const definitionsCreateSchema = z
  .object({ scope, registrationDefinitionId, body: registrationDefinitionBody })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List every operation exposed by the Microsoft.ManagedServices resource provider.",
      method: "GET",
      path: "/providers/Microsoft.ManagedServices/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationList> => client.listOperations()),
    },
    {
      name: "marketplace_registration_definitions_list",
      description:
        "List the marketplace registration definitions available at a scope, optionally filtered by plan identifier.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions",
      operationId: "MarketplaceRegistrationDefinitions_List",
      inputSchema: marketplaceListSchema,
      handler: (input) =>
        run(
          marketplaceListSchema,
          input,
          async (parsed): Promise<MarketplaceRegistrationDefinitionList> =>
            client.listMarketplaceRegistrationDefinitions({ scope: parsed.scope, filter: parsed.filter })
        ),
    },
    {
      name: "marketplace_registration_definitions_get",
      description: "Get one marketplace registration definition identified by its marketplace identifier.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions/{marketplaceIdentifier}",
      operationId: "MarketplaceRegistrationDefinitions_Get",
      inputSchema: marketplaceGetSchema,
      handler: (input) =>
        run(
          marketplaceGetSchema,
          input,
          async (parsed): Promise<RegistrationDefinition> =>
            client.getMarketplaceRegistrationDefinition(parsed.marketplaceIdentifier, parsed.scope)
        ),
    },
    {
      name: "registration_assignments_list",
      description: "List the managed services registration assignments defined at a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments",
      operationId: "RegistrationAssignments_List",
      inputSchema: assignmentsListSchema,
      handler: (input) =>
        run(
          assignmentsListSchema,
          input,
          async (parsed): Promise<RegistrationAssignmentList> =>
            client.listRegistrationAssignments({
              scope: parsed.scope,
              expandRegistrationDefinition: parsed.expandRegistrationDefinition,
            })
        ),
    },
    {
      name: "registration_assignments_get",
      description: "Get the details of one managed services registration assignment.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      operationId: "RegistrationAssignments_Get",
      inputSchema: assignmentsGetSchema,
      handler: (input) =>
        run(
          assignmentsGetSchema,
          input,
          async (parsed): Promise<RegistrationAssignment> =>
            client.getRegistrationAssignment(
              parsed.registrationAssignmentId,
              parsed.scope,
              parsed.expandRegistrationDefinition
            )
        ),
    },
    {
      name: "registration_assignments_create_or_update",
      description: "Create or update a managed services registration assignment (long running operation).",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      operationId: "RegistrationAssignments_CreateOrUpdate",
      inputSchema: assignmentsCreateSchema,
      handler: (input) =>
        run(
          assignmentsCreateSchema,
          input,
          async (parsed): Promise<RegistrationAssignment> =>
            client.createOrUpdateRegistrationAssignment(
              parsed.registrationAssignmentId,
              parsed.body,
              parsed.scope
            )
        ),
    },
    {
      name: "registration_assignments_delete",
      description: "Delete a managed services registration assignment (long running operation).",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      operationId: "RegistrationAssignments_Delete",
      inputSchema: assignmentsKeySchema,
      handler: (input) =>
        run(assignmentsKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteRegistrationAssignment(parsed.registrationAssignmentId, parsed.scope);
        }),
    },
    {
      name: "registration_definitions_list",
      description: "List the managed services registration definitions defined at a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions",
      operationId: "RegistrationDefinitions_List",
      inputSchema: definitionsListSchema,
      handler: (input) =>
        run(
          definitionsListSchema,
          input,
          async (parsed): Promise<RegistrationDefinitionList> =>
            client.listRegistrationDefinitions({ scope: parsed.scope })
        ),
    },
    {
      name: "registration_definitions_get",
      description: "Get the details of one managed services registration definition, including its plan.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
      operationId: "RegistrationDefinitions_Get",
      inputSchema: definitionsKeySchema,
      handler: (input) =>
        run(
          definitionsKeySchema,
          input,
          async (parsed): Promise<RegistrationDefinition> =>
            client.getRegistrationDefinition(parsed.registrationDefinitionId, parsed.scope)
        ),
    },
    {
      name: "registration_definitions_create_or_update",
      description: "Create or update a managed services registration definition (long running operation).",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
      operationId: "RegistrationDefinitions_CreateOrUpdate",
      inputSchema: definitionsCreateSchema,
      handler: (input) =>
        run(
          definitionsCreateSchema,
          input,
          async (parsed): Promise<RegistrationDefinition> =>
            client.createOrUpdateRegistrationDefinition(
              parsed.registrationDefinitionId,
              parsed.body,
              parsed.scope
            )
        ),
    },
    {
      name: "registration_definitions_delete",
      description: "Delete a managed services registration definition.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
      operationId: "RegistrationDefinitions_Delete",
      inputSchema: definitionsKeySchema,
      handler: (input) =>
        run(definitionsKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteRegistrationDefinition(parsed.registrationDefinitionId, parsed.scope);
        }),
    },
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
