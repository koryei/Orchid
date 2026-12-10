import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Job,
  type JobRelatedJobs,
  type Jobs,
  type JobSkills,
  type NormalizedJobs,
  type NormalizedSkills,
  type Skill,
  type SkillJobs,
  type SkillRelatedSkills,
  type Skills,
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

/** Semantic MCP server exposing every operation of the Open Skills API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-dataatwork.org-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const paginationShape = {
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Pagination offset, defaults to 0"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(500)
    .optional()
    .describe("Maximum number of items per page, defaults to 20 and cannot exceed 500"),
};

const paginationSchema = z.object(paginationShape).strict();

const autocompleteSchema = z
  .object({
    begins_with: z.string().min(1).optional().describe("Match names beginning with this text fragment"),
    contains: z.string().min(1).optional().describe("Match names containing this text fragment"),
    ends_with: z.string().min(1).optional().describe("Match names ending with this text fragment"),
  })
  .strict();

const normalizeJobSchema = z
  .object({
    job_title: z.string().min(1).describe("Job title fragment to normalize to its canonical title"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("Maximum number of synonyms to return, defaults to 1 and cannot exceed 10"),
  })
  .strict();

const normalizeSkillSchema = z
  .object({
    skill_name: z.string().min(1).describe("Skill name fragment to normalize to its canonical name"),
  })
  .strict();

const jobSchema = z
  .object({
    id: z.string().min(1).describe("O*NET SOC Code or UUID of the job title to retrieve"),
    fips: z
      .string()
      .min(1)
      .optional()
      .describe("FIPS Code of a Core-Based Statistical Area to filter the job by location"),
  })
  .strict();

const idSchema = z
  .object({
    id: z.string().min(1).describe("UUID of the resource to retrieve"),
  })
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_jobs",
      description: "List job titles with descriptions and UUIDs from GET /jobs, with paging.",
      method: "GET",
      path: "/jobs",
      operationId: "get_jobs",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, async (parsed): Promise<Jobs> =>
          client.getJobs({ offset: parsed.offset, limit: parsed.limit })
        ),
    },
    {
      name: "autocomplete_jobs",
      description:
        "Search job titles by prefix, infix or suffix text fragment from GET /jobs/autocomplete.",
      method: "GET",
      path: "/jobs/autocomplete",
      operationId: "get_jobs_autocomplete",
      inputSchema: autocompleteSchema,
      handler: (input) =>
        run(autocompleteSchema, input, async (parsed): Promise<Jobs> =>
          client.autocompleteJobs({
            begins_with: parsed.begins_with,
            contains: parsed.contains,
            ends_with: parsed.ends_with,
          })
        ),
    },
    {
      name: "normalize_job_title",
      description: "Resolve the canonical job title for a synonymous title via GET /jobs/normalize.",
      method: "GET",
      path: "/jobs/normalize",
      operationId: "get_jobs_normalize",
      inputSchema: normalizeJobSchema,
      handler: (input) =>
        run(normalizeJobSchema, input, async (parsed): Promise<NormalizedJobs> =>
          client.normalizeJob({ job_title: parsed.job_title, limit: parsed.limit })
        ),
    },
    {
      name: "list_unusual_job_titles",
      description:
        "List unusual job titles alongside their canonical jobs from GET /jobs/unusual_titles.",
      method: "GET",
      path: "/jobs/unusual_titles",
      operationId: "get_jobs_unusual_titles",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<NormalizedJobs> => client.getUnusualJobTitles()),
    },
    {
      name: "get_job",
      description: "Fetch one job by O*NET SOC Code or UUID from GET /jobs/{id}, optionally by FIPS area.",
      method: "GET",
      path: "/jobs/{id}",
      operationId: "get_job",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<Job> =>
          client.getJob({ id: parsed.id, fips: parsed.fips })
        ),
    },
    {
      name: "get_job_related_jobs",
      description: "List jobs related to a job from GET /jobs/{id}/related_jobs.",
      method: "GET",
      path: "/jobs/{id}/related_jobs",
      operationId: "get_job_related_jobs",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<JobRelatedJobs> =>
          client.getJobRelatedJobs({ id: parsed.id })
        ),
    },
    {
      name: "get_job_related_skills",
      description: "List skills associated with a job from GET /jobs/{id}/related_skills.",
      method: "GET",
      path: "/jobs/{id}/related_skills",
      operationId: "get_job_related_skills",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<JobSkills> =>
          client.getJobRelatedSkills({ id: parsed.id })
        ),
    },
    {
      name: "list_skills",
      description: "List skill names with descriptions and UUIDs from GET /skills, with paging.",
      method: "GET",
      path: "/skills",
      operationId: "get_skills",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, async (parsed): Promise<Skills> =>
          client.getSkills({ offset: parsed.offset, limit: parsed.limit })
        ),
    },
    {
      name: "autocomplete_skills",
      description:
        "Search skill names by prefix, infix or suffix text fragment from GET /skills/autocomplete.",
      method: "GET",
      path: "/skills/autocomplete",
      operationId: "get_skills_autocomplete",
      inputSchema: autocompleteSchema,
      handler: (input) =>
        run(autocompleteSchema, input, async (parsed): Promise<SkillJobs> =>
          client.autocompleteSkills({
            begins_with: parsed.begins_with,
            contains: parsed.contains,
            ends_with: parsed.ends_with,
          })
        ),
    },
    {
      name: "normalize_skill_name",
      description:
        "Resolve the canonical skill name for a synonymous skill name via GET /skills/normalize.",
      method: "GET",
      path: "/skills/normalize",
      operationId: "get_skills_normalize",
      inputSchema: normalizeSkillSchema,
      handler: (input) =>
        run(normalizeSkillSchema, input, async (parsed): Promise<NormalizedSkills> =>
          client.normalizeSkill({ skill_name: parsed.skill_name })
        ),
    },
    {
      name: "get_skill",
      description: "Fetch one skill by UUID from GET /skills/{id}.",
      method: "GET",
      path: "/skills/{id}",
      operationId: "get_skill",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<Skill> => client.getSkill({ id: parsed.id })),
    },
    {
      name: "get_skill_related_jobs",
      description: "List jobs associated with a skill from GET /skills/{id}/related_jobs.",
      method: "GET",
      path: "/skills/{id}/related_jobs",
      operationId: "get_skill_related_jobs",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<SkillJobs> =>
          client.getSkillRelatedJobs({ id: parsed.id })
        ),
    },
    {
      name: "get_skill_related_skills",
      description: "List skills associated with a skill from GET /skills/{id}/related_skills.",
      method: "GET",
      path: "/skills/{id}/related_skills",
      operationId: "get_skill_related_skills",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<SkillRelatedSkills> =>
          client.getSkillRelatedSkills({ id: parsed.id })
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
