---
name: apisguru-apis-azure-com-labservices-ml-2018-10-15-swagger
description: Call the ManagedLabsClient API (version 2018-10-15, 55 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-labservices-ml-2018-10-15-swagger. Use when a task mentions ManagedLabsClient or operations such as ProviderOperationsList, GlobalUsersGetEnvironment, GlobalUsersGetOperationBatchStatus.
---

# ManagedLabsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ManagedLabsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-labservices-ml-2018-10-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-labservices-ml-2018-10-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 55 shown)

- `ProviderOperationsList` — `GET /providers/Microsoft.LabServices/operations`: Result of the request to list REST API operations
- `GlobalUsersGetEnvironment` — `POST /providers/Microsoft.LabServices/users/{userName}/getEnvironment`: Gets the virtual machine details
- `GlobalUsersGetOperationBatchStatus` — `POST /providers/Microsoft.LabServices/users/{userName}/getOperationBatchStatus`: Get batch operation status
- `GlobalUsersGetOperationStatus` — `POST /providers/Microsoft.LabServices/users/{userName}/getOperationStatus`: Gets the status of long running operation
- `GlobalUsersGetPersonalPreferences` — `POST /providers/Microsoft.LabServices/users/{userName}/getPersonalPreferences`: Get personal preferences for a user
- `GlobalUsersListEnvironments` — `POST /providers/Microsoft.LabServices/users/{userName}/listEnvironments`: List Environments for the user
- `GlobalUsersListLabs` — `POST /providers/Microsoft.LabServices/users/{userName}/listLabs`: List labs for the user.
- `GlobalUsersRegister` — `POST /providers/Microsoft.LabServices/users/{userName}/register`: Register a user to a managed lab
- `GlobalUsersResetPassword` — `POST /providers/Microsoft.LabServices/users/{userName}/resetPassword`: Resets the user password on an environment This operation can take a while to complete
- `GlobalUsersStartEnvironment` — `POST /providers/Microsoft.LabServices/users/{userName}/startEnvironment`: Starts an environment by starting all resources inside the environment.
- `GlobalUsersStopEnvironment` — `POST /providers/Microsoft.LabServices/users/{userName}/stopEnvironment`: Stops an environment by stopping all resources inside the environment This operation can take a…
- `LabAccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts`: List lab accounts in a subscription.
- `OperationsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.LabServices/locations/{locationName}/operations/{operationName}`: Get operation
- `LabAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts`: List lab accounts in a resource group.
- `LabAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}`: Get lab account
- `LabAccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}`: Create or replace an existing Lab Account.
- `LabAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}`: Delete lab account.
- `LabAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}`: Modify properties of lab accounts.
- `LabAccountsCreateLab` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/createLab`: Create a lab in a lab account.
- `GalleryImagesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages`: List gallery images in a given lab account.
- `GalleryImagesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages/{galleryImageName}`: Get gallery image
- `GalleryImagesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages/{galleryImageName}`: Create or replace an existing Gallery Image.
- `GalleryImagesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages/{galleryImageName}`: Delete gallery image.
- `GalleryImagesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/galleryimages/{galleryImageName}`: Modify properties of gallery images.
- `LabAccountsGetRegionalAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}/getRegionalAvailability`: Get regional availability information for each size category configured under a lab account

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-labservices-ml-2018-10-15-swagger/`.
