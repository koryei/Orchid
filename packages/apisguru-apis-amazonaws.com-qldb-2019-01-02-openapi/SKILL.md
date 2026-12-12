---
name: apisguru-apis-amazonaws-com-qldb-2019-01-02-openapi
description: Call the Amazon QLDB API (version 2019-01-02, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-qldb-2019-01-02-openapi. Use when a task mentions Amazon QLDB or operations such as DescribeJournalKinesisStream, CancelJournalKinesisStream, ListLedgers.
---

# Amazon QLDB

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon QLDB API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-qldb-2019-01-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-qldb-2019-01-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://qldb.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (20)

- `DescribeJournalKinesisStream` — `GET /ledgers/{name}/journal-kinesis-streams/{streamId}`: Returns detailed information about a given Amazon QLDB journal stream.
- `CancelJournalKinesisStream` — `DELETE /ledgers/{name}/journal-kinesis-streams/{streamId}`: Ends a given Amazon QLDB journal stream.
- `ListLedgers` — `GET /ledgers`: Returns all ledgers that are associated with the current Amazon Web Services account and Region.
- `CreateLedger` — `POST /ledgers`: Creates a new ledger in your Amazon Web Services account in the current Region.
- `DescribeLedger` — `GET /ledgers/{name}`: Returns information about a ledger, including its state, permissions mode, encryption at rest…
- `DeleteLedger` — `DELETE /ledgers/{name}`: Deletes a ledger and all of its contents.
- `UpdateLedger` — `PATCH /ledgers/{name}`: Updates properties on a ledger.
- `DescribeJournalS3Export` — `GET /ledgers/{name}/journal-s3-exports/{exportId}`: Returns information about a journal export job, including the ledger name, export ID, creation…
- `ListJournalS3ExportsForLedger` — `GET /ledgers/{name}/journal-s3-exports`: Returns all journal export jobs for a specified ledger.
- `ExportJournalToS3` — `POST /ledgers/{name}/journal-s3-exports`: Exports journal contents within a date and time range from a ledger into a specified Amazon Simple…
- `GetBlock` — `POST /ledgers/{name}/block`: Returns a block object at a specified address in a journal.
- `GetDigest` — `POST /ledgers/{name}/digest`: Returns the digest of a ledger at the latest committed block in the journal.
- `GetRevision` — `POST /ledgers/{name}/revision`: Returns a revision data object for a specified document ID and block address.
- `ListJournalKinesisStreamsForLedger` — `GET /ledgers/{name}/journal-kinesis-streams`: Returns all Amazon QLDB journal streams for a given ledger.
- `StreamJournalToKinesis` — `POST /ledgers/{name}/journal-kinesis-streams`: Creates a journal stream for a given Amazon QLDB ledger.
- `ListJournalS3Exports` — `GET /journal-s3-exports`: Returns all journal export jobs for all ledgers that are associated with the current Amazon Web…
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Returns all tags for a specified Amazon QLDB resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds one or more tags to a specified Amazon QLDB resource.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes one or more tags from a specified Amazon QLDB resource.
- `UpdateLedgerPermissionsMode` — `PATCH /ledgers/{name}/permissions-mode`: Updates the permissions mode of a ledger.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-qldb-2019-01-02-openapi/`.
