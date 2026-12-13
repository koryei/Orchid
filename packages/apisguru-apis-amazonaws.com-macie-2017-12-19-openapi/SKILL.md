---
name: apisguru-apis-amazonaws-com-macie-2017-12-19-openapi
description: Call the Amazon Macie API (version 2017-12-19, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-macie-2017-12-19-openapi. Use when a task mentions Amazon Macie or operations such as AssociateMemberAccount, AssociateS3Resources, DisassociateMemberAccount.
---

# Amazon Macie

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Macie API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-macie-2017-12-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-macie-2017-12-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://macie.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (7)

- `AssociateMemberAccount` — `POST /#X-Amz-Target=MacieService.AssociateMemberAccount`: (Discontinued) Associates a specified Amazon Web Services account with Amazon Macie Classic as a…
- `AssociateS3Resources` — `POST /#X-Amz-Target=MacieService.AssociateS3Resources`: (Discontinued) Associates specified S3 resources with Amazon Macie Classic for monitoring and data…
- `DisassociateMemberAccount` — `POST /#X-Amz-Target=MacieService.DisassociateMemberAccount`: (Discontinued) Removes the specified member account from Amazon Macie Classic.
- `DisassociateS3Resources` — `POST /#X-Amz-Target=MacieService.DisassociateS3Resources`: (Discontinued) Removes specified S3 resources from being monitored by Amazon Macie Classic.
- `ListMemberAccounts` — `POST /#X-Amz-Target=MacieService.ListMemberAccounts`: (Discontinued) Lists all Amazon Macie Classic member accounts for the current Macie Classic…
- `ListS3Resources` — `POST /#X-Amz-Target=MacieService.ListS3Resources`: (Discontinued) Lists all the S3 resources associated with Amazon Macie Classic.
- `UpdateS3Resources` — `POST /#X-Amz-Target=MacieService.UpdateS3Resources`: (Discontinued) Updates the classification types for the specified S3 resources.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-macie-2017-12-19-openapi/`.
