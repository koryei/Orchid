---
name: apisguru-apis-amazonaws-com-codecommit-2015-04-13-openapi
description: Call the AWS CodeCommit API (version 2015-04-13, 77 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codecommit-2015-04-13-openapi. Use when a task mentions AWS CodeCommit or operations such as AssociateApprovalRuleTemplateWithRepository, BatchAssociateApprovalRuleTemplateWithRepositories, BatchDescribeMergeConflicts.
---

# AWS CodeCommit

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CodeCommit API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codecommit-2015-04-13-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codecommit-2015-04-13-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codecommit.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 77 shown)

- `AssociateApprovalRuleTemplateWithRepository` — `POST /#X-Amz-Target=CodeCommit_20150413.AssociateApprovalRuleTemplateWithRepository`: Creates an association between an approval rule template and a specified repository.
- `BatchAssociateApprovalRuleTemplateWithRepositories` — `POST /#X-Amz-Target=CodeCommit_20150413.BatchAssociateApprovalRuleTemplateWithRepositories`: Creates an association between an approval rule template and one or more specified repositories.
- `BatchDescribeMergeConflicts` — `POST /#X-Amz-Target=CodeCommit_20150413.BatchDescribeMergeConflicts`: Returns information about one or more merge conflicts in the attempted merge of two commit…
- `BatchDisassociateApprovalRuleTemplateFromRepositories` — `POST /#X-Amz-Target=CodeCommit_20150413.BatchDisassociateApprovalRuleTemplateFromRepositories`: Removes the association between an approval rule template and one or more specified repositories.
- `BatchGetCommits` — `POST /#X-Amz-Target=CodeCommit_20150413.BatchGetCommits`: Returns information about the contents of one or more commits in a repository.
- `BatchGetRepositories` — `POST /#X-Amz-Target=CodeCommit_20150413.BatchGetRepositories`: Returns information about one or more repositories.
- `CreateApprovalRuleTemplate` — `POST /#X-Amz-Target=CodeCommit_20150413.CreateApprovalRuleTemplate`: Creates a template for approval rules that can then be associated with one or more repositories in…
- `CreateBranch` — `POST /#X-Amz-Target=CodeCommit_20150413.CreateBranch`: Creates a branch in a repository and points the branch to a commit.
- `CreateCommit` — `POST /#X-Amz-Target=CodeCommit_20150413.CreateCommit`: Creates a commit for a repository on the tip of a specified branch.
- `CreatePullRequest` — `POST /#X-Amz-Target=CodeCommit_20150413.CreatePullRequest`: Creates a pull request in the specified repository.
- `CreatePullRequestApprovalRule` — `POST /#X-Amz-Target=CodeCommit_20150413.CreatePullRequestApprovalRule`: Creates an approval rule for a pull request.
- `CreateRepository` — `POST /#X-Amz-Target=CodeCommit_20150413.CreateRepository`: Creates a new, empty repository.
- `CreateUnreferencedMergeCommit` — `POST /#X-Amz-Target=CodeCommit_20150413.CreateUnreferencedMergeCommit`: Creates an unreferenced commit that represents the result of merging two branches using a…
- `DeleteApprovalRuleTemplate` — `POST /#X-Amz-Target=CodeCommit_20150413.DeleteApprovalRuleTemplate`: Deletes a specified approval rule template.
- `DeleteBranch` — `POST /#X-Amz-Target=CodeCommit_20150413.DeleteBranch`: Deletes a branch from a repository, unless that branch is the default branch for the repository.
- `DeleteCommentContent` — `POST /#X-Amz-Target=CodeCommit_20150413.DeleteCommentContent`: Deletes the content of a comment made on a change, file, or commit in a repository.
- `DeleteFile` — `POST /#X-Amz-Target=CodeCommit_20150413.DeleteFile`: Deletes a specified file from a specified branch.
- `DeletePullRequestApprovalRule` — `POST /#X-Amz-Target=CodeCommit_20150413.DeletePullRequestApprovalRule`: Deletes an approval rule from a specified pull request.
- `DeleteRepository` — `POST /#X-Amz-Target=CodeCommit_20150413.DeleteRepository`: Deletes a repository.
- `DescribeMergeConflicts` — `POST /#X-Amz-Target=CodeCommit_20150413.DescribeMergeConflicts`: Returns information about one or more merge conflicts in the attempted merge of two commit…
- `DescribePullRequestEvents` — `POST /#X-Amz-Target=CodeCommit_20150413.DescribePullRequestEvents`: Returns information about one or more pull request events.
- `DisassociateApprovalRuleTemplateFromRepository` — `POST /#X-Amz-Target=CodeCommit_20150413.DisassociateApprovalRuleTemplateFromRepository`: Removes the association between a template and a repository so that approval rules based on the…
- `EvaluatePullRequestApprovalRules` — `POST /#X-Amz-Target=CodeCommit_20150413.EvaluatePullRequestApprovalRules`: Evaluates whether a pull request has met all the conditions specified in its associated approval…
- `GetApprovalRuleTemplate` — `POST /#X-Amz-Target=CodeCommit_20150413.GetApprovalRuleTemplate`: Returns information about a specified approval rule template.
- `GetBlob` — `POST /#X-Amz-Target=CodeCommit_20150413.GetBlob`: Returns the base-64 encoded content of an individual blob in a repository.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codecommit-2015-04-13-openapi/`.
