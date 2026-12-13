---
name: apisguru-apis-amazonaws-com-textract-2018-06-27-openapi
description: Call the Amazon Textract API (version 2018-06-27, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-textract-2018-06-27-openapi. Use when a task mentions Amazon Textract or operations such as AnalyzeDocument, AnalyzeExpense, AnalyzeID.
---

# Amazon Textract

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Textract API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-textract-2018-06-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-textract-2018-06-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://textract.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `AnalyzeDocument` — `POST /#X-Amz-Target=Textract.AnalyzeDocument`: Analyzes an input document for relationships between detected items.
- `AnalyzeExpense` — `POST /#X-Amz-Target=Textract.AnalyzeExpense`: AnalyzeExpense synchronously analyzes an input document for financially related relationships…
- `AnalyzeID` — `POST /#X-Amz-Target=Textract.AnalyzeID`: Analyzes identity documents for relevant information.
- `DetectDocumentText` — `POST /#X-Amz-Target=Textract.DetectDocumentText`: Detects text in the input document.
- `GetDocumentAnalysis` — `POST /#X-Amz-Target=Textract.GetDocumentAnalysis`: Gets the results for an Amazon Textract asynchronous operation that analyzes text in a document.
- `GetDocumentTextDetection` — `POST /#X-Amz-Target=Textract.GetDocumentTextDetection`: Gets the results for an Amazon Textract asynchronous operation that detects text in a document.
- `GetExpenseAnalysis` — `POST /#X-Amz-Target=Textract.GetExpenseAnalysis`: Gets the results for an Amazon Textract asynchronous operation that analyzes invoices and receipts.
- `GetLendingAnalysis` — `POST /#X-Amz-Target=Textract.GetLendingAnalysis`: Gets the results for an Amazon Textract asynchronous operation that analyzes text in a lending…
- `GetLendingAnalysisSummary` — `POST /#X-Amz-Target=Textract.GetLendingAnalysisSummary`: Gets summarized results for the StartLendingAnalysis operation, which analyzes text in a lending…
- `StartDocumentAnalysis` — `POST /#X-Amz-Target=Textract.StartDocumentAnalysis`: Starts the asynchronous analysis of an input document for relationships between detected items…
- `StartDocumentTextDetection` — `POST /#X-Amz-Target=Textract.StartDocumentTextDetection`: Starts the asynchronous detection of text in a document.
- `StartExpenseAnalysis` — `POST /#X-Amz-Target=Textract.StartExpenseAnalysis`: Starts the asynchronous analysis of invoices or receipts for data like contact information, items…
- `StartLendingAnalysis` — `POST /#X-Amz-Target=Textract.StartLendingAnalysis`: Starts the classification and analysis of an input document.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-textract-2018-06-27-openapi/`.
