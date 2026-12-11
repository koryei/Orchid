/**
 * Semantic MCP server for the Fitbit Plus (Twine Health) public API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link TwineHealthClient}.
 * All tool inputs are bounded before schema parsing, so deeply nested or
 * oversized hostile payloads are refused instead of exhausting the stack.
 */
import { z } from "zod";
import { TwineHealthClient, type ClientConfig, type Json, type ListQuery } from "./client.js";
import { UnsafeInputError, assertBoundedInput, assertSafePathParam, redactSecrets } from "./security.js";

const json: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(json), z.record(json)])
);

const safeKey = z
  .string()
  .min(1)
  .max(200)
  .refine((key) => !["__proto__", "constructor", "prototype"].includes(key), {
    message: "Unsafe key",
  });

const jsonObject = z.record(safeKey, json);
const jsonApiBody = z
  .object({ data: z.union([jsonObject, z.array(jsonObject)]), meta: jsonObject.optional() })
  .strict()
  .describe("JSON:API request document ({ data, meta? }).");

const idSchema = z
  .string()
  .min(1)
  .max(256)
  .refine(
    (value) => {
      try {
        assertSafePathParam(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Unsafe resource identifier" }
  )
  .describe("Resource identifier.");

const listShape = {
  "page[number]": z.number().int().min(0).optional().describe("Page number (skip-based paging)."),
  "page[size]": z.number().int().min(0).max(100).optional().describe("Page size (skip-based paging)."),
  "page[limit]": z.number().int().min(0).optional().describe("Page limit (cursor-based paging)."),
  "page[cursor]": z.string().max(2_000).optional().describe("Page cursor (cursor-based paging)."),
  "page[after]": z.string().max(2_000).optional().describe("Page cursor for results (cursor-based paging)."),
  include: z.string().max(2_000).optional().describe("Comma-separated related resources to include."),
  sort: z.string().max(200).optional().describe("Sort expression, e.g. 'start_at' or '-send_time'."),
  filters: z
    .record(safeKey, z.union([z.string().max(2_000), z.number(), z.boolean()]))
    .optional()
    .describe("Each entry becomes a filter[<key>] query parameter."),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TwineHealthClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<Shape extends z.ZodRawShape> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly shape: Shape;
  readonly run: (client: TwineHealthClient, input: z.infer<z.ZodObject<Shape>>) => Promise<unknown>;
}

function defineTool<Shape extends z.ZodRawShape>(definition: ToolDefinition<Shape>): McpTool {
  const inputSchema = z.object(definition.shape).strict();
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema,
    handler: async (input, context) => {
      assertBoundedInput(input);
      try {
        return await definition.run(context.client, inputSchema.parse(input) as z.infer<z.ZodObject<Shape>>);
      } catch (error) {
        if (error instanceof UnsafeInputError) throw error;
        if (error instanceof Error && error.name === "ZodError") throw new Error("Invalid MCP tool input");
        throw new Error(redactSecrets(error instanceof Error ? error.message : "MCP tool call failed"));
      }
    },
  };
}

const idShape = { id: idSchema };
const bodyShape = { body: jsonApiBody };
const listOnly = listShape;

function asQuery(input: z.infer<z.ZodObject<typeof listShape>>): ListQuery {
  return input;
}

function enumInclude<Values extends readonly [string, ...string[]]>(values: Values, description: string) {
  return z.enum(values).optional().describe(description);
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "twine_createAction",
    description: "Create a plan action to a patient's plan.",
    method: "POST",
    path: "/action",
    operationId: "createAction",
    shape: bodyShape,
    run: (client, input) => client.createAction(input.body),
  }),
  defineTool({
    name: "twine_fetchAction",
    description: "Get a health action from a patient's plan.",
    method: "GET",
    path: "/action/{id}",
    operationId: "fetchAction",
    shape: idShape,
    run: (client, input) => client.fetchAction(input.id),
  }),
  defineTool({
    name: "twine_updateAction",
    description: "Update a health action from a patient's plan.",
    method: "PATCH",
    path: "/action/{id}",
    operationId: "updateAction",
    shape: { ...idShape, ...bodyShape },
    run: (client, input) => client.updateAction(input.id, input.body),
  }),
  defineTool({
    name: "twine_createBundle",
    description: "Create a bundle in a patient's plan.",
    method: "POST",
    path: "/bundle",
    operationId: "createBundle",
    shape: bodyShape,
    run: (client, input) => client.createBundle(input.body),
  }),
  defineTool({
    name: "twine_fetchBundle",
    description: "Get a bundle from a patient's plan.",
    method: "GET",
    path: "/bundle/{id}",
    operationId: "fetchBundle",
    shape: idShape,
    run: (client, input) => client.fetchBundle(input.id),
  }),
  defineTool({
    name: "twine_updateBundle",
    description: "Update a bundle from a patient's plan.",
    method: "PATCH",
    path: "/bundle/{id}",
    operationId: "updateBundle",
    shape: { ...idShape, ...bodyShape },
    run: (client, input) => client.updateBundle(input.id, input.body),
  }),
  defineTool({
    name: "twine_fetchCalendarEvents",
    description: "Get a list of calendar events. One of filter[patient], filter[group], filter[organization] or filter[attendees] is required.",
    method: "GET",
    path: "/calendar_event",
    operationId: "fetchCalendarEvents",
    shape: {
      ...listOnly,
      include: enumInclude(["owner"], "Related resources to include."),
    },
    run: (client, input) => client.fetchCalendarEvents(asQuery(input)),
  }),
  defineTool({
    name: "twine_createCalendarEvent",
    description: "Create a calendar event for a patient.",
    method: "POST",
    path: "/calendar_event",
    operationId: "createCalendarEvent",
    shape: bodyShape,
    run: (client, input) => client.createCalendarEvent(input.body),
  }),
  defineTool({
    name: "twine_deleteCalendarEvent",
    description: "Delete a calendar event by id.",
    method: "DELETE",
    path: "/calendar_event/{id}",
    operationId: "deleteCalendarEvent",
    shape: idShape,
    run: (client, input) => client.deleteCalendarEvent(input.id),
  }),
  defineTool({
    name: "twine_fetchCalendarEvent",
    description: "Get a calendar event by id.",
    method: "GET",
    path: "/calendar_event/{id}",
    operationId: "fetchCalendarEvent",
    shape: idShape,
    run: (client, input) => client.fetchCalendarEvent(input.id),
  }),
  defineTool({
    name: "twine_updateCalendarEvent",
    description: "Update a calendar event for a patient.",
    method: "PATCH",
    path: "/calendar_event/{id}",
    operationId: "updateCalendarEvent",
    shape: { ...idShape, ...bodyShape },
    run: (client, input) => client.updateCalendarEvent(input.id, input.body),
  }),
  defineTool({
    name: "twine_createCalendarEventResponse",
    description: "Create a calendar event response for an attendee of a calendar event.",
    method: "POST",
    path: "/calendar_event_response",
    operationId: "createCalendarEventResponse",
    shape: bodyShape,
    run: (client, input) => client.createCalendarEventResponse(input.body),
  }),
  defineTool({
    name: "twine_fetchCoaches",
    description: "Get a list of coaches matching the specified filters.",
    method: "GET",
    path: "/coach",
    operationId: "fetchCoaches",
    shape: listOnly,
    run: (client, input) => client.fetchCoaches(asQuery(input)),
  }),
  defineTool({
    name: "twine_fetchCoach",
    description: "Get a coach record by id.",
    method: "GET",
    path: "/coach/{id}",
    operationId: "fetchCoach",
    shape: idShape,
    run: (client, input) => client.fetchCoach(input.id),
  }),
  defineTool({
    name: "twine_fetchEmailHistories",
    description: "Get a list of email histories.",
    method: "GET",
    path: "/email_history",
    operationId: "fetchEmailHistories",
    shape: {
      ...listOnly,
      sort: z.enum(["send_time", "-send_time"]).optional().describe("Sort by send_time."),
      filters: z
        .record(safeKey, z.union([z.string().max(2_000), z.number(), z.boolean()]))
        .optional()
        .describe("Supports filter[receiver], filter[sender] and filter[emailType]."),
    },
    run: (client, input) => client.fetchEmailHistories(asQuery(input)),
  }),
  defineTool({
    name: "twine_fetchEmailHistory",
    description: "Get an email history by id.",
    method: "GET",
    path: "/email_history/{id}",
    operationId: "fetchEmailHistory",
    shape: idShape,
    run: (client, input) => client.fetchEmailHistory(input.id),
  }),
  defineTool({
    name: "twine_fetchGroups",
    description: "Get a list of groups matching the specified filters. filter[organization] is required.",
    method: "GET",
    path: "/group",
    operationId: "fetchGroups",
    shape: listOnly,
    run: (client, input) => client.fetchGroups(asQuery(input)),
  }),
  defineTool({
    name: "twine_createGroup",
    description: "Create a group record.",
    method: "POST",
    path: "/group",
    operationId: "createGroup",
    shape: bodyShape,
    run: (client, input) => client.createGroup(input.body),
  }),
  defineTool({
    name: "twine_fetchGroup",
    description: "Get a group record by id.",
    method: "GET",
    path: "/group/{id}",
    operationId: "fetchGroup",
    shape: idShape,
    run: (client, input) => client.fetchGroup(input.id),
  }),
  defineTool({
    name: "twine_fetchHealthProfiles",
    description: "Get a list of health profiles.",
    method: "GET",
    path: "/health_profile",
    operationId: "fetchHealthProfiles",
    shape: { ...listOnly, include: enumInclude(["patient", "questions"], "Related resources to include.") },
    run: (client, input) => client.fetchHealthProfiles(asQuery(input)),
  }),
  defineTool({
    name: "twine_fetchHealthProfile",
    description: "Get a health profile by id.",
    method: "GET",
    path: "/health_profile/{id}",
    operationId: "fetchHealthProfile",
    shape: { ...idShape, include: enumInclude(["patient", "questions"], "Related resources to include.") },
    run: (client, input) => client.fetchHealthProfile(input.id, { include: input.include }),
  }),
  defineTool({
    name: "twine_fetchHealthProfileAnswers",
    description: "Get a list of health profile answers.",
    method: "GET",
    path: "/health_profile_answer",
    operationId: "fetchHealthProfileAnswers",
    shape: { ...listOnly, include: enumInclude(["patient"], "Related resources to include.") },
    run: (client, input) => client.fetchHealthProfileAnswers(asQuery(input)),
  }),
  defineTool({
    name: "twine_fetchHealthProfileAnswer",
    description: "Get a health profile answer by id.",
    method: "GET",
    path: "/health_profile_answer/{id}",
    operationId: "fetchHealthProfileAnswer",
    shape: { ...idShape, include: enumInclude(["patient"], "Related resources to include.") },
    run: (client, input) => client.fetchHealthProfileAnswer(input.id, { include: input.include }),
  }),
  defineTool({
    name: "twine_fetchHealthProfileQuestions",
    description: "Get a list of health profile questions.",
    method: "GET",
    path: "/health_profile_question",
    operationId: "fetchHealthProfileQuestions",
    shape: {
      ...listOnly,
      include: enumInclude(["question_definition", "answer"], "Related resources to include."),
    },
    run: (client, input) => client.fetchHealthProfileQuestions(asQuery(input)),
  }),
  defineTool({
    name: "twine_fetchHealthProfileQuestion",
    description: "Get a health profile question by id.",
    method: "GET",
    path: "/health_profile_question/{id}",
    operationId: "fetchHealthProfileQuestion",
    shape: {
      ...idShape,
      include: enumInclude(["question_definition", "answer"], "Related resources to include."),
    },
    run: (client, input) => client.fetchHealthProfileQuestion(input.id, { include: input.include }),
  }),
  defineTool({
    name: "twine_fetchHealthQuestionDefinitions",
    description: "Get a list of all health question definitions.",
    method: "GET",
    path: "/health_question_definition",
    operationId: "fetchHealthQuestionDefinitions",
    shape: {},
    run: (client) => client.fetchHealthQuestionDefinitions(),
  }),
  defineTool({
    name: "twine_fetchHealthQuestionDefinition",
    description: "Get a health question definition by id.",
    method: "GET",
    path: "/health_question_definition/{id}",
    operationId: "fetchHealthQuestionDefinition",
    shape: idShape,
    run: (client, input) => client.fetchHealthQuestionDefinition(input.id),
  }),
  defineTool({
    name: "twine_createToken",
    description: "Create an OAuth 2.0 Bearer token. A valid bearer token is required for all other API requests.",
    method: "POST",
    path: "/oauth/token",
    operationId: "createToken",
    shape: {
      ...bodyShape,
      include: enumInclude(["groups", "organization"], "Related resources to include."),
    },
    run: (client, input) => client.createToken(input.body, { include: input.include }),
  }),
  defineTool({
    name: "twine_fetchTokenGroups",
    description: "Get the list of groups a token can be used to access.",
    method: "GET",
    path: "/oauth/token/{id}/groups",
    operationId: "fetchTokenGroups",
    shape: idShape,
    run: (client, input) => client.fetchTokenGroups(input.id),
  }),
  defineTool({
    name: "twine_fetchTokenOrganization",
    description: "Get the organization a token can be used to access.",
    method: "GET",
    path: "/oauth/token/{id}/organization",
    operationId: "fetchTokenOrganization",
    shape: idShape,
    run: (client, input) => client.fetchTokenOrganization(input.id),
  }),
  defineTool({
    name: "twine_fetchOrganization",
    description: "Get an organization record by id.",
    method: "GET",
    path: "/organization/{id}",
    operationId: "fetchOrganization",
    shape: idShape,
    run: (client, input) => client.fetchOrganization(input.id),
  }),
  defineTool({
    name: "twine_fetchPatients",
    description: "Get a list of patients. Either filter[group] or filter[organization] must be specified.",
    method: "GET",
    path: "/patient",
    operationId: "fetchPatients",
    shape: listOnly,
    run: (client, input) => client.fetchPatients(asQuery(input)),
  }),
  defineTool({
    name: "twine_createPatient",
    description: "Create a patient record.",
    method: "POST",
    path: "/patient",
    operationId: "createPatient",
    shape: bodyShape,
    run: (client, input) => client.createPatient(input.body),
  }),
  defineTool({
    name: "twine_upsertPatient",
    description: "Create a new patient or update an existing patient.",
    method: "PUT",
    path: "/patient",
    operationId: "upsertPatient",
    shape: bodyShape,
    run: (client, input) => client.upsertPatient(input.body),
  }),
  defineTool({
    name: "twine_fetchPatient",
    description: "Gets a patient record by id.",
    method: "GET",
    path: "/patient/{id}",
    operationId: "fetchPatient",
    shape: idShape,
    run: (client, input) => client.fetchPatient(input.id),
  }),
  defineTool({
    name: "twine_updatePatient",
    description: "Update a patient record.",
    method: "PATCH",
    path: "/patient/{id}",
    operationId: "updatePatient",
    shape: { ...idShape, ...bodyShape },
    run: (client, input) => client.updatePatient(input.id, input.body),
  }),
  defineTool({
    name: "twine_fetchPatientCoaches",
    description: "Get the list of coaches for a patient.",
    method: "GET",
    path: "/patient/{id}/coaches",
    operationId: "fetchPatientCoaches",
    shape: idShape,
    run: (client, input) => client.fetchPatientCoaches(input.id),
  }),
  defineTool({
    name: "twine_fetchPatientGroups",
    description: "Get the list of groups for a patient.",
    method: "GET",
    path: "/patient/{id}/groups",
    operationId: "fetchPatientGroups",
    shape: idShape,
    run: (client, input) => client.fetchPatientGroups(input.id),
  }),
  defineTool({
    name: "twine_fetchPatientHealthMetrics",
    description: "Get a list of patient health metrics.",
    method: "GET",
    path: "/patient_health_metric",
    operationId: "fetchPatientHealthMetrics",
    shape: listOnly,
    run: (client, input) => client.fetchPatientHealthMetrics(asQuery(input)),
  }),
  defineTool({
    name: "twine_createPatientHealthMetric",
    description: "Create one or more patient health metrics.",
    method: "POST",
    path: "/patient_health_metric",
    operationId: "createPatientHealthMetric",
    shape: bodyShape,
    run: (client, input) => client.createPatientHealthMetric(input.body),
  }),
  defineTool({
    name: "twine_fetchPatientHealthMetric",
    description: "Get a patient health metric by id.",
    method: "GET",
    path: "/patient_health_metric/{id}",
    operationId: "fetchPatientHealthMetric",
    shape: idShape,
    run: (client, input) => client.fetchPatientHealthMetric(input.id),
  }),
  defineTool({
    name: "twine_fetchPatientPlanSummaries",
    description: "Get a list of patient plan summaries.",
    method: "GET",
    path: "/patient_plan_summary",
    operationId: "fetchPatientPlanSummaries",
    shape: {
      ...listOnly,
      include: enumInclude(["actions", "bundles", "patient", "current_results"], "Related resources to include."),
    },
    run: (client, input) => client.fetchPatientPlanSummaries(asQuery(input)),
  }),
  defineTool({
    name: "twine_fetchPatientPlanSummary",
    description: "Get the plan summary for a patient.",
    method: "GET",
    path: "/patient_plan_summary/{id}",
    operationId: "fetchPatientPlanSummary",
    shape: {
      ...idShape,
      include: enumInclude(["actions", "bundles", "patient", "current_results"], "Related resources to include."),
    },
    run: (client, input) => client.fetchPatientPlanSummary(input.id, { include: input.include }),
  }),
  defineTool({
    name: "twine_updatePatientPlanSummary",
    description: "Update a plan summary record for a patient.",
    method: "PATCH",
    path: "/patient_plan_summary/{id}",
    operationId: "updatePatientPlanSummary",
    shape: { ...idShape, ...bodyShape },
    run: (client, input) => client.updatePatientPlanSummary(input.id, input.body),
  }),
  defineTool({
    name: "twine_fetchPatientHealthResults",
    description: "Get a list of patient health results. filter[patient] is required.",
    method: "GET",
    path: "/result",
    operationId: "fetchPatientHealthResults",
    shape: listOnly,
    run: (client, input) => client.fetchPatientHealthResults(asQuery(input)),
  }),
  defineTool({
    name: "twine_fetchPatientHealthResult",
    description: "Get patient health result by id.",
    method: "GET",
    path: "/result/{id}",
    operationId: "fetchPatientHealthResult",
    shape: idShape,
    run: (client, input) => client.fetchPatientHealthResult(input.id),
  }),
  defineTool({
    name: "twine_fetchRewards",
    description: "Get a list of rewards matching the specified filters.",
    method: "GET",
    path: "/reward",
    operationId: "fetchRewards",
    shape: listOnly,
    run: (client, input) => client.fetchRewards(asQuery(input)),
  }),
  defineTool({
    name: "twine_createReward",
    description: "Create a reward for a patient.",
    method: "POST",
    path: "/reward",
    operationId: "createReward",
    shape: bodyShape,
    run: (client, input) => client.createReward(input.body),
  }),
  defineTool({
    name: "twine_fetchReward",
    description: "Get a reward record by id.",
    method: "GET",
    path: "/reward/{id}",
    operationId: "fetchReward",
    shape: idShape,
    run: (client, input) => client.fetchReward(input.id),
  }),
  defineTool({
    name: "twine_fetchRewardEarnings",
    description: "Get a list of reward earnings matching the specified filters.",
    method: "GET",
    path: "/reward_earning",
    operationId: "fetchRewardEarnings",
    shape: listOnly,
    run: (client, input) => client.fetchRewardEarnings(asQuery(input)),
  }),
  defineTool({
    name: "twine_createRewardEarning",
    description: "Create a reward earning for a reward.",
    method: "POST",
    path: "/reward_earning",
    operationId: "createRewardEarning",
    shape: bodyShape,
    run: (client, input) => client.createRewardEarning(input.body),
  }),
  defineTool({
    name: "twine_fetchRewardEarning",
    description: "Get a reward earning record by id.",
    method: "GET",
    path: "/reward_earning/{id}",
    operationId: "fetchRewardEarning",
    shape: idShape,
    run: (client, input) => client.fetchRewardEarning(input.id),
  }),
  defineTool({
    name: "twine_fetchRewardEarningFulfillments",
    description: "Get a list of reward earning fulfillments matching the specified filters.",
    method: "GET",
    path: "/reward_earning_fulfillment",
    operationId: "fetchRewardEarningFulfillments",
    shape: listOnly,
    run: (client, input) => client.fetchRewardEarningFulfillments(asQuery(input)),
  }),
  defineTool({
    name: "twine_createRewardEarningFulfillment",
    description: "Create a reward earning fulfillment for a reward earning.",
    method: "POST",
    path: "/reward_earning_fulfillment",
    operationId: "createRewardEarningFulfillment",
    shape: bodyShape,
    run: (client, input) => client.createRewardEarningFulfillment(input.body),
  }),
  defineTool({
    name: "twine_fetchRewardEarningFulfillment",
    description: "Get a reward earning fulfillment record by id.",
    method: "GET",
    path: "/reward_earning_fulfillment/{id}",
    operationId: "fetchRewardEarningFulfillment",
    shape: idShape,
    run: (client, input) => client.fetchRewardEarningFulfillment(input.id),
  }),
  defineTool({
    name: "twine_fetchRewardPrograms",
    description: "Get a list of reward programs matching the specified filters.",
    method: "GET",
    path: "/reward_program",
    operationId: "fetchRewardPrograms",
    shape: listOnly,
    run: (client, input) => client.fetchRewardPrograms(asQuery(input)),
  }),
  defineTool({
    name: "twine_createRewardProgram",
    description: "Create a reward program for a group.",
    method: "POST",
    path: "/reward_program",
    operationId: "createRewardProgram",
    shape: bodyShape,
    run: (client, input) => client.createRewardProgram(input.body),
  }),
  defineTool({
    name: "twine_fetchRewardProgram",
    description: "Get a reward program record by id.",
    method: "GET",
    path: "/reward_program/{id}",
    operationId: "fetchRewardProgram",
    shape: idShape,
    run: (client, input) => client.fetchRewardProgram(input.id),
  }),
  defineTool({
    name: "twine_fetchRewardProgramGroup",
    description: "Get the group related to a reward program.",
    method: "GET",
    path: "/reward_program/{id}/group",
    operationId: "fetchRewardProgramGroup",
    shape: idShape,
    run: (client, input) => client.fetchRewardProgramGroup(input.id),
  }),
  defineTool({
    name: "twine_fetchRewardProgramActivations",
    description: "Get a list of reward program activations matching the specified filters.",
    method: "GET",
    path: "/reward_program_activation",
    operationId: "fetchRewardProgramActivations",
    shape: listOnly,
    run: (client, input) => client.fetchRewardProgramActivations(asQuery(input)),
  }),
  defineTool({
    name: "twine_createRewardProgramActivation",
    description: "Create a reward program activation for a patient.",
    method: "POST",
    path: "/reward_program_activation",
    operationId: "createRewardProgramActivation",
    shape: bodyShape,
    run: (client, input) => client.createRewardProgramActivation(input.body),
  }),
  defineTool({
    name: "twine_fetchRewardProgramActivation",
    description: "Get a reward program activation record by id.",
    method: "GET",
    path: "/reward_program_activation/{id}",
    operationId: "fetchRewardProgramActivation",
    shape: idShape,
    run: (client, input) => client.fetchRewardProgramActivation(input.id),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TwineHealthClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error("Unknown MCP tool");
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
