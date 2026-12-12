---
name: apisguru-apis-visma-net-9-66-02-1023-openapi
description: Call the Visma Net API API (version 9.66.02.1023, 490 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-visma.net-9.66.02.1023-openapi. Use when a task mentions Visma Net API or operations such as GeneralLedgerTransactionsGetAll, KitSpecificationsGetAll, KitSpecificationsPost.
---

# Visma Net API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Visma Net API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-visma.net-9.66.02.1023-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-visma.net-9.66.02.1023-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/API`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 490 shown)

- `GeneralLedgerTransactionsGetAll` — `GET /controller/api/v1/GeneralLedgerTransactions`: Get a range of General Ledger Transactions - ScreenId=GL404000 Please use a page size lower or…
- `KitSpecificationsGetAll` — `GET /controller/api/v1/KitSpecifications`: Get a range of Kit Specifications - ScreenId = IN209500
- `KitSpecificationsPost` — `POST /controller/api/v1/KitSpecifications`: Creates a KitSpecification
- `KitSpecificationsGetBykitInventoryID` — `GET /controller/api/v1/KitSpecifications/{kitInventoryID}`: Get all revisions for a specific KitSpecification
- `KitSpecificationsGetBykitInventoryIDrevisionID` — `GET /controller/api/v1/KitSpecifications/{kitInventoryID}/{revisionID}`: Get a specific KitSpecification
- `KitSpecificationsPutBykitInventoryIDrevisionID` — `PUT /controller/api/v1/KitSpecifications/{kitInventoryID}/{revisionID}`: Updates a specific KitSpecification
- `PurchaseReceiptGetAllReceiptBasic` — `GET /controller/api/v1/PurchaseReceipt`: Get a range of Purchase Receipts - ScreenId=PO302000 Please use a page size lower or equal to the…
- `PurchaseReceiptPost` — `POST /controller/api/v1/PurchaseReceipt`: Create a Purchase Receipt
- `PurchaseReceiptGetPurchaseReceiptBasicByreceiptNumber` — `GET /controller/api/v1/PurchaseReceipt/{receiptNumber}`: Get a specific Purchase Receipt
- `PurchaseReceiptPutByreceiptNumber` — `PUT /controller/api/v1/PurchaseReceipt/{receiptNumber}`: Update a specific Purchase Receipt
- `PurchaseReceiptAddPurchaseOrdersByreceiptNumber` — `POST /controller/api/v1/PurchaseReceipt/{receiptNumber}/action/addpurchaseorder`: Add purchase orders to receipt
- `PurchaseReceiptAddPurchaseOrderLinesByreceiptNumber` — `POST /controller/api/v1/PurchaseReceipt/{receiptNumber}/action/addpurchaseorderlines`: Add purchase order lines to receipt
- `PurchaseReceiptReleaseInvoiceByreceiptNumber` — `POST /controller/api/v1/PurchaseReceipt/{receiptNumber}/action/release`: Release purchase receipt operation
- `PurchaseReceiptPrintPurchaseReceiptByreceiptNumber` — `GET /controller/api/v1/PurchaseReceipt/{receiptNumber}/print`: Get the print report of a Purchase Receipt
- `PurchaseReceiptBasicGetAllReceiptBasic` — `GET /controller/api/v1/PurchaseReceiptBasic`: Get a range with purchase receipts, ScreenId=PO302000 Please use a page size lower or equal to the…
- `PurchaseReceiptBasicPost` — `POST /controller/api/v1/PurchaseReceiptBasic`: Create a Purchase Receipt
- `PurchaseReceiptBasicGetPurchaseReceiptBasicByreceiptNumber` — `GET /controller/api/v1/PurchaseReceiptBasic/{receiptNumber}`: Get a specific Purchase Receipt
- `PurchaseReceiptBasicPutByreceiptNumber` — `PUT /controller/api/v1/PurchaseReceiptBasic/{receiptNumber}`: Update a specific Purchase Receipt
- `PurchaseReceiptBasicReleaseInvoiceByreceiptNumber` — `POST /controller/api/v1/PurchaseReceiptBasic/{receiptNumber}/action/release`: Release purchase receipt operation
- `AccountGetAll` — `GET /controller/api/v1/account`: Get a range of General ledger accounts - ScreenId=GL202500
- `AccountPost` — `POST /controller/api/v1/account`: Creates an account
- `AccountGetByaccountCd` — `GET /controller/api/v1/account/{accountCd}`: Get a specific Account - ScreenId=GL202500
- `AccountPutByaccountCd` — `PUT /controller/api/v1/account/{accountCd}`: Updates an account
- `AttachmentGetByattachmentId` — `GET /controller/api/v1/attachment/{attachmentId}`: Get latest revision of a specific Attachment
- `AttachmentPutByattachmentId` — `PUT /controller/api/v1/attachment/{attachmentId}`: Update a specific Attachment

## Verify

Run `bun test` inside `packages/apisguru-apis-visma.net-9.66.02.1023-openapi/`.
