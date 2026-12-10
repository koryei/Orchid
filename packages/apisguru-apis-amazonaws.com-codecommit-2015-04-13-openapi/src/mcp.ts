/**
 * Semantic MCP server for AWS CodeCommit (2015-04-13).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { CodeCommitClient, SERVICE_TARGET_PREFIX, type JsonObject } from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeCommitClient) => Promise<unknown>;
}

interface OperationDefinition {
  readonly description: string;
  readonly schema: z.ZodTypeAny;
  readonly run: (client: CodeCommitClient, input: JsonObject) => Promise<unknown>;
}

let sharedClient: CodeCommitClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeCommitClient {
  if (sharedClient === null) {
    sharedClient = new CodeCommitClient();
  }
  return sharedClient;
}

function num(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

const fileModeEnum = z.enum(["EXECUTABLE", "NORMAL", "SYMLINK"]);

const repositoryName = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[\w.-]+$/)
  .describe("Name of the CodeCommit repository.");
const branchName = z.string().min(1).max(256).describe("Name of a branch in the repository.");
const commitId = z.string().min(1).describe("Full commit ID (SHA) or a reference name.");
const commitSpecifier = z
  .string()
  .min(1)
  .describe("Branch, tag, HEAD or other fully qualified reference identifying a commit.");
const filePath = z.string().min(1).describe("Fully qualified path of a file in the repository.");
const folderPath = z.string().min(1).describe("Fully qualified path of a folder in the repository.");
const pullRequestId = z.string().min(1).describe("System-generated ID of a pull request.");
const revisionId = z.string().min(1).describe("System-generated revision ID of a pull request.");
const approvalRuleName = z.string().min(1).max(100).describe("Name of an approval rule.");
const approvalRuleContent = z
  .string()
  .min(1)
  .max(3000)
  .describe("Content of an approval rule: required approvals and approval pool.");
const approvalRuleTemplateName = z
  .string()
  .min(1)
  .max(100)
  .describe("Name of an approval rule template.");
const approvalRuleTemplateContent = z
  .string()
  .min(1)
  .max(3000)
  .describe("Content of the approval rule template applied to associated repositories.");
const nextToken = z.string().min(1).describe("Opaque pagination token from a previous call.");
const maxResults = z
  .number()
  .int()
  .positive()
  .describe("Non-zero limit on the number of returned results.");
const resourceArn = z.string().min(1).describe("Amazon Resource Name of a CodeCommit resource.");
const tagsMap = z
  .record(z.string(), z.string())
  .describe("Key-value pairs to apply as tags to the resource.");
const clientRequestToken = z
  .string()
  .min(1)
  .max(256)
  .describe("Client-generated idempotency token for the request.");
const conflictDetailLevel = z
  .enum(["FILE_LEVEL", "LINE_LEVEL"])
  .optional()
  .describe("Level of conflict detail; defaults to FILE_LEVEL.");
const conflictResolutionStrategy = z
  .enum(["NONE", "ACCEPT_SOURCE", "ACCEPT_DESTINATION", "AUTOMERGE"])
  .optional()
  .describe("Strategy used when resolving conflicts; defaults to NONE.");
const mergeOption = z
  .enum(["FAST_FORWARD_MERGE", "SQUASH_MERGE", "THREE_WAY_MERGE"])
  .describe("Merge strategy to use.");
const authorName = z.string().optional().describe("Name used as author and committer.");
const email = z.string().optional().describe("Email address recorded on the commit.");
const commitMessage = z.string().optional().describe("Commit message, up to 256 KB.");
const keepEmptyFolders = z
  .boolean()
  .optional()
  .describe("Whether to keep folders that the commit empties.");
const conflictResolution = z
  .object({
    replaceContents: z
      .array(
        z.object({
          filePath,
          replacementType: z.enum(["KEEP_BASE", "KEEP_SOURCE", "KEEP_DESTINATION", "USE_NEW_CONTENT"]),
          content: z.string().optional(),
          fileMode: fileModeEnum.optional(),
        })
      )
      .optional(),
    deleteFiles: z.array(z.object({ filePath })).optional(),
    setFileModes: z.array(z.object({ filePath, fileMode: fileModeEnum })).optional(),
  })
  .optional()
  .describe("Conflict resolution entries used when AUTOMERGE is requested.");
const commentLocation = z
  .object({
    filePath: filePath.optional(),
    filePosition: z.number().int().optional(),
    relativeFileVersion: z.enum(["BEFORE", "AFTER"]).optional(),
  })
  .optional()
  .describe("Location of the comment within the comparison.");
const repositoryTrigger = z.object({
  name: z.string().min(1),
  destinationArn: z.string().min(1),
  customData: z.string().optional(),
  branches: z.array(branchName).optional(),
  events: z.array(z.enum(["all", "updateReference", "createReference", "deleteReference"])).min(1),
});

const OPS: Record<string, OperationDefinition> = {
  AssociateApprovalRuleTemplateWithRepository: {
    description: "Associates an approval rule template with a repository so matching rules are created.",
    schema: z.object({ approvalRuleTemplateName, repositoryName }),
    run: (c, i) => c.associateApprovalRuleTemplateWithRepository(i),
  },
  BatchAssociateApprovalRuleTemplateWithRepositories: {
    description: "Associates an approval rule template with one or more repositories.",
    schema: z.object({ approvalRuleTemplateName, repositoryNames: z.array(repositoryName) }),
    run: (c, i) => c.batchAssociateApprovalRuleTemplateWithRepositories(i),
  },
  BatchDescribeMergeConflicts: {
    description: "Returns merge conflicts for the attempted merge of two commit specifiers.",
    schema: z.object({
      repositoryName,
      destinationCommitSpecifier: commitSpecifier,
      sourceCommitSpecifier: commitSpecifier,
      mergeOption,
      maxMergeHunks: maxResults.optional(),
      maxConflictFiles: maxResults.optional(),
      filePaths: z.array(filePath).optional(),
      conflictDetailLevel,
      conflictResolutionStrategy,
      nextToken: nextToken.optional(),
    }),
    run: (c, i) => c.batchDescribeMergeConflicts(i),
  },
  BatchDisassociateApprovalRuleTemplateFromRepositories: {
    description: "Removes the association between an approval rule template and one or more repositories.",
    schema: z.object({ approvalRuleTemplateName, repositoryNames: z.array(repositoryName) }),
    run: (c, i) => c.batchDisassociateApprovalRuleTemplateFromRepositories(i),
  },
  BatchGetCommits: {
    description: "Returns information about one or more commits in a repository.",
    schema: z.object({ commitIds: z.array(commitId).min(1), repositoryName }),
    run: (c, i) => c.batchGetCommits(i),
  },
  BatchGetRepositories: {
    description: "Returns information about one or more repositories.",
    schema: z.object({ repositoryNames: z.array(repositoryName) }),
    run: (c, i) => c.batchGetRepositories(i),
  },
  CreateApprovalRuleTemplate: {
    description: "Creates an approval rule template that can be associated with repositories.",
    schema: z.object({
      approvalRuleTemplateName,
      approvalRuleTemplateContent,
      approvalRuleTemplateDescription: z.string().max(1000).optional(),
    }),
    run: (c, i) => c.createApprovalRuleTemplate(i),
  },
  CreateBranch: {
    description: "Creates a branch in a repository and points it to a commit.",
    schema: z.object({ repositoryName, branchName, commitId }),
    run: (c, i) => c.createBranch(i),
  },
  CreateCommit: {
    description: "Creates a commit for a repository on the tip of a specified branch.",
    schema: z.object({
      repositoryName,
      branchName,
      parentCommitId: commitId.optional(),
      authorName,
      email,
      commitMessage,
      keepEmptyFolders,
      putFiles: z
        .array(
          z.object({
            filePath,
            fileMode: fileModeEnum.optional(),
            fileContent: z.string().optional(),
            sourceFile: z.object({ filePath, isMove: z.boolean().optional() }).optional(),
          })
        )
        .optional(),
      deleteFiles: z.array(z.object({ filePath })).optional(),
      setFileModes: z.array(z.object({ filePath, fileMode: fileModeEnum })).optional(),
    }),
    run: (c, i) => c.createCommit(i),
  },
  CreatePullRequest: {
    description: "Creates a pull request in a repository.",
    schema: z.object({
      title: z.string().min(1).max(150),
      description: z.string().max(10240).optional(),
      targets: z
        .array(
          z.object({
            repositoryName,
            sourceReference: z.string().min(1),
            destinationReference: z.string().min(1).optional(),
          })
        )
        .min(1),
      clientRequestToken: clientRequestToken.optional(),
    }),
    run: (c, i) => c.createPullRequest(i),
  },
  CreatePullRequestApprovalRule: {
    description: "Creates an approval rule for a pull request.",
    schema: z.object({ pullRequestId, approvalRuleName, approvalRuleContent }),
    run: (c, i) => c.createPullRequestApprovalRule(i),
  },
  CreateRepository: {
    description: "Creates a new, empty repository.",
    schema: z.object({
      repositoryName,
      repositoryDescription: z.string().max(1000).optional(),
      tags: tagsMap.optional(),
    }),
    run: (c, i) => c.createRepository(i),
  },
  CreateUnreferencedMergeCommit: {
    description: "Creates an unreferenced merge commit for two branches using a merge strategy.",
    schema: z.object({
      repositoryName,
      sourceCommitSpecifier: commitSpecifier,
      destinationCommitSpecifier: commitSpecifier,
      mergeOption,
      conflictDetailLevel,
      conflictResolutionStrategy,
      authorName,
      email,
      commitMessage,
      keepEmptyFolders,
      conflictResolution,
    }),
    run: (c, i) => c.createUnreferencedMergeCommit(i),
  },
  DeleteApprovalRuleTemplate: {
    description: "Deletes an approval rule template without removing existing pull request rules.",
    schema: z.object({ approvalRuleTemplateName }),
    run: (c, i) => c.deleteApprovalRuleTemplate(i),
  },
  DeleteBranch: {
    description: "Deletes a branch from a repository unless it is the default branch.",
    schema: z.object({ repositoryName, branchName }),
    run: (c, i) => c.deleteBranch(i),
  },
  DeleteCommentContent: {
    description: "Deletes the content of a comment on a change, file or commit.",
    schema: z.object({ commentId: z.string().min(1) }),
    run: (c, i) => c.deleteCommentContent(i),
  },
  DeleteFile: {
    description: "Deletes a file from a branch, creating a commit with the deletion.",
    schema: z.object({
      repositoryName,
      branchName,
      filePath,
      parentCommitId: commitId,
      keepEmptyFolders,
      commitMessage,
      name: z.string().optional(),
      email,
    }),
    run: (c, i) => c.deleteFile(i),
  },
  DeletePullRequestApprovalRule: {
    description: "Deletes an approval rule from an open pull request.",
    schema: z.object({ pullRequestId, approvalRuleName }),
    run: (c, i) => c.deletePullRequestApprovalRule(i),
  },
  DeleteRepository: {
    description: "Deletes a repository and all of its associated objects and metadata.",
    schema: z.object({ repositoryName }),
    run: (c, i) => c.deleteRepository(i),
  },
  DescribeMergeConflicts: {
    description: "Returns information about merge conflicts for a single file.",
    schema: z.object({
      repositoryName,
      destinationCommitSpecifier: commitSpecifier,
      sourceCommitSpecifier: commitSpecifier,
      mergeOption,
      filePath,
      maxMergeHunks: maxResults.optional(),
      conflictDetailLevel,
      conflictResolutionStrategy,
      nextToken: nextToken.optional(),
    }),
    run: (c, i) =>
      c.describeMergeConflicts(i, undefined, {
        maxMergeHunks: num(i.maxMergeHunks),
        nextToken: text(i.nextToken),
      }),
  },
  DescribePullRequestEvents: {
    description: "Returns information about one or more pull request events.",
    schema: z.object({
      pullRequestId,
      pullRequestEventType: z
        .enum([
          "PULL_REQUEST_CREATED",
          "PULL_REQUEST_STATUS_CHANGED",
          "PULL_REQUEST_SOURCE_REFERENCE_UPDATED",
          "PULL_REQUEST_MERGE_STATE_CHANGED",
          "PULL_REQUEST_APPROVAL_RULE_CREATED",
          "PULL_REQUEST_APPROVAL_RULE_UPDATED",
          "PULL_REQUEST_APPROVAL_RULE_DELETED",
          "PULL_REQUEST_APPROVAL_RULE_OVERRIDDEN",
          "PULL_REQUEST_APPROVAL_STATE_CHANGED",
        ])
        .optional(),
      actorArn: z.string().optional(),
      nextToken: nextToken.optional(),
      maxResults: maxResults.optional(),
    }),
    run: (c, i) =>
      c.describePullRequestEvents(i, undefined, {
        maxResults: num(i.maxResults),
        nextToken: text(i.nextToken),
      }),
  },
  DisassociateApprovalRuleTemplateFromRepository: {
    description: "Removes the association between an approval rule template and a repository.",
    schema: z.object({ approvalRuleTemplateName, repositoryName }),
    run: (c, i) => c.disassociateApprovalRuleTemplateFromRepository(i),
  },
  EvaluatePullRequestApprovalRules: {
    description: "Evaluates whether a pull request has met all of its approval rule conditions.",
    schema: z.object({ pullRequestId, revisionId }),
    run: (c, i) => c.evaluatePullRequestApprovalRules(i),
  },
  GetApprovalRuleTemplate: {
    description: "Returns information about an approval rule template.",
    schema: z.object({ approvalRuleTemplateName }),
    run: (c, i) => c.getApprovalRuleTemplate(i),
  },
  GetBlob: {
    description: "Returns the base-64 encoded content of an individual blob.",
    schema: z.object({
      repositoryName,
      blobId: z.string().min(1).describe("SHA-1 pointer of the blob."),
    }),
    run: (c, i) => c.getBlob(i),
  },
  GetBranch: {
    description: "Returns information about a repository branch, including its last commit ID.",
    schema: z.object({
      repositoryName: repositoryName.optional(),
      branchName: branchName.optional(),
    }),
    run: (c, i) => c.getBranch(i),
  },
  GetComment: {
    description: "Returns the content of a comment made on a change, file or commit.",
    schema: z.object({ commentId: z.string().min(1) }),
    run: (c, i) => c.getComment(i),
  },
  GetCommentReactions: {
    description: "Returns information about emoji reactions to a comment.",
    schema: z.object({
      commentId: z.string().min(1),
      reactionUserArn: z.string().optional(),
      nextToken: nextToken.optional(),
      maxResults: maxResults.optional(),
    }),
    run: (c, i) =>
      c.getCommentReactions(i, undefined, {
        maxResults: num(i.maxResults),
        nextToken: text(i.nextToken),
      }),
  },
  GetCommentsForComparedCommit: {
    description: "Returns comments made on the comparison between two commits.",
    schema: z.object({
      repositoryName,
      beforeCommitId: commitId.optional(),
      afterCommitId: commitId,
      nextToken: nextToken.optional(),
      maxResults: maxResults.optional(),
    }),
    run: (c, i) =>
      c.getCommentsForComparedCommit(i, undefined, {
        maxResults: num(i.maxResults),
        nextToken: text(i.nextToken),
      }),
  },
  GetCommentsForPullRequest: {
    description: "Returns comments made on a pull request.",
    schema: z.object({
      pullRequestId,
      repositoryName: repositoryName.optional(),
      beforeCommitId: commitId.optional(),
      afterCommitId: commitId.optional(),
      nextToken: nextToken.optional(),
      maxResults: maxResults.optional(),
    }),
    run: (c, i) =>
      c.getCommentsForPullRequest(i, undefined, {
        maxResults: num(i.maxResults),
        nextToken: text(i.nextToken),
      }),
  },
  GetCommit: {
    description: "Returns information about a commit, including message and committer.",
    schema: z.object({ repositoryName, commitId }),
    run: (c, i) => c.getCommit(i),
  },
  GetDifferences: {
    description: "Returns the differences in a valid commit specifier, optionally limited to a path.",
    schema: z.object({
      repositoryName,
      beforeCommitSpecifier: commitSpecifier.optional(),
      afterCommitSpecifier: commitSpecifier,
      beforePath: filePath.optional(),
      afterPath: filePath.optional(),
      MaxResults: maxResults.optional(),
      NextToken: nextToken.optional(),
    }),
    run: (c, i) =>
      c.getDifferences(i, undefined, {
        MaxResults: num(i.MaxResults),
        NextToken: text(i.NextToken),
      }),
  },
  GetFile: {
    description: "Returns the base-64 encoded contents of a file and its metadata.",
    schema: z.object({
      repositoryName,
      commitSpecifier: commitSpecifier.optional(),
      filePath,
    }),
    run: (c, i) => c.getFile(i),
  },
  GetFolder: {
    description: "Returns the contents of a specified folder in a repository.",
    schema: z.object({
      repositoryName,
      commitSpecifier: commitSpecifier.optional(),
      folderPath,
    }),
    run: (c, i) => c.getFolder(i),
  },
  GetMergeCommit: {
    description: "Returns information about a specified merge commit.",
    schema: z.object({
      repositoryName,
      sourceCommitSpecifier: commitSpecifier,
      destinationCommitSpecifier: commitSpecifier,
      conflictDetailLevel,
      conflictResolutionStrategy,
    }),
    run: (c, i) => c.getMergeCommit(i),
  },
  GetMergeConflicts: {
    description: "Returns information about merge conflicts between two commit specifiers.",
    schema: z.object({
      repositoryName,
      destinationCommitSpecifier: commitSpecifier,
      sourceCommitSpecifier: commitSpecifier,
      mergeOption,
      conflictDetailLevel,
      maxConflictFiles: maxResults.optional(),
      conflictResolutionStrategy,
      nextToken: nextToken.optional(),
    }),
    run: (c, i) =>
      c.getMergeConflicts(i, undefined, {
        maxConflictFiles: num(i.maxConflictFiles),
        nextToken: text(i.nextToken),
      }),
  },
  GetMergeOptions: {
    description: "Returns the merge options available for merging two branches.",
    schema: z.object({
      repositoryName,
      sourceCommitSpecifier: commitSpecifier,
      destinationCommitSpecifier: commitSpecifier,
      conflictDetailLevel,
      conflictResolutionStrategy,
    }),
    run: (c, i) => c.getMergeOptions(i),
  },
  GetPullRequest: {
    description: "Gets information about a pull request in a repository.",
    schema: z.object({ pullRequestId }),
    run: (c, i) => c.getPullRequest(i),
  },
  GetPullRequestApprovalStates: {
    description: "Gets information about the approval states for a pull request.",
    schema: z.object({ pullRequestId, revisionId }),
    run: (c, i) => c.getPullRequestApprovalStates(i),
  },
  GetPullRequestOverrideState: {
    description: "Returns whether approval rules have been overridden for a pull request.",
    schema: z.object({ pullRequestId, revisionId }),
    run: (c, i) => c.getPullRequestOverrideState(i),
  },
  GetRepository: {
    description: "Returns information about a repository.",
    schema: z.object({ repositoryName }),
    run: (c, i) => c.getRepository(i),
  },
  GetRepositoryTriggers: {
    description: "Gets information about triggers configured for a repository.",
    schema: z.object({ repositoryName }),
    run: (c, i) => c.getRepositoryTriggers(i),
  },
  ListApprovalRuleTemplates: {
    description: "Lists all approval rule templates in the AWS Region for the account.",
    schema: z.object({ nextToken: nextToken.optional(), maxResults: maxResults.optional() }),
    run: (c, i) =>
      c.listApprovalRuleTemplates(i, undefined, {
        maxResults: num(i.maxResults),
        nextToken: text(i.nextToken),
      }),
  },
  ListAssociatedApprovalRuleTemplatesForRepository: {
    description: "Lists all approval rule templates associated with a repository.",
    schema: z.object({
      repositoryName,
      nextToken: nextToken.optional(),
      maxResults: maxResults.optional(),
    }),
    run: (c, i) =>
      c.listAssociatedApprovalRuleTemplatesForRepository(i, undefined, {
        maxResults: num(i.maxResults),
        nextToken: text(i.nextToken),
      }),
  },
  ListBranches: {
    description: "Gets information about one or more branches in a repository.",
    schema: z.object({ repositoryName, nextToken: nextToken.optional() }),
    run: (c, i) => c.listBranches(i, undefined, { nextToken: text(i.nextToken) }),
  },
  ListPullRequests: {
    description: "Returns a list of pull requests for a repository, optionally refined.",
    schema: z.object({
      repositoryName,
      authorArn: z.string().optional(),
      pullRequestStatus: z.enum(["OPEN", "CLOSED"]).optional(),
      nextToken: nextToken.optional(),
      maxResults: maxResults.optional(),
    }),
    run: (c, i) =>
      c.listPullRequests(i, undefined, {
        maxResults: num(i.maxResults),
        nextToken: text(i.nextToken),
      }),
  },
  ListRepositories: {
    description: "Gets information about one or more repositories with optional sorting.",
    schema: z.object({
      nextToken: nextToken.optional(),
      sortBy: z.enum(["repositoryName", "lastModifiedDate"]).optional(),
      order: z.enum(["ascending", "descending"]).optional(),
    }),
    run: (c, i) => c.listRepositories(i, undefined, { nextToken: text(i.nextToken) }),
  },
  ListRepositoriesForApprovalRuleTemplate: {
    description: "Lists all repositories associated with an approval rule template.",
    schema: z.object({
      approvalRuleTemplateName,
      nextToken: nextToken.optional(),
      maxResults: maxResults.optional(),
    }),
    run: (c, i) =>
      c.listRepositoriesForApprovalRuleTemplate(i, undefined, {
        maxResults: num(i.maxResults),
        nextToken: text(i.nextToken),
      }),
  },
  ListTagsForResource: {
    description: "Gets information about AWS tags for a specified Amazon Resource Name.",
    schema: z.object({ resourceArn, nextToken: nextToken.optional() }),
    run: (c, i) => c.listTagsForResource(i),
  },
  MergeBranchesByFastForward: {
    description: "Merges two branches using the fast-forward merge strategy.",
    schema: z.object({
      repositoryName,
      sourceCommitSpecifier: commitSpecifier,
      destinationCommitSpecifier: commitSpecifier,
      targetBranch: branchName.optional(),
    }),
    run: (c, i) => c.mergeBranchesByFastForward(i),
  },
  MergeBranchesBySquash: {
    description: "Merges two branches using the squash merge strategy.",
    schema: z.object({
      repositoryName,
      sourceCommitSpecifier: commitSpecifier,
      destinationCommitSpecifier: commitSpecifier,
      targetBranch: branchName.optional(),
      conflictDetailLevel,
      conflictResolutionStrategy,
      authorName,
      email,
      commitMessage,
      keepEmptyFolders,
      conflictResolution,
    }),
    run: (c, i) => c.mergeBranchesBySquash(i),
  },
  MergeBranchesByThreeWay: {
    description: "Merges two branches using the three-way merge strategy.",
    schema: z.object({
      repositoryName,
      sourceCommitSpecifier: commitSpecifier,
      destinationCommitSpecifier: commitSpecifier,
      targetBranch: branchName.optional(),
      conflictDetailLevel,
      conflictResolutionStrategy,
      authorName,
      email,
      commitMessage,
      keepEmptyFolders,
      conflictResolution,
    }),
    run: (c, i) => c.mergeBranchesByThreeWay(i),
  },
  MergePullRequestByFastForward: {
    description: "Merges a pull request source into its destination using fast-forward.",
    schema: z.object({ pullRequestId, repositoryName, sourceCommitId: commitId.optional() }),
    run: (c, i) => c.mergePullRequestByFastForward(i),
  },
  MergePullRequestBySquash: {
    description: "Merges a pull request source into its destination using squash.",
    schema: z.object({
      pullRequestId,
      repositoryName,
      sourceCommitId: commitId.optional(),
      conflictDetailLevel,
      conflictResolutionStrategy,
      commitMessage,
      authorName,
      email,
      keepEmptyFolders,
      conflictResolution,
    }),
    run: (c, i) => c.mergePullRequestBySquash(i),
  },
  MergePullRequestByThreeWay: {
    description: "Merges a pull request source into its destination using three-way merge.",
    schema: z.object({
      pullRequestId,
      repositoryName,
      sourceCommitId: commitId.optional(),
      conflictDetailLevel,
      conflictResolutionStrategy,
      commitMessage,
      authorName,
      email,
      keepEmptyFolders,
      conflictResolution,
    }),
    run: (c, i) => c.mergePullRequestByThreeWay(i),
  },
  OverridePullRequestApprovalRules: {
    description: "Sets aside all approval rule requirements for a pull request.",
    schema: z.object({
      pullRequestId,
      revisionId,
      overrideStatus: z.enum(["OVERRIDE", "REVOKE"]),
    }),
    run: (c, i) => c.overridePullRequestApprovalRules(i),
  },
  PostCommentForComparedCommit: {
    description: "Posts a comment on the comparison between two commits.",
    schema: z.object({
      repositoryName,
      beforeCommitId: commitId.optional(),
      afterCommitId: commitId,
      location: commentLocation,
      content: z.string().min(1),
      clientRequestToken: clientRequestToken.optional(),
    }),
    run: (c, i) => c.postCommentForComparedCommit(i),
  },
  PostCommentForPullRequest: {
    description: "Posts a comment on a pull request.",
    schema: z.object({
      pullRequestId,
      repositoryName,
      beforeCommitId: commitId,
      afterCommitId: commitId,
      location: commentLocation,
      content: z.string().min(1),
      clientRequestToken: clientRequestToken.optional(),
    }),
    run: (c, i) => c.postCommentForPullRequest(i),
  },
  PostCommentReply: {
    description: "Posts a comment in reply to an existing comment.",
    schema: z.object({
      inReplyTo: z.string().min(1),
      clientRequestToken: clientRequestToken.optional(),
      content: z.string().min(1),
    }),
    run: (c, i) => c.postCommentReply(i),
  },
  PutCommentReaction: {
    description: "Adds or updates an emoji reaction to a comment for the calling user.",
    schema: z.object({ commentId: z.string().min(1), reactionValue: z.string() }),
    run: (c, i) => c.putCommentReaction(i),
  },
  PutFile: {
    description: "Adds or updates a file in a branch and generates a commit.",
    schema: z.object({
      repositoryName,
      branchName,
      fileContent: z.string().describe("Content of the file, in binary object format."),
      filePath,
      fileMode: fileModeEnum.optional(),
      parentCommitId: commitId.optional(),
      commitMessage,
      name: z.string().optional(),
      email,
    }),
    run: (c, i) => c.putFile(i),
  },
  PutRepositoryTriggers: {
    description: "Replaces all triggers for a repository.",
    schema: z.object({ repositoryName, triggers: z.array(repositoryTrigger) }),
    run: (c, i) => c.putRepositoryTriggers(i),
  },
  TagResource: {
    description: "Adds or updates tags for a resource in AWS CodeCommit.",
    schema: z.object({ resourceArn, tags: tagsMap }),
    run: (c, i) => c.tagResource(i),
  },
  TestRepositoryTriggers: {
    description: "Tests repository triggers by sending data to the trigger target.",
    schema: z.object({ repositoryName, triggers: z.array(repositoryTrigger) }),
    run: (c, i) => c.testRepositoryTriggers(i),
  },
  UntagResource: {
    description: "Removes tags for a resource in AWS CodeCommit.",
    schema: z.object({ resourceArn, tagKeys: z.array(z.string().min(1)).min(1) }),
    run: (c, i) => c.untagResource(i),
  },
  UpdateApprovalRuleTemplateContent: {
    description: "Updates the content of an approval rule template.",
    schema: z.object({
      approvalRuleTemplateName,
      newRuleContent: approvalRuleContent,
      existingRuleContentSha256: z.string().optional(),
    }),
    run: (c, i) => c.updateApprovalRuleTemplateContent(i),
  },
  UpdateApprovalRuleTemplateDescription: {
    description: "Updates the description of an approval rule template.",
    schema: z.object({
      approvalRuleTemplateName,
      approvalRuleTemplateDescription: z.string().max(1000),
    }),
    run: (c, i) => c.updateApprovalRuleTemplateDescription(i),
  },
  UpdateApprovalRuleTemplateName: {
    description: "Updates the name of an approval rule template.",
    schema: z.object({
      oldApprovalRuleTemplateName: approvalRuleTemplateName,
      newApprovalRuleTemplateName: approvalRuleTemplateName,
    }),
    run: (c, i) => c.updateApprovalRuleTemplateName(i),
  },
  UpdateComment: {
    description: "Replaces the contents of a comment.",
    schema: z.object({ commentId: z.string().min(1), content: z.string().min(1) }),
    run: (c, i) => c.updateComment(i),
  },
  UpdateDefaultBranch: {
    description: "Sets or changes the default branch name for a repository.",
    schema: z.object({ repositoryName, defaultBranchName: branchName }),
    run: (c, i) => c.updateDefaultBranch(i),
  },
  UpdatePullRequestApprovalRuleContent: {
    description: "Updates the structure of an approval rule created for a pull request.",
    schema: z.object({
      pullRequestId,
      approvalRuleName,
      existingRuleContentSha256: z.string().optional(),
      newRuleContent: approvalRuleContent,
    }),
    run: (c, i) => c.updatePullRequestApprovalRuleContent(i),
  },
  UpdatePullRequestApprovalState: {
    description: "Updates the state of a user's approval on a pull request.",
    schema: z.object({
      pullRequestId,
      revisionId,
      approvalState: z.enum(["APPROVE", "REVOKE"]),
    }),
    run: (c, i) => c.updatePullRequestApprovalState(i),
  },
  UpdatePullRequestDescription: {
    description: "Replaces the contents of the description of a pull request.",
    schema: z.object({ pullRequestId, description: z.string().max(10240) }),
    run: (c, i) => c.updatePullRequestDescription(i),
  },
  UpdatePullRequestStatus: {
    description: "Updates the status of a pull request.",
    schema: z.object({ pullRequestId, pullRequestStatus: z.enum(["OPEN", "CLOSED"]) }),
    run: (c, i) => c.updatePullRequestStatus(i),
  },
  UpdatePullRequestTitle: {
    description: "Replaces the title of a pull request.",
    schema: z.object({ pullRequestId, title: z.string().min(1).max(150) }),
    run: (c, i) => c.updatePullRequestTitle(i),
  },
  UpdateRepositoryDescription: {
    description: "Sets or changes the comment or description for a repository.",
    schema: z.object({
      repositoryName,
      repositoryDescription: z.string().max(1000).optional(),
    }),
    run: (c, i) => c.updateRepositoryDescription(i),
  },
  UpdateRepositoryName: {
    description: "Renames a repository.",
    schema: z.object({ oldName: repositoryName, newName: repositoryName }),
    run: (c, i) => c.updateRepositoryName(i),
  },
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = Object.entries(OPS).map(([name, definition]) => ({
  name,
  description: definition.description,
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`,
  inputSchema: definition.schema,
  handler: (input: unknown, client?: CodeCommitClient): Promise<unknown> => {
    const parsed = definition.schema.parse(input) as JsonObject;
    return definition.run(client ?? getSharedClient(), parsed);
  },
}));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CodeCommitClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
