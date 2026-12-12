---
name: apisguru-apis-amazonaws-com-budgets-2016-10-20-openapi
description: Call the AWS Budgets API (version 2016-10-20, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-budgets-2016-10-20-openapi. Use when a task mentions AWS Budgets or operations such as CreateBudget, CreateBudgetAction, CreateNotification.
---

# AWS Budgets

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Budgets API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-budgets-2016-10-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-budgets-2016-10-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://budgets.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (23)

- `CreateBudget` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.CreateBudget`: Creates a budget and, if included, notifications and subscribers.
- `CreateBudgetAction` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.CreateBudgetAction`: Creates a budget action.
- `CreateNotification` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.CreateNotification`: Creates a notification.
- `CreateSubscriber` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.CreateSubscriber`: Creates a subscriber.
- `DeleteBudget` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DeleteBudget`: Deletes a budget.
- `DeleteBudgetAction` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DeleteBudgetAction`: Deletes a budget action.
- `DeleteNotification` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DeleteNotification`: Deletes a notification.
- `DeleteSubscriber` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DeleteSubscriber`: Deletes a subscriber.
- `DescribeBudget` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudget`: Describes a budget.
- `DescribeBudgetAction` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudgetAction`: Describes a budget action detail.
- `DescribeBudgetActionHistories` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudgetActionHistories`: Describes a budget action history detail.
- `DescribeBudgetActionsForAccount` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudgetActionsForAccount`: Describes all of the budget actions for an account.
- `DescribeBudgetActionsForBudget` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudgetActionsForBudget`: Describes all of the budget actions for a budget.
- `DescribeBudgetNotificationsForAccount` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudgetNotificationsForAccount`: Lists the budget names and notifications that are associated with an account.
- `DescribeBudgetPerformanceHistory` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudgetPerformanceHistory`: Describes the history for DAILY , MONTHLY , and QUARTERLY budgets.
- `DescribeBudgets` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeBudgets`: Lists the budgets that are associated with an account.
- `DescribeNotificationsForBudget` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeNotificationsForBudget`: Lists the notifications that are associated with a budget.
- `DescribeSubscribersForNotification` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.DescribeSubscribersForNotification`: Lists the subscribers that are associated with a notification.
- `ExecuteBudgetAction` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.ExecuteBudgetAction`: Executes a budget action.
- `UpdateBudget` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.UpdateBudget`: Updates a budget.
- `UpdateBudgetAction` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.UpdateBudgetAction`: Updates a budget action.
- `UpdateNotification` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.UpdateNotification`: Updates a notification.
- `UpdateSubscriber` — `POST /#X-Amz-Target=AWSBudgetServiceGateway.UpdateSubscriber`: Updates a subscriber.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-budgets-2016-10-20-openapi/`.
