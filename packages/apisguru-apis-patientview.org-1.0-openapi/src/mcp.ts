import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Code,
  type Credentials,
  type FhirObservation,
  type FhirObservationPage,
  type LookupType,
  type ObservationHeading,
  type Patient,
  type PatientManagement,
  type User,
  type UserToken,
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

/** Semantic MCP server exposing every operation of the PatientView API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-patientview.org-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const int64 = z.number().int().describe("64-bit integer identifier");
const looseObject = z.record(z.string(), z.unknown());

const credentialsSchema = z
  .object({
    username: z.string().min(1).optional().describe("PatientView username"),
    password: z.string().min(1).optional().describe("PatientView password"),
    apiKey: z.string().min(1).optional().describe("API key alternative to username/password"),
  })
  .strict()
  .describe("Credentials accepted by POST /auth/login");

const tokenPathSchema = z.object({ token: z.string().min(1).describe("Session token") }).strict();

const userIdSchema = z.object({ userId: int64.describe("User identifier") }).strict();

const emptySchema = z.object({}).strict();

const patientManagementKeySchema = z
  .object({
    userId: int64.describe("User identifier"),
    groupId: int64.describe("Group identifier"),
    identifierId: int64.describe("Identifier identifier"),
  })
  .strict();

const patientManagementBodySchema = z
  .object({
    groupCode: z.string().min(1).describe("Group code the record belongs to"),
    identifier: z.string().min(1).describe("Patient identifier within the group"),
    condition: looseObject.optional().describe("FHIR condition"),
    patient: looseObject.optional().describe("FHIR patient"),
    observations: z.array(looseObject).optional().describe("FHIR observations"),
    encounters: z.array(looseObject).optional().describe("FHIR encounters"),
    practitioners: z.array(looseObject).optional().describe("FHIR practitioners"),
  })
  .strict()
  .describe("PatientManagement payload");

const savePatientManagementSchema = patientManagementKeySchema.merge(patientManagementBodySchema).strict();

const observationsByCodesSchema = z
  .object({
    userId: int64.describe("User identifier"),
    code: z.array(z.string().min(1)).min(1).describe("Observation codes to retrieve"),
    limit: int64.describe("Page size"),
    offset: int64.describe("Page offset"),
    orderDirection: z.string().min(1).describe("Sort direction, e.g. ASC or DESC"),
  })
  .strict();

const observationCodeSchema = z
  .object({
    userId: int64.describe("User identifier"),
    code: z.string().min(1).describe("Observation heading code"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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

function splitPatientManagement(input: {
  userId: number;
  groupId: number;
  identifierId: number;
  groupCode?: string;
  identifier?: string;
  condition?: Record<string, unknown>;
  patient?: Record<string, unknown>;
  observations?: Record<string, unknown>[];
  encounters?: Record<string, unknown>[];
  practitioners?: Record<string, unknown>[];
}): { key: { userId: number; groupId: number; identifierId: number }; body: PatientManagement } {
  const key = { userId: input.userId, groupId: input.groupId, identifierId: input.identifierId };
  const body: PatientManagement = {
    groupCode: input.groupCode,
    identifier: input.identifier,
    condition: input.condition,
    patient: input.patient,
    observations: input.observations,
    encounters: input.encounters,
    practitioners: input.practitioners,
  };
  return { key, body };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "log_in",
      description:
        "Authenticate with username/password (or API key) and receive a UserToken usable as X-Auth-Token. POST /auth/login.",
      method: "POST",
      path: "/auth/login",
      operationId: "logIn",
      inputSchema: credentialsSchema,
      handler: (input) =>
        run(credentialsSchema, input, async (parsed): Promise<UserToken> =>
          client.logIn(parsed as Credentials)
        ),
    },
    {
      name: "log_out",
      description: "Invalidate an existing session token. DELETE /auth/logout/{token}.",
      method: "DELETE",
      path: "/auth/logout/{token}",
      operationId: "logOut",
      inputSchema: tokenPathSchema,
      handler: (input) =>
        run(tokenPathSchema, input, async (parsed): Promise<{ loggedOut: boolean }> => {
          await client.logOut(parsed.token);
          return { loggedOut: true };
        }),
    },
    {
      name: "get_basic_user_information",
      description:
        "Fetch basic user information including group role membership for a token. GET /auth/{token}/basicuserinformation.",
      method: "GET",
      path: "/auth/{token}/basicuserinformation",
      operationId: "getBasicUserInformation",
      inputSchema: tokenPathSchema,
      handler: (input) =>
        run(tokenPathSchema, input, async (parsed): Promise<User> =>
          client.getBasicUserInformation(parsed.token)
        ),
    },
    {
      name: "get_basic_patient_details",
      description:
        "Fetch basic patient information for a user from clinical data stored in FHIR. GET /patient/{userId}/basic.",
      method: "GET",
      path: "/patient/{userId}/basic",
      operationId: "getBasicPatientDetails",
      inputSchema: userIdSchema,
      handler: (input) =>
        run(userIdSchema, input, async (parsed): Promise<Patient[]> =>
          client.getBasicPatientDetails(parsed.userId)
        ),
    },
    {
      name: "get_patient_management_diagnoses",
      description:
        "List the diagnosis codes available for patient management entry. GET /patientmanagement/diagnoses.",
      method: "GET",
      path: "/patientmanagement/diagnoses",
      operationId: "getPatientManagementDiagnoses",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<Code[]> => client.getPatientManagementDiagnoses()),
    },
    {
      name: "get_patient_management_lookup_types",
      description: "List every lookup type used by patient management. GET /patientmanagement/lookuptypes.",
      method: "GET",
      path: "/patientmanagement/lookuptypes",
      operationId: "getPatientManagementLookupTypes",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (): Promise<LookupType[]> => client.getPatientManagementLookupTypes()
        ),
    },
    {
      name: "validate_patient_management",
      description: "Validate a PatientManagement payload before saving it. POST /patientmanagement/validate.",
      method: "POST",
      path: "/patientmanagement/validate",
      operationId: "validatePatientManagement",
      inputSchema: patientManagementBodySchema,
      handler: (input) =>
        run(patientManagementBodySchema, input, async (parsed): Promise<{ valid: boolean }> => {
          await client.validatePatientManagement(parsed as PatientManagement);
          return { valid: true };
        }),
    },
    {
      name: "get_patient_management",
      description:
        "Load a patient management record by user, group and identifier. GET /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}.",
      method: "GET",
      path: "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}",
      operationId: "getPatientManagement",
      inputSchema: patientManagementKeySchema,
      handler: (input) =>
        run(patientManagementKeySchema, input, async (parsed): Promise<PatientManagement> =>
          client.getPatientManagement(parsed)
        ),
    },
    {
      name: "save_patient_management",
      description:
        "Persist a patient management record. POST /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}.",
      method: "POST",
      path: "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}",
      operationId: "savePatientManagement",
      inputSchema: savePatientManagementSchema,
      handler: (input) =>
        run(savePatientManagementSchema, input, async (parsed): Promise<{ saved: boolean }> => {
          const { key, body } = splitPatientManagement(parsed);
          await client.savePatientManagement(key, body);
          return { saved: true };
        }),
    },
    {
      name: "save_patient_management_surgeries",
      description:
        "Persist surgery data for a patient management record. POST /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}/surgeries.",
      method: "POST",
      path: "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}/surgeries",
      operationId: "savePatientManagementSurgeries",
      inputSchema: savePatientManagementSchema,
      handler: (input) =>
        run(savePatientManagementSchema, input, async (parsed): Promise<{ saved: boolean }> => {
          const { key, body } = splitPatientManagement(parsed);
          await client.savePatientManagementSurgeries(key, body);
          return { saved: true };
        }),
    },
    {
      name: "get_available_observation_headings",
      description:
        "List observation types for a user where observation data exists. GET /user/{userId}/availableobservationheadings.",
      method: "GET",
      path: "/user/{userId}/availableobservationheadings",
      operationId: "getAvailableObservationHeadings",
      inputSchema: userIdSchema,
      handler: (input) =>
        run(userIdSchema, input, async (parsed): Promise<ObservationHeading[]> =>
          client.getAvailableObservationHeadings(parsed.userId)
        ),
    },
    {
      name: "get_observations_by_codes",
      description:
        "Retrieve a page of observations for a user filtered by observation codes. GET /user/{userId}/observations.",
      method: "GET",
      path: "/user/{userId}/observations",
      operationId: "getObservationsByCodes",
      inputSchema: observationsByCodesSchema,
      handler: (input) =>
        run(observationsByCodesSchema, input, async (parsed): Promise<FhirObservationPage> =>
          client.getObservationsByCodes(parsed)
        ),
    },
    {
      name: "get_observations_by_code",
      description:
        "Retrieve every observation of a single code for a user. GET /user/{userId}/observations/{code}.",
      method: "GET",
      path: "/user/{userId}/observations/{code}",
      operationId: "getObservationsByCode",
      inputSchema: observationCodeSchema,
      handler: (input) =>
        run(observationCodeSchema, input, async (parsed): Promise<FhirObservation[]> =>
          client.getObservationsByCode(parsed)
        ),
    },
    {
      name: "get_patient_entered_observations_by_code",
      description:
        "Retrieve patient entered observations of a single code for a user. GET /user/{userId}/observations/{code}/patiententered.",
      method: "GET",
      path: "/user/{userId}/observations/{code}/patiententered",
      operationId: "getPatientEnteredObservationsByCode",
      inputSchema: observationCodeSchema,
      handler: (input) =>
        run(observationCodeSchema, input, async (parsed): Promise<FhirObservation[]> =>
          client.getPatientEnteredObservationsByCode(parsed)
        ),
    },
    {
      name: "get_patient_entered_observation_headings",
      description:
        "List observation types for a user where patient entered data exists. GET /user/{userId}/patiententeredobservationheadings.",
      method: "GET",
      path: "/user/{userId}/patiententeredobservationheadings",
      operationId: "getPatientEnteredObservationHeadings",
      inputSchema: userIdSchema,
      handler: (input) =>
        run(userIdSchema, input, async (parsed): Promise<ObservationHeading[]> =>
          client.getPatientEnteredObservationHeadings(parsed.userId)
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

export type { ClientOptions };
