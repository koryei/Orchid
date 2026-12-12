---
name: apisguru-apis-inpe-br-dados-abertos-1-0-swagger
description: Call the Dados Abertos - API API (version 1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-inpe.br-dados-abertos-1.0-swagger. Use when a task mentions Dados Abertos - API or operations such as getestadosauxiliarresource, getmunicipiosauxiliarresource, getpaisesauxiliarresource.
---

# Dados Abertos - API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dados Abertos - API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-inpe.br-dados-abertos-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-inpe.br-dados-abertos-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `getestadosauxiliarresource` — `GET /auxiliar/estados`: Endpoint para retorno dos dados de estados utilizados na filtragem de focos
- `getmunicipiosauxiliarresource` — `GET /auxiliar/municipios`: Endpoint para retorno dos dados de municípios utilizados na filtragem de focos
- `getpaisesauxiliarresource` — `GET /auxiliar/paises`: Endpoint para retorno dos dados de países utilizados na filtragem de focos
- `getsateliteauxiliarresource` — `GET /auxiliar/satelites`: Endpoint para retorno dos dados de satélites utilizados na filtragem de focos
- `getfocosresource` — `GET /focos/`: Endpoint para retorno dos dados de focos de calor
- `getfocoscountresource` — `GET /focos/count`: Endpoint para retorno da contagem dos focos de calor

## Verify

Run `bun test` inside `packages/apisguru-apis-inpe.br-dados-abertos-1.0-swagger/`.
