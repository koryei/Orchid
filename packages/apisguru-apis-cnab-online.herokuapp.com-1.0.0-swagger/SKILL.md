---
name: apisguru-apis-cnab-online-herokuapp-com-1-0-0-swagger
description: Call the Cnab Online API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cnab-online.herokuapp.com-1.0.0-swagger. Use when a task mentions Cnab Online or operations such as POST /file, GET /file/{fileId}, GET /file/{fileId}/lines.
---

# Cnab Online

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cnab Online API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cnab-online.herokuapp.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cnab-online.herokuapp.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cnab-online.herokuapp.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `POST /file`: Faz o upload de um arquivo
- `GET /file/{fileId}`: Retorna as informações básicas de um arquivo previamente processado
- `GET /file/{fileId}/lines`: Retorna todas as linhas e seus respectivos campos (de forma não processada, apenas indicando os…
- `GET /file/{fileId}/occurrences`: Retorna as informações de baixa de boletos e outros tipos de ocorrências

## Verify

Run `bun test` inside `packages/apisguru-apis-cnab-online.herokuapp.com-1.0.0-swagger/`.
