/**
 * Semantic MCP server for the Clever Data API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { CleverClient } from "./client";
import { CleverClient as CleverClientImpl, SDK_ENDPOINTS } from "./client";

const ENDPOINT_BY_OPERATION = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

const idField = z.string().min(1).describe("Clever resource identifier");
const limitField = z.number().int().min(1).max(1000).describe("Maximum number of records to return");
const startingAfterField = z.string().min(1).describe("Cursor: return records after this id");
const endingBeforeField = z.string().min(1).describe("Cursor: return records before this id");
const whereField = z
  .string()
  .min(1)
  .describe('Filter expression, e.g. "name=\'Clever High School\'"');

/** Schema for tools that only take a path id. */
export const idInputSchema = z.object({ id: idField }).strict();
/** Schema for list endpoints with cursor pagination. */
export const paginationInputSchema = z
  .object({ limit: limitField.optional(), starting_after: startingAfterField.optional(), ending_before: endingBeforeField.optional() })
  .strict();
/** Schema for list endpoints with cursor pagination and a filter expression. */
export const whereInputSchema = z
  .object({
    limit: limitField.optional(),
    starting_after: startingAfterField.optional(),
    ending_before: endingBeforeField.optional(),
    where: whereField.optional(),
  })
  .strict();
/** Schema for single-resource endpoints that support related-resource expansion. */
export const includeInputSchema = z.object({ include: z.string().min(1).describe("Related resource to expand") }).strict();
/** Schema for district admin listing (supports link expansion). */
export const showLinksInputSchema = z
  .object({
    starting_after: startingAfterField.optional(),
    ending_before: endingBeforeField.optional(),
    show_links: z.string().min(1).describe("Include link relations in the response").optional(),
  })
  .strict();
/** Schema for id + cursor pagination. */
export const idPaginationInputSchema = z
  .object({ id: idField, limit: limitField.optional(), starting_after: startingAfterField.optional(), ending_before: endingBeforeField.optional() })
  .strict();
/** Schema for id + filter expression + cursor pagination. */
export const idWhereInputSchema = z
  .object({
    id: idField,
    limit: limitField.optional(),
    starting_after: startingAfterField.optional(),
    ending_before: endingBeforeField.optional(),
    where: whereField.optional(),
  })
  .strict();
/** Schema for id + related-resource expansion. */
export const idIncludeInputSchema = z.object({ id: idField, include: z.string().min(1).optional() }).strict();
/** Schema for id + a single limit parameter. */
export const idLimitInputSchema = z.object({ id: idField, limit: limitField.optional() }).strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: CleverClient, args: unknown) => Promise<unknown>;
}

interface ToolDefinition {
  name: string;
  description: string;
  operationId: string;
  inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  handler: (client: CleverClient, args: unknown) => Promise<unknown>;
}

/** Builds a tool whose method/path are derived from the SDK endpoint manifest. */
function tool(definition: ToolDefinition): McpTool {
  const endpoint = ENDPOINT_BY_OPERATION.get(definition.operationId);
  if (endpoint === undefined) {
    throw new Error(`No SDK endpoint declared for operation ${definition.operationId}`);
  }
  return {
    name: definition.name,
    description: definition.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: definition.handler,
  };
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  tool({
    name: "get_contacts",
    description: "Returns a list of student contacts.",
    operationId: "getContacts",
    inputSchema: paginationInputSchema,
    handler: async (client, args) => client.getContacts(paginationInputSchema.parse(args)),
  }),
  tool({
    name: "get_contact",
    description: "Returns a specific student contact.",
    operationId: "getContact",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getContact(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_district_for_student_contact",
    description: "Returns the district for a student contact.",
    operationId: "getDistrictForStudentContact",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getDistrictForStudentContact(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_student_for_contact",
    description: "Returns the student for a student contact.",
    operationId: "getStudentForContact",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getStudentForContact(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_district_admins",
    description: "Returns a list of district admins.",
    operationId: "getDistrictAdmins",
    inputSchema: showLinksInputSchema,
    handler: async (client, args) => client.getDistrictAdmins(showLinksInputSchema.parse(args)),
  }),
  tool({
    name: "get_district_admin",
    description: "Returns a specific district admin.",
    operationId: "getDistrictAdmin",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getDistrictAdmin(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_districts",
    description: "Returns a list of districts (in practice the one district bound to the bearer token).",
    operationId: "getDistricts",
    inputSchema: z.object({}).strict(),
    handler: async (client) => client.getDistricts(),
  }),
  tool({
    name: "get_district",
    description: "Returns a specific district, optionally expanding a related resource.",
    operationId: "getDistrict",
    inputSchema: idIncludeInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idIncludeInputSchema.parse(args);
      return client.getDistrict(id, query);
    },
  }),
  tool({
    name: "get_admins_for_district",
    description: "Returns the admins for a district.",
    operationId: "getAdminsForDistrict",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getAdminsForDistrict(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_schools_for_district",
    description: "Returns the schools for a district.",
    operationId: "getSchoolsForDistrict",
    inputSchema: idWhereInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idWhereInputSchema.parse(args);
      return client.getSchoolsForDistrict(id, query);
    },
  }),
  tool({
    name: "get_sections_for_district",
    description: "Returns the sections for a district.",
    operationId: "getSectionsForDistrict",
    inputSchema: idWhereInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idWhereInputSchema.parse(args);
      return client.getSectionsForDistrict(id, query);
    },
  }),
  tool({
    name: "get_district_status",
    description: "Returns the sync status of a district.",
    operationId: "getDistrictStatus",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getDistrictStatus(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_students_for_district",
    description: "Returns the students for a district.",
    operationId: "getStudentsForDistrict",
    inputSchema: idWhereInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idWhereInputSchema.parse(args);
      return client.getStudentsForDistrict(id, query);
    },
  }),
  tool({
    name: "get_teachers_for_district",
    description: "Returns the teachers for a district.",
    operationId: "getTeachersForDistrict",
    inputSchema: idWhereInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idWhereInputSchema.parse(args);
      return client.getTeachersForDistrict(id, query);
    },
  }),
  tool({
    name: "get_school_admins",
    description: "Returns a list of school admins.",
    operationId: "getSchoolAdmins",
    inputSchema: whereInputSchema,
    handler: async (client, args) => client.getSchoolAdmins(whereInputSchema.parse(args)),
  }),
  tool({
    name: "get_school_admin",
    description: "Returns a specific school admin.",
    operationId: "getSchoolAdmin",
    inputSchema: idIncludeInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idIncludeInputSchema.parse(args);
      return client.getSchoolAdmin(id, query);
    },
  }),
  tool({
    name: "get_schools_for_school_admin",
    description: "Returns the schools for a school admin.",
    operationId: "getSchoolsForSchoolAdmin",
    inputSchema: idPaginationInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idPaginationInputSchema.parse(args);
      return client.getSchoolsForSchoolAdmin(id, query);
    },
  }),
  tool({
    name: "get_schools",
    description: "Returns a list of schools.",
    operationId: "getSchools",
    inputSchema: whereInputSchema,
    handler: async (client, args) => client.getSchools(whereInputSchema.parse(args)),
  }),
  tool({
    name: "get_school",
    description: "Returns a specific school.",
    operationId: "getSchool",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getSchool(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_district_for_school",
    description: "Returns the district for a school.",
    operationId: "getDistrictForSchool",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getDistrictForSchool(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_sections_for_school",
    description: "Returns the sections for a school.",
    operationId: "getSectionsForSchool",
    inputSchema: idWhereInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idWhereInputSchema.parse(args);
      return client.getSectionsForSchool(id, query);
    },
  }),
  tool({
    name: "get_students_for_school",
    description: "Returns the students for a school.",
    operationId: "getStudentsForSchool",
    inputSchema: idWhereInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idWhereInputSchema.parse(args);
      return client.getStudentsForSchool(id, query);
    },
  }),
  tool({
    name: "get_teachers_for_school",
    description: "Returns the teachers for a school.",
    operationId: "getTeachersForSchool",
    inputSchema: idWhereInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idWhereInputSchema.parse(args);
      return client.getTeachersForSchool(id, query);
    },
  }),
  tool({
    name: "get_sections",
    description: "Returns a list of sections.",
    operationId: "getSections",
    inputSchema: whereInputSchema,
    handler: async (client, args) => client.getSections(whereInputSchema.parse(args)),
  }),
  tool({
    name: "get_section",
    description: "Returns a specific section.",
    operationId: "getSection",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getSection(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_district_for_section",
    description: "Returns the district for a section.",
    operationId: "getDistrictForSection",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getDistrictForSection(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_school_for_section",
    description: "Returns the school for a section.",
    operationId: "getSchoolForSection",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getSchoolForSection(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_students_for_section",
    description: "Returns the students for a section.",
    operationId: "getStudentsForSection",
    inputSchema: idPaginationInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idPaginationInputSchema.parse(args);
      return client.getStudentsForSection(id, query);
    },
  }),
  tool({
    name: "get_teacher_for_section",
    description: "Returns the primary teacher for a section.",
    operationId: "getTeacherForSection",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getTeacherForSection(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_teachers_for_section",
    description: "Returns the teachers for a section.",
    operationId: "getTeachersForSection",
    inputSchema: idPaginationInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idPaginationInputSchema.parse(args);
      return client.getTeachersForSection(id, query);
    },
  }),
  tool({
    name: "get_students",
    description: "Returns a list of students.",
    operationId: "getStudents",
    inputSchema: whereInputSchema,
    handler: async (client, args) => client.getStudents(whereInputSchema.parse(args)),
  }),
  tool({
    name: "get_student",
    description: "Returns a specific student.",
    operationId: "getStudent",
    inputSchema: idIncludeInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idIncludeInputSchema.parse(args);
      return client.getStudent(id, query);
    },
  }),
  tool({
    name: "get_contacts_for_student",
    description: "Returns the contacts for a student.",
    operationId: "getContactsForStudent",
    inputSchema: idLimitInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idLimitInputSchema.parse(args);
      return client.getContactsForStudent(id, query);
    },
  }),
  tool({
    name: "get_district_for_student",
    description: "Returns the district for a student.",
    operationId: "getDistrictForStudent",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getDistrictForStudent(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_school_for_student",
    description: "Returns the primary school for a student.",
    operationId: "getSchoolForStudent",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getSchoolForStudent(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_sections_for_student",
    description: "Returns the sections for a student.",
    operationId: "getSectionsForStudent",
    inputSchema: idPaginationInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idPaginationInputSchema.parse(args);
      return client.getSectionsForStudent(id, query);
    },
  }),
  tool({
    name: "get_teachers_for_student",
    description: "Returns the teachers for a student.",
    operationId: "getTeachersForStudent",
    inputSchema: idPaginationInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idPaginationInputSchema.parse(args);
      return client.getTeachersForStudent(id, query);
    },
  }),
  tool({
    name: "get_teachers",
    description: "Returns a list of teachers.",
    operationId: "getTeachers",
    inputSchema: whereInputSchema,
    handler: async (client, args) => client.getTeachers(whereInputSchema.parse(args)),
  }),
  tool({
    name: "get_teacher",
    description: "Returns a specific teacher.",
    operationId: "getTeacher",
    inputSchema: idIncludeInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idIncludeInputSchema.parse(args);
      return client.getTeacher(id, query);
    },
  }),
  tool({
    name: "get_district_for_teacher",
    description: "Returns the district for a teacher.",
    operationId: "getDistrictForTeacher",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getDistrictForTeacher(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_grade_levels_for_teacher",
    description: "Returns the grade levels for sections a teacher teaches.",
    operationId: "getGradeLevelsForTeacher",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getGradeLevelsForTeacher(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_school_for_teacher",
    description: "Retrieves school info for a teacher.",
    operationId: "getSchoolForTeacher",
    inputSchema: idInputSchema,
    handler: async (client, args) => client.getSchoolForTeacher(idInputSchema.parse(args).id),
  }),
  tool({
    name: "get_sections_for_teacher",
    description: "Returns the sections for a teacher.",
    operationId: "getSectionsForTeacher",
    inputSchema: idPaginationInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idPaginationInputSchema.parse(args);
      return client.getSectionsForTeacher(id, query);
    },
  }),
  tool({
    name: "get_students_for_teacher",
    description: "Returns the students for a teacher.",
    operationId: "getStudentsForTeacher",
    inputSchema: idPaginationInputSchema,
    handler: async (client, args) => {
      const { id, ...query } = idPaginationInputSchema.parse(args);
      return client.getStudentsForTeacher(id, query);
    },
  }),
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: CleverClient, name: string, args: unknown): Promise<unknown> {
  const entry = findTool(name);
  if (!entry) throw new Error(`Unknown MCP tool: ${name}`);
  return entry.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: CleverClient = new CleverClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
