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
import {
  registrationAssignmentBodySchema,
  registrationDefinitionBodySchema,
} from "./schemas";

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

const SERVER_NAME = "apisguru-apis-azure.com-managedservices-2019-04-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const PROVIDER = "/providers/Microsoft.ManagedServices";

const scopeSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Scope of the resource, e.g. subscriptions/<subscription-id> or a resource group path");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-04-01-preview)");

const guidSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/)
  .describe("Guid identifier");

const expandSchema = z
  .boolean()
  .optional()
  .describe("Return registration definition details along with registration assignment details");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const scopeSchemaObject = z.object({ scope: scopeSchema, apiVersion: apiVersionSchema }).strict();

const assignmentsListSchema = z
  .object({
    scope: scopeSchema,
    expandRegistrationDefinition: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentBodySchema = z
  .object({
    scope: scopeSchema,
    registrationAssignmentId: guidSchema,
    registrationAssignment: registrationAssignmentBodySchema.describe(
      "The parameters required to create new registration assignment"
    ),
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentIdSchema = z
  .object({
    scope: scopeSchema,
    registrationAssignmentId: guidSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentGetSchema = z
  .object({
    scope: scopeSchema,
    registrationAssignmentId: guidSchema,
    expandRegistrationDefinition: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionIdSchema = z
  .object({
    scope: scopeSchema,
    registrationDefinitionId: guidSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionBodySchema = z
  .object({
    scope: scopeSchema,
    registrationDefinitionId: guidSchema,
    registrationDefinition: registrationDefinitionBodySchema.describe(
      "The parameters required to create new registration definition"
    ),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      description: `Gets a list of the Microsoft.ManagedServices operations from GET ${PROVIDER}/operations.`,
      method: "GET",
      path: `${PROVIDER}/operations`,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registration_assignments_list",
      description: `Gets a list of the registration assignments from GET /{scope}${PROVIDER}/registrationAssignments.`,
      method: "GET",
      path: `/{scope}${PROVIDER}/registrationAssignments`,
      operationId: "RegistrationAssignments_List",
      inputSchema: assignmentsListSchema,
      handler: (input) =>
        run(assignmentsListSchema, input, async (parsed): Promise<RegistrationAssignmentList> =>
          client.registrationAssignmentsList({
            scope: parsed.scope,
            expandRegistrationDefinition: parsed.expandRegistrationDefinition,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "registration_assignments_delete",
      description: `Deletes the specified registration assignment via DELETE /{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}.`,
      method: "DELETE",
      path: `/{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}`,
      operationId: "RegistrationAssignments_Delete",
      inputSchema: assignmentIdSchema,
      handler: (input) =>
        run(assignmentIdSchema, input, async (parsed): Promise<string> => {
          await client.registrationAssignmentsDelete({
            scope: parsed.scope,
            registrationAssignmentId: parsed.registrationAssignmentId,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
        }),
    },
    {
      name: "registration_assignments_get",
      description: `Gets the details of a registration assignment via GET /{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}.`,
      method: "GET",
      path: `/{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}`,
      operationId: "RegistrationAssignments_Get",
      inputSchema: assignmentGetSchema,
      handler: (input) =>
        run(assignmentGetSchema, input, async (parsed): Promise<RegistrationAssignment> =>
          client.registrationAssignmentsGet({
            scope: parsed.scope,
            registrationAssignmentId: parsed.registrationAssignmentId,
            expandRegistrationDefinition: parsed.expandRegistrationDefinition,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "registration_assignments_create_or_update",
      description: `Creates or updates a registration assignment via PUT /{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}.`,
      method: "PUT",
      path: `/{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}`,
      operationId: "RegistrationAssignments_CreateOrUpdate",
      inputSchema: assignmentBodySchema,
      handler: (input) =>
        run(assignmentBodySchema, input, async (parsed): Promise<RegistrationAssignment> =>
          client.registrationAssignmentsCreateOrUpdate(
            {
              scope: parsed.scope,
              registrationAssignmentId: parsed.registrationAssignmentId,
              apiVersion: parsed.apiVersion,
            },
            parsed.registrationAssignment
          )
        ),
    },
    {
      name: "registration_definitions_list",
      description: `Gets a list of the registration definitions from GET /{scope}${PROVIDER}/registrationDefinitions.`,
      method: "GET",
      path: `/{scope}${PROVIDER}/registrationDefinitions`,
      operationId: "RegistrationDefinitions_List",
      inputSchema: scopeSchemaObject,
      handler: (input) =>
        run(scopeSchemaObject, input, async (parsed): Promise<RegistrationDefinitionList> =>
          client.registrationDefinitionsList({ scope: parsed.scope, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registration_definitions_delete",
      description: `Deletes a registration definition via DELETE /{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}.`,
      method: "DELETE",
      path: `/{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}`,
      operationId: "RegistrationDefinitions_Delete",
      inputSchema: definitionIdSchema,
      handler: (input) =>
        run(definitionIdSchema, input, async (parsed): Promise<string> => {
          await client.registrationDefinitionsDelete({
            scope: parsed.scope,
            registrationDefinitionId: parsed.registrationDefinitionId,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
        }),
    },
    {
      name: "registration_definitions_get",
      description: `Gets the registration definition details via GET /{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}.`,
      method: "GET",
      path: `/{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}`,
      operationId: "RegistrationDefinitions_Get",
      inputSchema: definitionIdSchema,
      handler: (input) =>
        run(definitionIdSchema, input, async (parsed): Promise<RegistrationDefinition> =>
          client.registrationDefinitionsGet({
            scope: parsed.scope,
            registrationDefinitionId: parsed.registrationDefinitionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "registration_definitions_create_or_update",
      description: `Creates or updates a registration definition via PUT /{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}.`,
      method: "PUT",
      path: `/{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}`,
      operationId: "RegistrationDefinitions_CreateOrUpdate",
      inputSchema: definitionBodySchema,
      handler: (input) =>
        run(definitionBodySchema, input, async (parsed): Promise<RegistrationDefinition> =>
          client.registrationDefinitionsCreateOrUpdate(
            {
              scope: parsed.scope,
              registrationDefinitionId: parsed.registrationDefinitionId,
              apiVersion: parsed.apiVersion,
            },
            parsed.registrationDefinition
          )
        ),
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
