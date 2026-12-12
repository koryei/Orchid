/**
 * Zod vocabulary of the Amazon CodeCatalyst MCP server.
 *
 * Every schema is bounded (length, range, enum) so hostile input can never
 * trigger catastrophic backtracking, unbounded payloads or deep nesting.
 */
import { z } from "zod";

/** Space, project or repository name. */
export const nameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-zA-Z0-9]+(?:[-_.][a-zA-Z0-9]+)*$/)
  .describe("Space, project or repository name (3-63 characters, alphanumerics with - _ .).");

/** Space name path parameter. */
export const spaceNameSchema = nameSchema.describe("The name of the space.");

/** Project name path parameter. */
export const projectNameSchema = nameSchema.describe("The name of the project in the space.");

/** System-generated UUID path parameter. */
export const uuidSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/)
  .describe("System-generated UUID.");

/** Source repository name path parameter. */
export const repositoryNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9][\w\-.]*$/)
  .refine((value) => !value.endsWith(".git"), "must not end with .git")
  .describe("Source repository name; must not end with .git.");

/** Branch name path parameter. */
export const branchNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9][\w\-./]*$/)
  .refine((value) => !value.includes(".."), "must not contain ..")
  .describe("The name of the branch.");

/** Dev Environment session id path parameter. */
export const sessionIdSchema = z
  .string()
  .min(1)
  .max(96)
  .describe("The Dev Environment session ID.");

/** Personal access token id path parameter. */
export const accessTokenIdSchema = z
  .string()
  .min(1)
  .max(36)
  .describe("The ID of the personal access token.");

/** Opaque pagination token. */
export const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("Pagination token from a previous truncated response.");

/** RFC 3339 timestamp. */
export const timestampSchema = z.string().datetime().describe("RFC 3339 UTC timestamp.");

/** Bounded result count. */
export const maxResultsSchema = (max: number): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(1).max(max).optional().describe("Maximum number of results to return.");

/** EC2 instance type backing a Dev Environment. */
export const instanceTypeSchema = z
  .enum(["dev.standard1.small", "dev.standard1.medium", "dev.standard1.large", "dev.standard1.xlarge"])
  .describe("The Amazon EC2 instance type for the Dev Environment.");

/** IDE configuration of a Dev Environment. */
export const ideConfigurationSchema = z
  .object({
    runtime: z.string().min(1).max(400).optional().describe("A link to the IDE runtime image."),
    name: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe("The IDE name, e.g. Cloud9, IntelliJ, PyCharm, GoLand or VSCode."),
  })
  .describe("Information about an IDE configured for a Dev Environment.");

/** Source repository cloned into a Dev Environment. */
export const repositoryInputSchema = z
  .object({
    repositoryName: repositoryNameSchema,
    branchName: branchNameSchema.optional(),
  })
  .describe("A source repository to clone into the Dev Environment.");

/** Filter narrowing a list operation. */
export const filterSchema = z
  .object({
    key: z
      .enum(["name", "hasAccessTo", "status", "instanceType", "creatorId"])
      .describe("A key that can be used to sort results."),
    values: z.array(z.string().max(256)).max(10).describe("The values of the key."),
    comparisonOperator: z
      .enum(["EQ", "GT", "GE", "LT", "LE"])
      .optional()
      .describe("The operator used to compare the fields."),
  })
  .describe("A filter used to limit the results of a query.");

/**
 * Default schema of every path parameter, keyed by placeholder name. An
 * operation whose placeholder means something narrower overrides the entry.
 */
export const PATH_PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  spaceName: spaceNameSchema,
  projectName: projectNameSchema,
  sourceRepositoryName: repositoryNameSchema,
  devEnvironmentId: uuidSchema,
  sessionId: sessionIdSchema,
  id: uuidSchema,
  name: nameSchema,
};

/** Pagination fields shared by every list operation. */
export const paginationFields: Readonly<Record<string, z.ZodTypeAny>> = {
  nextToken: nextTokenSchema,
};
