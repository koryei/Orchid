---
name: apisguru-apis-lumminary-com-1-0-swagger
description: Call the Lumminary API API (version 1.0, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-lumminary.com-1.0-swagger. Use when a task mentions Lumminary API or operations such as postjwtauth, getclientgene, getclientsnpgroup.
---

# Lumminary API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Lumminary API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-lumminary.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-lumminary.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.lumminary.com/v1`.
4. Authentication: API key (`Bearer`).

## Operations (17)

- `postjwtauth` — `POST /auth/jwt`: General-purpose authentication
- `getclientgene` — `GET /clients/{clientId}/datasets/{datasetId}/genes/{geneSymbol}`: Get gene by symbol
- `getclientsnpgroup` — `GET /clients/{clientId}/datasets/{datasetId}/snps/`
- `postclientsnpgroup` — `POST /clients/{clientId}/datasets/{datasetId}/snps/`: Get a large group of SNPs
- `getclientsnp` — `GET /clients/{clientId}/datasets/{datasetId}/snps/{snpId}`: Get SNP information
- `getproduct` — `GET /products/{productId}`: Get product details
- `getauthorizationsqueue` — `GET /products/{productId}/authorizations`
- `getproductauthorization` — `GET /products/{productId}/authorizations/{authorizationId}`
- `postproductauthorization` — `POST /products/{productId}/authorizations/{authorizationId}`: Signal that processing is complete, without uploading any result
- `postauthorizationresultcredentials` — `POST /products/{productId}/authorizations/{authorizationId}/credentials`: Provide a result for the authorization
- `postauthorizationresultfile` — `POST /products/{productId}/authorizations/{authorizationId}/file`: Provide a file result to the authorization, e
- `postproductauthorizationunfulfillable` — `POST /products/{productId}/authorizations/{authorizationId}/unfulfillable`: Catch-all Authorization state, for authorizations that passed all verifications and should reach…
- `getgene` — `GET /reference/genes/databases/{databaseName}/accessions/{accession}`: Generic gene information
- `getreferencegenomesgroup` — `GET /reference/genomes/`: Reference genome builds
- `getreferencegenome` — `GET /reference/genomes/{genomeBuildAccession}/chromosomes`: Reference genome metadata
- `getreferencechromosome` — `GET /reference/genomes/{genomeBuildAccession}/chromosomes/{chromosomeAccession}`: Sequence for a region of the reference genome
- `getreferencesnp` — `GET /reference/snps/{snpAccession}`: Reference SNP data

## Verify

Run `bun test` inside `packages/apisguru-apis-lumminary.com-1.0-swagger/`.
