import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AgeInput,
  type ChoiceId,
  type ClientOptions,
  type Evidence,
  type EvidenceSource,
  type Sex,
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

/** Semantic MCP server exposing every operation of the Infermedica API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-infermedica.com-v2-swagger";
const SERVER_VERSION = "0.0.1";

const ageValueSchema = z.number().int().describe("Patient age value");
const ageUnitSchema = z.enum(["year", "month"]).describe("Unit of the age value");
const sexSchema = z.enum(["male", "female"]).describe("Patient sex");
const ageSchema = z
  .union([
    z.number(),
    z.string().min(1),
    z.object({ value: z.number(), unit: z.enum(["year", "month"]).optional() }).strict(),
  ])
  .describe("Patient age: number, numeric string or { value, unit }");
const extrasSchema = z.record(z.unknown()).describe("Free-form extra data forwarded to the engine");
const evidenceSchema = z
  .object({
    id: z.string().min(1).describe("Observation or condition id"),
    choice_id: z.enum(["present", "absent", "unknown"]).describe("Answer for the observation"),
    source: z.enum(["initial", "suggest", "predefined", "red_flags"]).optional().describe("Evidence origin"),
    observed_at: z.string().min(1).optional().describe("ISO 8601 observation time"),
  })
  .strict();
const evidenceArraySchema = z.array(evidenceSchema).describe("Evidence collected so far");
const enableTriage5Schema = z.boolean().optional().describe("Enable 5-level triage values");
const idSchema = z.object({ id: z.string().min(1).describe("Resource id") }).strict();

const patientShape = {
  sex: sexSchema,
  age: ageSchema,
  evidence: evidenceArraySchema.optional(),
  extras: extrasSchema.optional(),
  evaluated_at: z.string().min(1).optional().describe("ISO 8601 evaluation time"),
};

const conceptsSchema = z
  .object({
    ids: z.string().min(1).optional().describe("Comma separated concept ids"),
    types: z.string().min(1).optional().describe("Comma separated concept types"),
  })
  .strict();

const ageQueryShape = {
  ageValue: ageValueSchema.optional(),
  ageUnit: ageUnitSchema.optional(),
};

const triageQueryShape = {
  ...ageQueryShape,
  enableTriage5: enableTriage5Schema,
};

const conditionsSchema = z.object(triageQueryShape).strict();
const conditionSchema = z.object({ id: z.string().min(1), ...triageQueryShape }).strict();
const infoSchema = z.object(ageQueryShape).strict();
const labTestsSchema = z.object(ageQueryShape).strict();
const labTestSchema = z.object({ id: z.string().min(1), ...ageQueryShape }).strict();
const lookupSchema = z
  .object({
    phrase: z.string().min(1).describe("Phrase to match"),
    sex: sexSchema.optional(),
    ...ageQueryShape,
  })
  .strict();
const searchSchema = z
  .object({
    phrase: z.string().min(1).describe("Phrase to match"),
    sex: sexSchema.optional(),
    ...ageQueryShape,
    maxResults: z.number().int().positive().optional().describe("Maximum number of results"),
    type: z.array(z.enum(["symptom", "risk_factor", "lab_test"])).optional().describe("Result types to include"),
  })
  .strict();
const diagnosisSchema = z.object(patientShape).strict();
const explanationSchema = z
  .object({ ...patientShape, target: z.string().min(1).describe("Target condition id") })
  .strict();
const rationaleSchema = z.object(patientShape).strict();
const maxResultsShape = {
  maxResults: z.number().int().positive().optional().describe("Maximum number of results"),
};
const redFlagsSchema = z.object({ ...maxResultsShape, ...patientShape }).strict();
const suggestBodySchema = z
  .object({
    sex: sexSchema.optional(),
    age: ageSchema.optional(),
    evidence: evidenceArraySchema.optional(),
    extras: extrasSchema.optional(),
    evaluated_at: z.string().min(1).optional(),
  })
  .strict();
const suggestSchema = z.object({ ...maxResultsShape, ...suggestBodySchema.shape }).strict();
const parseSchema = z
  .object({
    text: z.string().min(1).describe("User text to process"),
    concept_types: z.array(z.enum(["symptom", "risk_factor"])).optional().describe("Concept types to capture"),
    context: z.array(z.string().min(1)).optional().describe("Known present symptom ids used as context"),
    correct_spelling: z.boolean().optional().describe("Correct spelling before analysis"),
    include_tokens: z.boolean().optional().describe("Include tokenization details"),
  })
  .strict();
const symptomsSchema = z.object(triageQueryShape).strict();
const symptomSchema = z.object({ id: z.string().min(1), ...triageQueryShape }).strict();
const riskFactorsSchema = z.object(triageQueryShape).strict();
const riskFactorSchema = z.object({ id: z.string().min(1), ...triageQueryShape }).strict();
const triageSchema = z.object(patientShape).strict();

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

function toEvidence(value: readonly z.infer<typeof evidenceSchema>[] | undefined): Evidence[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  return value.map((item) => {
    const evidence: Evidence = { id: item.id, choice_id: item.choice_id as ChoiceId };
    if (item.source !== undefined) {
      evidence.source = item.source as EvidenceSource;
    }
    if (item.observed_at !== undefined) {
      evidence.observed_at = item.observed_at;
    }
    return evidence;
  });
}

function toAge(value: z.infer<typeof ageSchema>): AgeInput {
  return value;
}

function toOptionalAge(value: z.infer<typeof ageSchema> | undefined): AgeInput | undefined {
  return value;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_concepts",
      description: "List medical concepts (conditions, symptoms, risk factors, lab tests) filtered by ids and types from GET /concepts.",
      method: "GET",
      path: "/concepts",
      operationId: "getConcepts",
      inputSchema: conceptsSchema,
      handler: (input) => run(conceptsSchema, input, (parsed) => client.getConcepts(parsed)),
    },
    {
      name: "get_concept",
      description: "Fetch a single concept by id from GET /concepts/{id}.",
      method: "GET",
      path: "/concepts/{id}",
      operationId: "getConcept",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (parsed) => client.getConcept(parsed.id)),
    },
    {
      name: "get_all_conditions",
      description: "List every condition known to the engine from GET /conditions, optionally age-filtered.",
      method: "GET",
      path: "/conditions",
      operationId: "getAllConditions",
      inputSchema: conditionsSchema,
      handler: (input) => run(conditionsSchema, input, (parsed) => client.getAllConditions(parsed)),
    },
    {
      name: "get_condition",
      description: "Get details of one condition by id from GET /conditions/{id}.",
      method: "GET",
      path: "/conditions/{id}",
      operationId: "getCondition",
      inputSchema: conditionSchema,
      handler: (input) => run(conditionSchema, input, (parsed) => client.getCondition(parsed.id, parsed)),
    },
    {
      name: "compute_diagnosis",
      description: "Suggest possible diagnoses and ask the next relevant question from POST /diagnosis.",
      method: "POST",
      path: "/diagnosis",
      operationId: "computeDiagnosis",
      inputSchema: diagnosisSchema,
      handler: (input) =>
        run(diagnosisSchema, input, (parsed) =>
          client.computeDiagnosis({
            sex: parsed.sex as Sex,
            age: toAge(parsed.age),
            evidence: toEvidence(parsed.evidence),
            extras: parsed.extras,
            evaluated_at: parsed.evaluated_at,
          })
        ),
    },
    {
      name: "compute_explanation",
      description: "Explain which evidence impacts the probability of a target condition from POST /explain.",
      method: "POST",
      path: "/explain",
      operationId: "computeExplanation",
      inputSchema: explanationSchema,
      handler: (input) =>
        run(explanationSchema, input, (parsed) =>
          client.computeExplanation({
            sex: parsed.sex as Sex,
            age: toAge(parsed.age),
            target: parsed.target,
            evidence: toEvidence(parsed.evidence),
            extras: parsed.extras,
            evaluated_at: parsed.evaluated_at,
          })
        ),
    },
    {
      name: "get_database_info",
      description: "Return information about the data used by the diagnostic engine from GET /info.",
      method: "GET",
      path: "/info",
      operationId: "getDatabaseInfo",
      inputSchema: infoSchema,
      handler: (input) => run(infoSchema, input, (parsed) => client.getDatabaseInfo(parsed)),
    },
    {
      name: "get_all_lab_tests",
      description: "List all available lab tests from GET /lab_tests.",
      method: "GET",
      path: "/lab_tests",
      operationId: "getAllLabTests",
      inputSchema: labTestsSchema,
      handler: (input) => run(labTestsSchema, input, (parsed) => client.getAllLabTests(parsed)),
    },
    {
      name: "get_lab_test",
      description: "Get details of a single lab test by id from GET /lab_tests/{id}.",
      method: "GET",
      path: "/lab_tests/{id}",
      operationId: "getLabTest",
      inputSchema: labTestSchema,
      handler: (input) => run(labTestSchema, input, (parsed) => client.getLabTest(parsed.id, parsed)),
    },
    {
      name: "get_matching_observation",
      description: "Find the single observation matching a phrase from GET /lookup.",
      method: "GET",
      path: "/lookup",
      operationId: "getMatchingObservation",
      inputSchema: lookupSchema,
      handler: (input) => run(lookupSchema, input, (parsed) => client.getMatchingObservation(parsed)),
    },
    {
      name: "get_mentions",
      description: "Find mentions of observations inside free text from POST /parse.",
      method: "POST",
      path: "/parse",
      operationId: "getMentions",
      inputSchema: parseSchema,
      handler: (input) => run(parseSchema, input, (parsed) => client.getMentions(parsed)),
    },
    {
      name: "compute_rationale",
      description: "Return the rationale behind the question asked by the engine from POST /rationale.",
      method: "POST",
      path: "/rationale",
      operationId: "computeRationale",
      inputSchema: rationaleSchema,
      handler: (input) =>
        run(rationaleSchema, input, (parsed) =>
          client.computeRationale({
            sex: parsed.sex as Sex,
            age: toAge(parsed.age),
            evidence: toEvidence(parsed.evidence),
            extras: parsed.extras,
            evaluated_at: parsed.evaluated_at,
          })
        ),
    },
    {
      name: "compute_red_flags",
      description: "Suggest possible red flag symptoms for the patient from POST /red_flags.",
      method: "POST",
      path: "/red_flags",
      operationId: "computeRedFlags",
      inputSchema: redFlagsSchema,
      handler: (input) =>
        run(redFlagsSchema, input, (parsed) =>
          client.computeRedFlags(
            {
              sex: parsed.sex as Sex,
              age: toAge(parsed.age),
              evidence: toEvidence(parsed.evidence),
              extras: parsed.extras,
              evaluated_at: parsed.evaluated_at,
            },
            { maxResults: parsed.maxResults }
          )
        ),
    },
    {
      name: "get_all_risk_factors",
      description: "List all available risk factors from GET /risk_factors.",
      method: "GET",
      path: "/risk_factors",
      operationId: "getAllRiskFactors",
      inputSchema: riskFactorsSchema,
      handler: (input) => run(riskFactorsSchema, input, (parsed) => client.getAllRiskFactors(parsed)),
    },
    {
      name: "get_risk_factor",
      description: "Get details of a single risk factor by id from GET /risk_factors/{id}.",
      method: "GET",
      path: "/risk_factors/{id}",
      operationId: "getRiskFactor",
      inputSchema: riskFactorSchema,
      handler: (input) => run(riskFactorSchema, input, (parsed) => client.getRiskFactor(parsed.id, parsed)),
    },
    {
      name: "get_matching_observations",
      description: "Find observations matching a phrase from GET /search with optional type filters.",
      method: "GET",
      path: "/search",
      operationId: "getMatchingObservations",
      inputSchema: searchSchema,
      handler: (input) => run(searchSchema, input, (parsed) => client.getMatchingObservations(parsed)),
    },
    {
      name: "get_suggestions",
      description: "Suggest related symptoms for the current evidence from POST /suggest.",
      method: "POST",
      path: "/suggest",
      operationId: "getSuggestions",
      inputSchema: suggestSchema,
      handler: (input) =>
        run(suggestSchema, input, (parsed) =>
          client.getSuggestions(
            {
              sex: parsed.sex as Sex | undefined,
              age: toOptionalAge(parsed.age),
              evidence: toEvidence(parsed.evidence),
              extras: parsed.extras,
              evaluated_at: parsed.evaluated_at,
            },
            { maxResults: parsed.maxResults }
          )
        ),
    },
    {
      name: "get_all_symptoms",
      description: "List all available symptoms from GET /symptoms.",
      method: "GET",
      path: "/symptoms",
      operationId: "getAllSymptoms",
      inputSchema: symptomsSchema,
      handler: (input) => run(symptomsSchema, input, (parsed) => client.getAllSymptoms(parsed)),
    },
    {
      name: "get_symptom",
      description: "Get details of a single symptom by id from GET /symptoms/{id}.",
      method: "GET",
      path: "/symptoms/{id}",
      operationId: "getSymptom",
      inputSchema: symptomSchema,
      handler: (input) => run(symptomSchema, input, (parsed) => client.getSymptom(parsed.id, parsed)),
    },
    {
      name: "compute_triage",
      description: "Estimate the triage level for the patient from POST /triage.",
      method: "POST",
      path: "/triage",
      operationId: "computeTriage",
      inputSchema: triageSchema,
      handler: (input) =>
        run(triageSchema, input, (parsed) =>
          client.computeTriage({
            sex: parsed.sex as Sex,
            age: toAge(parsed.age),
            evidence: toEvidence(parsed.evidence),
            extras: parsed.extras,
            evaluated_at: parsed.evaluated_at,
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
