---
name: apisguru-apis-amazonaws-com-secretsmanager-2017-10-17-openapi
description: Call the AWS Secrets Manager API (version 2017-10-17, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-secretsmanager-2017-10-17-openapi. Use when a task mentions AWS Secrets Manager or operations such as CancelRotateSecret, CreateSecret, DeleteResourcePolicy.
---

# AWS Secrets Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Secrets Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-secretsmanager-2017-10-17-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-secretsmanager-2017-10-17-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://secretsmanager.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (22)

- `CancelRotateSecret` — `POST /#X-Amz-Target=secretsmanager.CancelRotateSecret`: Turns off automatic rotation, and if a rotation is currently in progress, cancels the rotation.
- `CreateSecret` — `POST /#X-Amz-Target=secretsmanager.CreateSecret`: Creates a new secret.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=secretsmanager.DeleteResourcePolicy`: Deletes the resource-based permission policy attached to the secret.
- `DeleteSecret` — `POST /#X-Amz-Target=secretsmanager.DeleteSecret`: Deletes a secret and all of its versions.
- `DescribeSecret` — `POST /#X-Amz-Target=secretsmanager.DescribeSecret`: Retrieves the details of a secret.
- `GetRandomPassword` — `POST /#X-Amz-Target=secretsmanager.GetRandomPassword`: Generates a random password.
- `GetResourcePolicy` — `POST /#X-Amz-Target=secretsmanager.GetResourcePolicy`: Retrieves the JSON text of the resource-based policy document attached to the secret.
- `GetSecretValue` — `POST /#X-Amz-Target=secretsmanager.GetSecretValue`: Retrieves the contents of the encrypted fields SecretString or SecretBinary from the specified…
- `ListSecretVersionIds` — `POST /#X-Amz-Target=secretsmanager.ListSecretVersionIds`: Lists the versions of a secret.
- `ListSecrets` — `POST /#X-Amz-Target=secretsmanager.ListSecrets`: Lists the secrets that are stored by Secrets Manager in the Amazon Web Services account, not…
- `PutResourcePolicy` — `POST /#X-Amz-Target=secretsmanager.PutResourcePolicy`: Attaches a resource-based permission policy to a secret.
- `PutSecretValue` — `POST /#X-Amz-Target=secretsmanager.PutSecretValue`: Creates a new version with a new encrypted secret value and attaches it to the secret.
- `RemoveRegionsFromReplication` — `POST /#X-Amz-Target=secretsmanager.RemoveRegionsFromReplication`: For a secret that is replicated to other Regions, deletes the secret replicas from the Regions you…
- `ReplicateSecretToRegions` — `POST /#X-Amz-Target=secretsmanager.ReplicateSecretToRegions`: Replicates the secret to a new Regions.
- `RestoreSecret` — `POST /#X-Amz-Target=secretsmanager.RestoreSecret`: Cancels the scheduled deletion of a secret by removing the DeletedDate time stamp.
- `RotateSecret` — `POST /#X-Amz-Target=secretsmanager.RotateSecret`: Configures and starts the asynchronous process of rotating the secret.
- `StopReplicationToReplica` — `POST /#X-Amz-Target=secretsmanager.StopReplicationToReplica`: Removes the link between the replica secret and the primary secret and promotes the replica to a…
- `TagResource` — `POST /#X-Amz-Target=secretsmanager.TagResource`: Attaches tags to a secret.
- `UntagResource` — `POST /#X-Amz-Target=secretsmanager.UntagResource`: Removes specific tags from a secret.
- `UpdateSecret` — `POST /#X-Amz-Target=secretsmanager.UpdateSecret`: Modifies the details of a secret, including metadata and the secret value.
- `UpdateSecretVersionStage` — `POST /#X-Amz-Target=secretsmanager.UpdateSecretVersionStage`: Modifies the staging labels attached to a version of a secret.
- `ValidateResourcePolicy` — `POST /#X-Amz-Target=secretsmanager.ValidateResourcePolicy`: Validates that a resource policy does not grant a wide range of principals access to your secret.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-secretsmanager-2017-10-17-openapi/`.
