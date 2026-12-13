---
name: apisguru-apis-amazonaws-com-ec2-instance-connect-2018-04-0-72086
description: Call the AWS EC2 Instance Connect API (version 2018-04-02, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ec2-instance-connect-2018-04-02-openapi. Use when a task mentions AWS EC2 Instance Connect or operations such as SendSSHPublicKey, SendSerialConsoleSSHPublicKey.
---

# AWS EC2 Instance Connect

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS EC2 Instance Connect API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ec2-instance-connect-2018-04-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ec2-instance-connect-2018-04-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ec2-instance-connect.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (2)

- `SendSSHPublicKey` — `POST /#X-Amz-Target=AWSEC2InstanceConnectService.SendSSHPublicKey`: Pushes an SSH public key to the specified EC2 instance for use by the specified user.
- `SendSerialConsoleSSHPublicKey` — `POST /#X-Amz-Target=AWSEC2InstanceConnectService.SendSerialConsoleSSHPublicKey`: Pushes an SSH public key to the specified EC2 instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ec2-instance-connect-2018-04-02-openapi/`.
