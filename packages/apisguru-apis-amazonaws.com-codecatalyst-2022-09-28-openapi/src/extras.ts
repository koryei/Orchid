/**
 * Operation-specific schema vocabulary of the Amazon CodeCatalyst MCP server.
 *
 * For a body operation the extras are the request body fields; for a body-less
 * one they are the query parameters. Path parameters come from the operation's
 * path template, and {@link OPERATION_PATH_OVERRIDES} narrows a placeholder
 * whose meaning differs between operations (a project `name` is not a space
 * `name`, and a branch `name` is not a repository `name`).
 */
import { z } from "zod";
import {
  accessTokenIdSchema,
  branchNameSchema,
  filterSchema,
  ideConfigurationSchema,
  instanceTypeSchema,
  maxResultsSchema,
  nameSchema,
  nextTokenSchema,
  paginationFields,
  projectNameSchema,
  repositoryInputSchema,
  repositoryNameSchema,
  spaceNameSchema,
  timestampSchema,
} from "./schema";

const descriptionSchema = z.string().min(0).max(200).optional();

const accessTokenFields = {
  name: z.string().min(1).max(100).describe("The friendly name of the personal access token."),
  expiresTime: timestampSchema.optional().describe("When the token expires."),
};

const inactivitySchema = z.number().int().min(0).max(1200).optional();
const clientTokenSchema = z.string().min(1).max(1024).optional().describe("Idempotency token.");
const idesSchema = z.array(ideConfigurationSchema).max(1).optional();

/** Schema fields of every operation that takes more than its path parameters. */
export const OPERATION_EXTRAS: Readonly<Record<string, Record<string, z.ZodTypeAny>>> = {
  CreateAccessToken: accessTokenFields,
  ListAccessTokens: { maxResults: maxResultsSchema(10), ...paginationFields },
  CreateProject: {
    displayName: z
      .string()
      .min(3)
      .max(63)
      .regex(/^[a-zA-Z0-9]+(?:[-_. ][a-zA-Z0-9]+)*$/)
      .describe("The friendly name of the project."),
    description: descriptionSchema,
  },
  ListProjects: {
    maxResults: maxResultsSchema(100),
    ...paginationFields,
    filters: z
      .array(
        z.object({
          key: z.enum(["hasAccessTo"]).describe("A key that can be used to sort results."),
          values: z.array(z.string().max(256)).max(10).describe("The values of the key."),
          comparisonOperator: z
            .enum(["EQ", "GT", "GE", "LT", "LE"])
            .optional()
            .describe("The comparison operator."),
        })
      )
      .max(10)
      .optional()
      .describe("Filters narrowing the results."),
  },
  UpdateProject: { description: descriptionSchema },
  UpdateSpace: { description: descriptionSchema },
  ListSpaces: { ...paginationFields },
  GetUserDetails: {
    id: z.string().min(1).max(256).optional().describe("The unique ID of the user."),
    userName: z
      .string()
      .min(3)
      .max(100)
      .regex(/^[a-zA-Z0-9]{3,100}$/)
      .optional()
      .describe("The name of the user as displayed in Amazon CodeCatalyst."),
  },
  CreateDevEnvironment: {
    repositories: z.array(repositoryInputSchema).max(10).optional(),
    alias: nameSchema.optional(),
    ides: idesSchema,
    instanceType: instanceTypeSchema,
    inactivityTimeoutMinutes: inactivitySchema,
    clientToken: clientTokenSchema,
    persistentStorage: z
      .object({ sizeInGiB: z.number().int().min(0).max(64).optional() })
      .describe("Persistent storage configuration."),
  },
  ListDevEnvironments: {
    filters: z.array(filterSchema).max(10).optional(),
    nextToken: nextTokenSchema,
    maxResults: maxResultsSchema(50),
  },
  UpdateDevEnvironment: {
    alias: z.string().min(0).max(128).optional(),
    ides: idesSchema,
    instanceType: instanceTypeSchema.optional(),
    inactivityTimeoutMinutes: inactivitySchema,
    clientToken: clientTokenSchema,
  },
  ListDevEnvironmentSessions: { ...paginationFields, maxResults: maxResultsSchema(200) },
  StartDevEnvironment: {
    ides: idesSchema,
    instanceType: instanceTypeSchema.optional(),
    inactivityTimeoutMinutes: inactivitySchema,
  },
  StartDevEnvironmentSession: {
    sessionConfiguration: z
      .object({
        sessionType: z.enum(["SSM", "SSH"]).describe("The type of the session."),
        executeCommandSessionConfiguration: z
          .object({
            command: z.string().min(1).max(255).describe("The command to run."),
            arguments: z.array(z.string().min(1).max(255)).max(64).optional(),
          })
          .optional(),
      })
      .describe("Information about the configuration of a Dev Environment session."),
  },
  CreateSourceRepository: { description: z.string().min(1).max(255).optional() },
  CreateSourceRepositoryBranch: {
    headCommitId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[0-9a-zA-Z]+$/)
      .optional()
      .describe("The commit ID from which to create the new branch."),
  },
  ListSourceRepositories: { ...paginationFields, maxResults: maxResultsSchema(200) },
  ListSourceRepositoryBranches: { ...paginationFields, maxResults: maxResultsSchema(50) },
  ListEventLogs: {
    startTime: timestampSchema.describe("Start of the time range to retrieve events from."),
    endTime: timestampSchema.describe("End of the time range to retrieve events from."),
    eventName: z
      .string()
      .max(256)
      .regex(/^[a-zA-Z0-9][\w.:-]*$/)
      .optional()
      .describe("The name of the event."),
    ...paginationFields,
    maxResults: maxResultsSchema(250),
  },
};

/**
 * Path parameter schemas that differ from the placeholder default, keyed by
 * operation id and then by placeholder name.
 */
export const OPERATION_PATH_OVERRIDES: Readonly<
  Record<string, Readonly<Record<string, z.ZodTypeAny>>>
> = {
  DeleteAccessToken: { id: accessTokenIdSchema },
  DeleteProject: { name: projectNameSchema },
  GetProject: { name: projectNameSchema },
  UpdateProject: { name: projectNameSchema },
  DeleteSpace: { name: spaceNameSchema },
  GetSpace: { name: spaceNameSchema },
  UpdateSpace: { name: spaceNameSchema },
  CreateSourceRepository: { name: repositoryNameSchema },
  DeleteSourceRepository: { name: repositoryNameSchema },
  GetSourceRepository: { name: repositoryNameSchema },
  CreateSourceRepositoryBranch: { name: branchNameSchema },
};
