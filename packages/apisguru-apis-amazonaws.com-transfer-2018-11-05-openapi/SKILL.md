---
name: apisguru-apis-amazonaws-com-transfer-2018-11-05-openapi
description: Call the AWS Transfer Family API (version 2018-11-05, 59 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-transfer-2018-11-05-openapi. Use when a task mentions AWS Transfer Family or operations such as CreateAccess, CreateAgreement, CreateConnector.
---

# AWS Transfer Family

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Transfer Family API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-transfer-2018-11-05-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-transfer-2018-11-05-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://transfer.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 59 shown)

- `CreateAccess` — `POST /#X-Amz-Target=TransferService.CreateAccess`: Used by administrators to choose which groups in the directory should have access to upload and…
- `CreateAgreement` — `POST /#X-Amz-Target=TransferService.CreateAgreement`: Creates an agreement.
- `CreateConnector` — `POST /#X-Amz-Target=TransferService.CreateConnector`: Creates the connector, which captures the parameters for an outbound connection for the AS2 or…
- `CreateProfile` — `POST /#X-Amz-Target=TransferService.CreateProfile`: Creates the local or partner profile to use for AS2 transfers.
- `CreateServer` — `POST /#X-Amz-Target=TransferService.CreateServer`: Instantiates an auto-scaling virtual server based on the selected file transfer protocol in Amazon…
- `CreateUser` — `POST /#X-Amz-Target=TransferService.CreateUser`: Creates a user and associates them with an existing file transfer protocol-enabled server.
- `CreateWorkflow` — `POST /#X-Amz-Target=TransferService.CreateWorkflow`: Allows you to create a workflow with specified steps and step details the workflow invokes after…
- `DeleteAccess` — `POST /#X-Amz-Target=TransferService.DeleteAccess`: Allows you to delete the access specified in the ServerID and ExternalID parameters.
- `DeleteAgreement` — `POST /#X-Amz-Target=TransferService.DeleteAgreement`: Delete the agreement that's specified in the provided AgreementId .
- `DeleteCertificate` — `POST /#X-Amz-Target=TransferService.DeleteCertificate`: Deletes the certificate that's specified in the CertificateId parameter.
- `DeleteConnector` — `POST /#X-Amz-Target=TransferService.DeleteConnector`: Deletes the connector that's specified in the provided ConnectorId .
- `DeleteHostKey` — `POST /#X-Amz-Target=TransferService.DeleteHostKey`: Deletes the host key that's specified in the HostKeyId parameter.
- `DeleteProfile` — `POST /#X-Amz-Target=TransferService.DeleteProfile`: Deletes the profile that's specified in the ProfileId parameter.
- `DeleteServer` — `POST /#X-Amz-Target=TransferService.DeleteServer`: Deletes the file transfer protocol-enabled server that you specify.
- `DeleteSshPublicKey` — `POST /#X-Amz-Target=TransferService.DeleteSshPublicKey`: Deletes a user's Secure Shell (SSH) public key.
- `DeleteUser` — `POST /#X-Amz-Target=TransferService.DeleteUser`: Deletes the user belonging to a file transfer protocol-enabled server you specify.
- `DeleteWorkflow` — `POST /#X-Amz-Target=TransferService.DeleteWorkflow`: Deletes the specified workflow.
- `DescribeAccess` — `POST /#X-Amz-Target=TransferService.DescribeAccess`: Describes the access that is assigned to the specific file transfer protocol-enabled server, as…
- `DescribeAgreement` — `POST /#X-Amz-Target=TransferService.DescribeAgreement`: Describes the agreement that's identified by the AgreementId .
- `DescribeCertificate` — `POST /#X-Amz-Target=TransferService.DescribeCertificate`: Describes the certificate that's identified by the CertificateId .
- `DescribeConnector` — `POST /#X-Amz-Target=TransferService.DescribeConnector`: Describes the connector that's identified by the ConnectorId.
- `DescribeExecution` — `POST /#X-Amz-Target=TransferService.DescribeExecution`: You can use DescribeExecution to check the details of the execution of the specified workflow.
- `DescribeHostKey` — `POST /#X-Amz-Target=TransferService.DescribeHostKey`: Returns the details of the host key that's specified by the HostKeyId and ServerId .
- `DescribeProfile` — `POST /#X-Amz-Target=TransferService.DescribeProfile`: Returns the details of the profile that's specified by the ProfileId .
- `DescribeSecurityPolicy` — `POST /#X-Amz-Target=TransferService.DescribeSecurityPolicy`: Describes the security policy that is attached to your file transfer protocol-enabled server.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-transfer-2018-11-05-openapi/`.
