import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-managedservices-2019-06-01-swagger";
const SERVER_VERSION = "2019-06-01";

const scope = z
  .string()
  .min(1)
  .describe("Resource scope, e.g. /subscriptions/{subscriptionId} or /subscriptions/{id}/resourceGroups/{rg}");
const registrationAssignmentId = z.string().min(1).describe("Guid of the registration assignment");
const registrationDefinitionId = z.string().min(1).describe("Guid of the registration definition");
const expandRegistrationDefinition = z
  .boolean()
  .optional()
  .describe("Whether to return registration definition details together with the assignment details");

const authorization = z
  .object({
    principalId: z.string().optional(),
    roleDefinitionId: z.string().optional(),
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

const registrationAssignmentBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        registrationDefinition: z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            type: z.string().optional(),
            plan: plan.optional(),
            properties: registrationDefinitionProperties.optional(),
          })
          .strict()
          .optional(),
        registrationDefinitionId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();
const listAssignmentsSchema = z
  .object({ scope, expandRegistrationDefinition })
  .strict();
const assignmentKeySchema = z.object({ scope, registrationAssignmentId }).strict();
const getAssignmentSchema = z
  .object({ scope, registrationAssignmentId, expandRegistrationDefinition })
  .strict();
const createAssignmentSchema = z
  .object({ scope, registrationAssignmentId, body: registrationAssignmentBody })
  .strict();
const listDefinitionsSchema = z.object({ scope }).strict();
const definitionKeySchema = z.object({ scope, registrationDefinitionId }).strict();
const createDefinitionSchema = z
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
      description: "List the operations available on the Microsoft.ManagedServices resource provider.",
      method: "GET",
      path: "/providers/Microsoft.ManagedServices/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationList> => client.listOperations()),
    },
    {
      name: "registration_assignments_list",
      description: "List all registration assignments in a scope, optionally expanding registration definitions.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments",
      operationId: "RegistrationAssignments_List",
      inputSchema: listAssignmentsSchema,
      handler: (input) =>
        run(
          listAssignmentsSchema,
          input,
          async (parsed): Promise<RegistrationAssignmentList> =>
            client.listRegistrationAssignments(parsed.scope, {
              expandRegistrationDefinition: parsed.expandRegistrationDefinition,
            })
        ),
    },
    {
      name: "registration_assignments_get",
      description: "Get the details of a single registration assignment.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      operationId: "RegistrationAssignments_Get",
      inputSchema: getAssignmentSchema,
      handler: (input) =>
        run(
          getAssignmentSchema,
          input,
          async (parsed): Promise<RegistrationAssignment> =>
            client.getRegistrationAssignment(
              parsed.scope,
              parsed.registrationAssignmentId,
              parsed.expandRegistrationDefinition
            )
        ),
    },
    {
      name: "registration_assignments_create_or_update",
      description: "Create or update a registration assignment, provisioning the managed services offer.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      operationId: "RegistrationAssignments_CreateOrUpdate",
      inputSchema: createAssignmentSchema,
      handler: (input) =>
        run(
          createAssignmentSchema,
          input,
          async (parsed): Promise<RegistrationAssignment> =>
            client.createOrUpdateRegistrationAssignment(
              parsed.scope,
              parsed.registrationAssignmentId,
              parsed.body as RegistrationAssignment
            )
        ),
    },
    {
      name: "registration_assignments_delete",
      description: "Delete a registration assignment, removing the delegated management access.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      operationId: "RegistrationAssignments_Delete",
      inputSchema: assignmentKeySchema,
      handler: (input) =>
        run(assignmentKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteRegistrationAssignment(parsed.scope, parsed.registrationAssignmentId);
        }),
    },
    {
      name: "registration_definitions_list",
      description: "List all registration definitions in a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions",
      operationId: "RegistrationDefinitions_List",
      inputSchema: listDefinitionsSchema,
      handler: (input) =>
        run(
          listDefinitionsSchema,
          input,
          async (parsed): Promise<RegistrationDefinitionList> =>
            client.listRegistrationDefinitions(parsed.scope)
        ),
    },
    {
      name: "registration_definitions_get",
      description: "Get the details of a single registration definition.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
      operationId: "RegistrationDefinitions_Get",
      inputSchema: definitionKeySchema,
      handler: (input) =>
        run(
          definitionKeySchema,
          input,
          async (parsed): Promise<RegistrationDefinition> =>
            client.getRegistrationDefinition(parsed.scope, parsed.registrationDefinitionId)
        ),
    },
    {
      name: "registration_definitions_create_or_update",
      description: "Create or update a registration definition describing the managed services offer.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
      operationId: "RegistrationDefinitions_CreateOrUpdate",
      inputSchema: createDefinitionSchema,
      handler: (input) =>
        run(
          createDefinitionSchema,
          input,
          async (parsed): Promise<RegistrationDefinition> =>
            client.createOrUpdateRegistrationDefinition(
              parsed.scope,
              parsed.registrationDefinitionId,
              parsed.body as RegistrationDefinition
            )
        ),
    },
    {
      name: "registration_definitions_delete",
      description: "Delete a registration definition.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
      operationId: "RegistrationDefinitions_Delete",
      inputSchema: definitionKeySchema,
      handler: (input) =>
        run(definitionKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteRegistrationDefinition(parsed.scope, parsed.registrationDefinitionId);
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
