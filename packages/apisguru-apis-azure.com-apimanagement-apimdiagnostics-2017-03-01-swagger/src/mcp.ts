import { z } from "zod";
import { ApiManagementDiagnosticsClient, type ClientOptions } from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const diagnosticId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Diagnostic identifier. Must be unique in the current API Management service instance.");
const loggerid = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Logger identifier. Must be unique in the API Management service instance.");
const ifMatch = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version. A value of "*" applies the operation unconditionally.');
const filter = z.string().min(1).optional().describe("OData filter expression.");
const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");

const diagnosticContractPropertiesSchema = z
  .object({
    enabled: z.boolean().describe("Indicates whether a diagnostic should receive data or not."),
  })
  .strict();

const diagnosticContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: diagnosticContractPropertiesSchema
      .optional()
      .describe("Diagnostic Entity Properties."),
  })
  .strict();

const scope = { subscriptionId, resourceGroupName, serviceName };
const diagnosticScope = { ...scope, diagnosticId };
const loggerScope = { ...diagnosticScope, loggerid };

export const DiagnosticListByServiceInput = z
  .object({ ...scope, filter, top, skip })
  .strict();

export const DiagnosticDeleteInput = z.object({ ...diagnosticScope, ifMatch }).strict();

export const DiagnosticGetInput = z.object(diagnosticScope).strict();

export const DiagnosticHeadInput = z.object(diagnosticScope).strict();

export const DiagnosticUpdateInput = z
  .object({ ...diagnosticScope, ifMatch, body: diagnosticContractSchema.describe("Diagnostic Update parameters.") })
  .strict();

export const DiagnosticCreateOrUpdateInput = z
  .object({
    ...diagnosticScope,
    ifMatch: ifMatch.optional(),
    body: diagnosticContractSchema.describe("Create parameters."),
  })
  .strict();

export const DiagnosticLoggerListByServiceInput = z
  .object({ ...diagnosticScope, filter, top, skip })
  .strict();

export const DiagnosticLoggerDeleteInput = z.object(loggerScope).strict();

export const DiagnosticLoggerCheckEntityExistsInput = z.object(loggerScope).strict();

export const DiagnosticLoggerCreateOrUpdateInput = z.object(loggerScope).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const DIAGNOSTICS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_BASE = `${DIAGNOSTICS_BASE}/{diagnosticId}`;
const LOGGERS_BASE = `${DIAGNOSTIC_BASE}/loggers`;
const LOGGER_BASE = `${LOGGERS_BASE}/{loggerid}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApiManagementDiagnosticsClient(options);
  return [
    {
      name: "apim_diagnostics_list_by_service",
      description: "Lists all diagnostics of the API Management service instance.",
      method: "GET",
      path: DIAGNOSTICS_BASE,
      operationId: "Diagnostic_ListByService",
      inputSchema: DiagnosticListByServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticListByServiceInput.parse(input);
        return client.listByService(parsed);
      },
    },
    {
      name: "apim_diagnostics_delete",
      description: "Deletes the specified Diagnostic.",
      method: "DELETE",
      path: DIAGNOSTIC_BASE,
      operationId: "Diagnostic_Delete",
      inputSchema: DiagnosticDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "apim_diagnostics_get",
      description: "Gets the details of the Diagnostic specified by its identifier.",
      method: "GET",
      path: DIAGNOSTIC_BASE,
      operationId: "Diagnostic_Get",
      inputSchema: DiagnosticGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "apim_diagnostics_head",
      description: "Gets the entity state (Etag) version of the Diagnostic specified by its identifier.",
      method: "HEAD",
      path: DIAGNOSTIC_BASE,
      operationId: "Diagnostic_Head",
      inputSchema: DiagnosticHeadInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticHeadInput.parse(input);
        return client.head(parsed);
      },
    },
    {
      name: "apim_diagnostics_update",
      description: "Updates the details of the Diagnostic specified by its identifier.",
      method: "PATCH",
      path: DIAGNOSTIC_BASE,
      operationId: "Diagnostic_Update",
      inputSchema: DiagnosticUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticUpdateInput.parse(input);
        await client.update(parsed);
        return { updated: true };
      },
    },
    {
      name: "apim_diagnostics_create_or_update",
      description: "Creates a new Diagnostic or updates an existing one.",
      method: "PUT",
      path: DIAGNOSTIC_BASE,
      operationId: "Diagnostic_CreateOrUpdate",
      inputSchema: DiagnosticCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "apim_diagnostic_loggers_list_by_service",
      description: "Lists all loggers associated with the specified Diagnostic of the API Management service instance.",
      method: "GET",
      path: LOGGERS_BASE,
      operationId: "DiagnosticLogger_ListByService",
      inputSchema: DiagnosticLoggerListByServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticLoggerListByServiceInput.parse(input);
        return client.listLoggers(parsed);
      },
    },
    {
      name: "apim_diagnostic_loggers_delete",
      description: "Deletes the specified Logger from Diagnostic.",
      method: "DELETE",
      path: LOGGER_BASE,
      operationId: "DiagnosticLogger_Delete",
      inputSchema: DiagnosticLoggerDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticLoggerDeleteInput.parse(input);
        await client.detachLogger(parsed);
        return { deleted: true };
      },
    },
    {
      name: "apim_diagnostic_loggers_check_entity_exists",
      description: "Checks that logger entity specified by identifier is associated with the diagnostics entity.",
      method: "HEAD",
      path: LOGGER_BASE,
      operationId: "DiagnosticLogger_CheckEntityExists",
      inputSchema: DiagnosticLoggerCheckEntityExistsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticLoggerCheckEntityExistsInput.parse(input);
        const exists = await client.checkLoggerEntityExists(parsed);
        return { exists };
      },
    },
    {
      name: "apim_diagnostic_loggers_create_or_update",
      description: "Attaches a logger to a diagnostic.",
      method: "PUT",
      path: LOGGER_BASE,
      operationId: "DiagnosticLogger_CreateOrUpdate",
      inputSchema: DiagnosticLoggerCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DiagnosticLoggerCreateOrUpdateInput.parse(input);
        return client.attachLogger(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
