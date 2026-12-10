import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationList,
  type ProvisioningState,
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

/** Semantic MCP server exposing every operation of the Managed Services RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-managedservices-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ManagedServices/operations";
const ASSIGNMENTS_PATH = "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments";
const ASSIGNMENT_PATH = `${ASSIGNMENTS_PATH}/{registrationAssignmentId}`;
const DEFINITIONS_PATH = "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions";
const DEFINITION_PATH = `${DEFINITIONS_PATH}/{registrationDefinitionId}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01-preview");

const scopeSchema = z
  .string()
  .min(1)
  .describe("Scope of the resource, e.g. subscriptions/{subscriptionId}");

const assignmentIdSchema = z
  .string()
  .min(1)
  .describe("Guid of the registration assignment");

const definitionIdSchema = z
  .string()
  .min(1)
  .describe("Guid of the registration definition");

const expandSchema = z
  .boolean()
  .optional()
  .describe("Return registration definition details along with registration assignment details");

const provisioningStateSchema = z
  .enum([
    "NotSpecified",
    "Accepted",
    "Running",
    "Ready",
    "Creating",
    "Created",
    "Deleting",
    "Deleted",
    "Canceled",
    "Failed",
    "Succeeded",
    "Updating",
  ])
  .optional()
  .describe("Current provisioning state of the resource");

const authorizationSchema = z
  .object({
    principalId: z.string().min(1),
    roleDefinitionId: z.string().min(1),
  })
  .strict();

const planSchema = z
  .object({
    name: z.string().min(1),
    product: z.string().min(1),
    publisher: z.string().min(1),
    version: z.string().min(1),
  })
  .strict();

const definitionPropertiesSchema = z
  .object({
    authorizations: z.array(authorizationSchema).min(1),
    description: z.string().optional(),
    managedByTenantId: z.string().min(1),
    managedByTenantName: z.string().optional(),
    provisioningState: provisioningStateSchema,
    registrationDefinitionName: z.string().optional(),
  })
  .strict();

const registrationDefinitionBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    plan: planSchema.optional(),
    properties: definitionPropertiesSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

const assignmentPropertiesSchema = z
  .object({
    provisioningState: provisioningStateSchema,
    registrationDefinitionId: z.string().min(1),
  })
  .strict();

const registrationAssignmentBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: assignmentPropertiesSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentsListSchema = z
  .object({
    scope: scopeSchema,
    expandRegistrationDefinition: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentGetSchema = z
  .object({
    scope: scopeSchema,
    registrationAssignmentId: assignmentIdSchema,
    expandRegistrationDefinition: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentWriteSchema = z
  .object({
    scope: scopeSchema,
    registrationAssignmentId: assignmentIdSchema,
    body: registrationAssignmentBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentDeleteSchema = z
  .object({
    scope: scopeSchema,
    registrationAssignmentId: assignmentIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionsListSchema = z
  .object({
    scope: scopeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionGetSchema = z
  .object({
    scope: scopeSchema,
    registrationDefinitionId: definitionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionWriteSchema = z
  .object({
    scope: scopeSchema,
    registrationDefinitionId: definitionIdSchema,
    body: registrationDefinitionBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description: `Lists the Managed Services operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registration_assignments_list",
      description: `Gets a list of the registration assignments from GET ${ASSIGNMENTS_PATH}.`,
      method: "GET",
      path: ASSIGNMENTS_PATH,
      operationId: "RegistrationAssignments_List",
      inputSchema: assignmentsListSchema,
      handler: (input) =>
        run(
          assignmentsListSchema,
          input,
          async (parsed): Promise<RegistrationAssignmentList> =>
            client.registrationAssignmentsList({
              scope: parsed.scope,
              expandRegistrationDefinition: parsed.expandRegistrationDefinition,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registration_assignments_get",
      description: `Gets the details of a registration assignment from GET ${ASSIGNMENT_PATH}.`,
      method: "GET",
      path: ASSIGNMENT_PATH,
      operationId: "RegistrationAssignments_Get",
      inputSchema: assignmentGetSchema,
      handler: (input) =>
        run(
          assignmentGetSchema,
          input,
          async (parsed): Promise<RegistrationAssignment> =>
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
      description: `Creates or updates a registration assignment with PUT ${ASSIGNMENT_PATH}.`,
      method: "PUT",
      path: ASSIGNMENT_PATH,
      operationId: "RegistrationAssignments_CreateOrUpdate",
      inputSchema: assignmentWriteSchema,
      handler: (input) =>
        run(
          assignmentWriteSchema,
          input,
          async (parsed): Promise<RegistrationAssignment> =>
            client.registrationAssignmentsCreateOrUpdate(
              {
                scope: parsed.scope,
                registrationAssignmentId: parsed.registrationAssignmentId,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "registration_assignments_delete",
      description: `Deletes a registration assignment with DELETE ${ASSIGNMENT_PATH}.`,
      method: "DELETE",
      path: ASSIGNMENT_PATH,
      operationId: "RegistrationAssignments_Delete",
      inputSchema: assignmentDeleteSchema,
      handler: (input) =>
        run(
          assignmentDeleteSchema,
          input,
          async (parsed): Promise<RegistrationAssignment | undefined> =>
            client.registrationAssignmentsDelete({
              scope: parsed.scope,
              registrationAssignmentId: parsed.registrationAssignmentId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registration_definitions_list",
      description: `Gets a list of the registration definitions from GET ${DEFINITIONS_PATH}.`,
      method: "GET",
      path: DEFINITIONS_PATH,
      operationId: "RegistrationDefinitions_List",
      inputSchema: definitionsListSchema,
      handler: (input) =>
        run(
          definitionsListSchema,
          input,
          async (parsed): Promise<RegistrationDefinitionList> =>
            client.registrationDefinitionsList({ scope: parsed.scope, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registration_definitions_get",
      description: `Gets the registration definition details from GET ${DEFINITION_PATH}.`,
      method: "GET",
      path: DEFINITION_PATH,
      operationId: "RegistrationDefinitions_Get",
      inputSchema: definitionGetSchema,
      handler: (input) =>
        run(
          definitionGetSchema,
          input,
          async (parsed): Promise<RegistrationDefinition> =>
            client.registrationDefinitionsGet({
              scope: parsed.scope,
              registrationDefinitionId: parsed.registrationDefinitionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registration_definitions_create_or_update",
      description: `Creates or updates a registration definition with PUT ${DEFINITION_PATH}.`,
      method: "PUT",
      path: DEFINITION_PATH,
      operationId: "RegistrationDefinitions_CreateOrUpdate",
      inputSchema: definitionWriteSchema,
      handler: (input) =>
        run(
          definitionWriteSchema,
          input,
          async (parsed): Promise<RegistrationDefinition> =>
            client.registrationDefinitionsCreateOrUpdate(
              {
                scope: parsed.scope,
                registrationDefinitionId: parsed.registrationDefinitionId,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "registration_definitions_delete",
      description: `Deletes a registration definition with DELETE ${DEFINITION_PATH}.`,
      method: "DELETE",
      path: DEFINITION_PATH,
      operationId: "RegistrationDefinitions_Delete",
      inputSchema: definitionGetSchema,
      handler: (input) =>
        run(
          definitionGetSchema,
          input,
          async (parsed): Promise<RegistrationDefinition | undefined> =>
            client.registrationDefinitionsDelete({
              scope: parsed.scope,
              registrationDefinitionId: parsed.registrationDefinitionId,
              apiVersion: parsed.apiVersion,
            })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions, ProvisioningState };
