import { z } from "zod";
import {
  ApiError,
  CodeStarClient,
  type AssociateTeamMemberResult,
  type CreateProjectResult,
  type CreateUserProfileResult,
  type DeleteProjectResult,
  type DeleteUserProfileResult,
  type DescribeProjectResult,
  type DescribeUserProfileResult,
  type DisassociateTeamMemberResult,
  type ListProjectsResult,
  type ListResourcesResult,
  type ListTagsForProjectResult,
  type ListTeamMembersResult,
  type ListUserProfilesResult,
  type TagProjectResult,
  type UntagProjectResult,
  type UpdateProjectResult,
  type UpdateTeamMemberResult,
  type UpdateUserProfileResult,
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

/** Semantic MCP server exposing every operation of AWS CodeStar. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-codestar-2017-04-19-openapi";
const SERVER_VERSION = "2017-04-19";

const projectIdSchema = z
  .string()
  .min(2)
  .max(15)
  .regex(/^[a-z][a-z0-9-]+$/)
  .describe("The ID of the AWS CodeStar project");

const userArnSchema = z
  .string()
  .min(32)
  .max(95)
  .describe("The Amazon Resource Name (ARN) of the IAM user");

const projectRoleSchema = z
  .enum(["Owner", "Viewer", "Contributor"])
  .describe("The AWS CodeStar project role assigned to the user");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Pagination token from a previous response");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one call");

const tagsSchema = z.record(z.string()).describe("Key/value tag map");
const tagKeysSchema = z.array(z.string()).min(1).describe("Tag keys to remove");

const clientRequestTokenSchema = z
  .string()
  .min(1)
  .max(256)
  .optional()
  .describe("Idempotency token that can be used to repeat the request");

const remoteAccessAllowedSchema = z
  .boolean()
  .optional()
  .describe("Whether the member may SSH into project resources");

const associateTeamMemberSchema = z
  .object({
    projectId: projectIdSchema,
    userArn: userArnSchema,
    projectRole: projectRoleSchema,
    clientRequestToken: clientRequestTokenSchema,
    remoteAccessAllowed: remoteAccessAllowedSchema,
  })
  .strict();

const s3LocationSchema = z
  .object({
    bucketName: z.string().min(3).max(63).optional().describe("Amazon S3 bucket name"),
    bucketKey: z.string().optional().describe("Amazon S3 object key"),
  })
  .strict();

const createProjectSchema = z
  .object({
    name: z.string().min(1).max(100).describe("Display name of the project"),
    id: projectIdSchema,
    description: z.string().max(1024).optional().describe("Description of the project"),
    clientRequestToken: clientRequestTokenSchema,
    sourceCode: z
      .array(
        z
          .object({
            source: z.object({ s3: s3LocationSchema }).strict(),
            destination: z
              .object({
                codeCommit: z.object({ name: z.string().min(1).max(100) }).strict().optional(),
                gitHub: z
                  .object({
                    name: z.string().min(1).max(100),
                    type: z.string().min(1),
                    owner: z.string().min(1).max(100),
                    privateRepository: z.boolean(),
                    issuesEnabled: z.boolean(),
                    token: z.string().min(1),
                    description: z.string().min(1).max(1000).optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict(),
          })
          .strict()
      )
      .optional()
      .describe("Source code to seed the new repository with"),
    toolchain: z
      .object({
        source: z.object({ s3: s3LocationSchema }).strict(),
        roleArn: z.string().min(1).max(1224).optional(),
        stackParameters: z.record(z.string()).optional(),
      })
      .strict()
      .optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const createUserProfileSchema = z
  .object({
    userArn: userArnSchema,
    displayName: z.string().min(1).max(64).describe("Friendly name shown in CodeStar"),
    emailAddress: z.string().min(3).max(128).describe("Email address shown in CodeStar"),
    sshPublicKey: z.string().max(16384).optional().describe("SSH public key of the user"),
  })
  .strict();

const deleteProjectSchema = z
  .object({
    id: projectIdSchema,
    clientRequestToken: clientRequestTokenSchema,
    deleteStack: z
      .boolean()
      .optional()
      .describe("Whether to delete the primary CloudFormation stack of the project"),
  })
  .strict();

const deleteUserProfileSchema = z.object({ userArn: userArnSchema }).strict();
const describeProjectSchema = z.object({ id: projectIdSchema }).strict();
const describeUserProfileSchema = z.object({ userArn: userArnSchema }).strict();

const disassociateTeamMemberSchema = z
  .object({ projectId: projectIdSchema, userArn: userArnSchema })
  .strict();

const listProjectsSchema = z
  .object({ nextToken: nextTokenSchema.optional(), maxResults: maxResultsSchema.optional() })
  .strict();

const listResourcesSchema = z
  .object({
    projectId: projectIdSchema,
    nextToken: nextTokenSchema.optional(),
    maxResults: maxResultsSchema.optional(),
  })
  .strict();

const listTagsForProjectSchema = z
  .object({
    id: projectIdSchema,
    nextToken: nextTokenSchema.optional(),
    maxResults: maxResultsSchema.optional(),
  })
  .strict();

const listTeamMembersSchema = z
  .object({
    projectId: projectIdSchema,
    nextToken: nextTokenSchema.optional(),
    maxResults: maxResultsSchema.optional(),
  })
  .strict();

const listUserProfilesSchema = z
  .object({ nextToken: nextTokenSchema.optional(), maxResults: maxResultsSchema.optional() })
  .strict();

const tagProjectSchema = z.object({ id: projectIdSchema, tags: tagsSchema }).strict();
const untagProjectSchema = z.object({ id: projectIdSchema, tags: tagKeysSchema }).strict();

const updateProjectSchema = z
  .object({
    id: projectIdSchema,
    name: z.string().min(1).max(100).optional().describe("New display name of the project"),
    description: z.string().max(1024).optional().describe("New description of the project"),
  })
  .strict();

const updateTeamMemberSchema = z
  .object({
    projectId: projectIdSchema,
    userArn: userArnSchema,
    projectRole: projectRoleSchema.optional(),
    remoteAccessAllowed: remoteAccessAllowedSchema,
  })
  .strict();

const updateUserProfileSchema = z
  .object({
    userArn: userArnSchema,
    displayName: z.string().min(1).max(64).optional().describe("Friendly name shown in CodeStar"),
    emailAddress: z.string().min(3).max(128).optional().describe("Email address shown in CodeStar"),
    sshPublicKey: z.string().max(16384).optional().describe("SSH public key of the user"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
export function createMcpTools(client: CodeStarClient): readonly McpTool[] {
  return [
    {
      name: "associate_team_member",
      description:
        "Add an IAM user to the team of a CodeStar project with a project role (POST AssociateTeamMember).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.AssociateTeamMember",
      operationId: "AssociateTeamMember",
      inputSchema: associateTeamMemberSchema,
      handler: (input) =>
        run(
          associateTeamMemberSchema,
          input,
          async (parsed): Promise<AssociateTeamMemberResult> => client.associateTeamMember(parsed)
        ),
    },
    {
      name: "create_project",
      description:
        "Create a CodeStar project with optional source code, toolchain template and tags (POST CreateProject).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.CreateProject",
      operationId: "CreateProject",
      inputSchema: createProjectSchema,
      handler: (input) =>
        run(
          createProjectSchema,
          input,
          async (parsed): Promise<CreateProjectResult> => client.createProject(parsed)
        ),
    },
    {
      name: "create_user_profile",
      description:
        "Create a CodeStar user profile with display name, email and optional SSH key (POST CreateUserProfile).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.CreateUserProfile",
      operationId: "CreateUserProfile",
      inputSchema: createUserProfileSchema,
      handler: (input) =>
        run(
          createUserProfileSchema,
          input,
          async (parsed): Promise<CreateUserProfileResult> => client.createUserProfile(parsed)
        ),
    },
    {
      name: "delete_project",
      description:
        "Delete a CodeStar project and optionally its CloudFormation stack (POST DeleteProject).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.DeleteProject",
      operationId: "DeleteProject",
      inputSchema: deleteProjectSchema,
      handler: (input) =>
        run(
          deleteProjectSchema,
          input,
          async (parsed): Promise<DeleteProjectResult> => client.deleteProject(parsed)
        ),
    },
    {
      name: "delete_user_profile",
      description: "Delete a CodeStar user profile (POST DeleteUserProfile).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.DeleteUserProfile",
      operationId: "DeleteUserProfile",
      inputSchema: deleteUserProfileSchema,
      handler: (input) =>
        run(
          deleteUserProfileSchema,
          input,
          async (parsed): Promise<DeleteUserProfileResult> => client.deleteUserProfile(parsed)
        ),
    },
    {
      name: "describe_project",
      description: "Describe a CodeStar project and its resources (POST DescribeProject).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.DescribeProject",
      operationId: "DescribeProject",
      inputSchema: describeProjectSchema,
      handler: (input) =>
        run(
          describeProjectSchema,
          input,
          async (parsed): Promise<DescribeProjectResult> => client.describeProject(parsed)
        ),
    },
    {
      name: "describe_user_profile",
      description: "Describe a CodeStar user profile (POST DescribeUserProfile).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.DescribeUserProfile",
      operationId: "DescribeUserProfile",
      inputSchema: describeUserProfileSchema,
      handler: (input) =>
        run(
          describeUserProfileSchema,
          input,
          async (parsed): Promise<DescribeUserProfileResult> => client.describeUserProfile(parsed)
        ),
    },
    {
      name: "disassociate_team_member",
      description:
        "Remove an IAM user from a CodeStar project team (POST DisassociateTeamMember).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.DisassociateTeamMember",
      operationId: "DisassociateTeamMember",
      inputSchema: disassociateTeamMemberSchema,
      handler: (input) =>
        run(
          disassociateTeamMemberSchema,
          input,
          async (parsed): Promise<DisassociateTeamMemberResult> =>
            client.disassociateTeamMember(parsed)
        ),
    },
    {
      name: "list_projects",
      description: "List all CodeStar projects in the account (POST ListProjects).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.ListProjects",
      operationId: "ListProjects",
      inputSchema: listProjectsSchema,
      handler: (input) =>
        run(
          listProjectsSchema,
          input,
          async (parsed): Promise<ListProjectsResult> => client.listProjects(parsed)
        ),
    },
    {
      name: "list_resources",
      description: "List the resources associated with a project (POST ListResources).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.ListResources",
      operationId: "ListResources",
      inputSchema: listResourcesSchema,
      handler: (input) =>
        run(
          listResourcesSchema,
          input,
          async (parsed): Promise<ListResourcesResult> => client.listResources(parsed)
        ),
    },
    {
      name: "list_tags_for_project",
      description: "List the tags of a project (POST ListTagsForProject).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.ListTagsForProject",
      operationId: "ListTagsForProject",
      inputSchema: listTagsForProjectSchema,
      handler: (input) =>
        run(
          listTagsForProjectSchema,
          input,
          async (parsed): Promise<ListTagsForProjectResult> => client.listTagsForProject(parsed)
        ),
    },
    {
      name: "list_team_members",
      description: "List the team members of a project (POST ListTeamMembers).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.ListTeamMembers",
      operationId: "ListTeamMembers",
      inputSchema: listTeamMembersSchema,
      handler: (input) =>
        run(
          listTeamMembersSchema,
          input,
          async (parsed): Promise<ListTeamMembersResult> => client.listTeamMembers(parsed)
        ),
    },
    {
      name: "list_user_profiles",
      description: "List all CodeStar user profiles (POST ListUserProfiles).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.ListUserProfiles",
      operationId: "ListUserProfiles",
      inputSchema: listUserProfilesSchema,
      handler: (input) =>
        run(
          listUserProfilesSchema,
          input,
          async (parsed): Promise<ListUserProfilesResult> => client.listUserProfiles(parsed)
        ),
    },
    {
      name: "tag_project",
      description: "Add tags to a project (POST TagProject).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.TagProject",
      operationId: "TagProject",
      inputSchema: tagProjectSchema,
      handler: (input) =>
        run(
          tagProjectSchema,
          input,
          async (parsed): Promise<TagProjectResult> => client.tagProject(parsed)
        ),
    },
    {
      name: "untag_project",
      description: "Remove tags from a project (POST UntagProject).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.UntagProject",
      operationId: "UntagProject",
      inputSchema: untagProjectSchema,
      handler: (input) =>
        run(
          untagProjectSchema,
          input,
          async (parsed): Promise<UntagProjectResult> => client.untagProject(parsed)
        ),
    },
    {
      name: "update_project",
      description: "Update the name or description of a project (POST UpdateProject).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.UpdateProject",
      operationId: "UpdateProject",
      inputSchema: updateProjectSchema,
      handler: (input) =>
        run(
          updateProjectSchema,
          input,
          async (parsed): Promise<UpdateProjectResult> => client.updateProject(parsed)
        ),
    },
    {
      name: "update_team_member",
      description:
        "Update the role or remote access of a project team member (POST UpdateTeamMember).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.UpdateTeamMember",
      operationId: "UpdateTeamMember",
      inputSchema: updateTeamMemberSchema,
      handler: (input) =>
        run(
          updateTeamMemberSchema,
          input,
          async (parsed): Promise<UpdateTeamMemberResult> => client.updateTeamMember(parsed)
        ),
    },
    {
      name: "update_user_profile",
      description:
        "Update the display name, email or SSH key of a user profile (POST UpdateUserProfile).",
      method: "POST",
      path: "/#X-Amz-Target=CodeStar_20170419.UpdateUserProfile",
      operationId: "UpdateUserProfile",
      inputSchema: updateUserProfileSchema,
      handler: (input) =>
        run(
          updateUserProfileSchema,
          input,
          async (parsed): Promise<UpdateUserProfileResult> => client.updateUserProfile(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CodeStarClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CodeStarClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CodeStarClient());
