---
name: apisguru-apis-mcw-edu-1-1-openapi
description: Call the Rat Genome Database REST API API (version 1.1, 100 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mcw.edu-1.1-openapi. Use when a task mentions Rat Genome Database REST API or operations such as getAffectedGenomicModelsUsingGET, getAllelesForTaxonUsingGET, getExpressionForTaxonUsingGET.
---

# Rat Genome Database REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rat Genome Database REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mcw.edu-1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mcw.edu-1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//rest.rgd.mcw.edu/rgdws`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 100 shown)

- `getAffectedGenomicModelsUsingGET` — `GET /agr/affectedGenomicModels/{taxonId}`: Get affected genomic models (rat strains with gene alleles) submitted by RGD to AGR by taxonId
- `getAllelesForTaxonUsingGET` — `GET /agr/alleles/{taxonId}`: Get gene allele records submitted by RGD to AGR by taxonId
- `getExpressionForTaxonUsingGET` — `GET /agr/expression/{taxonId}`: Get expression annotations submitted by RGD to AGR by taxonId
- `getPhenotypesForTaxonUsingGET` — `GET /agr/phenotypes/{taxonId}`: Get phenotype annotations submitted by RGD to AGR by taxonId
- `getVariantsForTaxonUsingGET` — `GET /agr/variants/{taxonId}`: Get basic variant records submitted by RGD to AGR by taxonId
- `getGenesForLatestAssemblyUsingGET` — `GET /agr/{taxonId}`: Get gene records submitted by RGD to AGR by taxonId
- `getAnnotationsUsingPOST` — `POST /annotations/`: Return a list of genes annotated to an ontology term
- `getTermAccIdsUsingGET` — `GET /annotations/accId/{rgdId}`: Returns a list ontology term accession IDs annotated to an rgd object
- `getAnnotationCountByAccIdUsingGET` — `GET /annotations/count/{accId}/{includeChildren}`: Returns annotation count for ontology accession ID
- `getAnnotationCountByAccIdAndSpeciesUsingGET` — `GET /annotations/count/{accId}/{speciesTypeKey}/{includeChildren}`: Returns annotation count for ontology accession ID and speicies
- `getAnnotationCountByAccIdAndObjectTypeUsingGET` — `GET /annotations/count/{accId}/{speciesTypeKey}/{includeChildren}/{objectType}`: Returns annotation count for ontology accession ID and object type
- `getAnnotsByRefrerenceUsingGET` — `GET /annotations/reference/{refRgdId}`: Returns a list of annotations for a reference
- `getAnnotationsByRgdIdUsingGET` — `GET /annotations/rgdId/{rgdId}`: Returns a list of annotations by RGD ID
- `getAnnotationsByRgdIdAndOntologyUsingGET` — `GET /annotations/rgdId/{rgdId}/{ontologyPrefix}`: Returns a list of annotations by RGD ID and ontology prefix
- `getAnnotationsByAccIdAndRgdIdUsingGET` — `GET /annotations/{accId}/{rgdId}`: Returns a list of annotations by RGD ID and ontology term accession ID
- `getAnnotationsUsingGET` — `GET /annotations/{accId}/{speciesTypeKey}/{includeChildren}`: Returns a list annotations for an ontology term or a term and it's children
- `getEnrichmentDataUsingPOST` — `POST /enrichment/annotatedGenes`: Return a list of genes annotated to the term.Genes are rgdids separated by comma.Species type is…
- `getEnrichmentDataUsingPOST1` — `POST /enrichment/data`: Return a chart of ontology terms annotated to the genes.Genes are rgdids separated by…
- `getGenesByAffyIdUsingGET` — `GET /genes/affyId/{affyId}/{speciesTypeKey}`: Return a list of genes for an affymetrix ID
- `getGenesByAliasSymbolUsingGET` — `GET /genes/alias/{aliasSymbol}/{speciesTypeKey}`: Return a list of genes for an alias and species
- `getGeneAllelesUsingGET` — `GET /genes/allele/{rgdId}`: Return a list of gene alleles
- `getAnnotatedGenesUsingPOST` — `POST /genes/annotation`: Return a list of genes annotated to an ontology term
- `getAllAnnotatedGenesUsingGET` — `GET /genes/annotation/{accId}`: Return a list of genes annotated to an ontology term
- `getGenesAnnotatedUsingGET` — `GET /genes/annotation/{accId}/{speciesTypeKey}`: Return a list of genes annotated to an ontology term
- `getGenesByKeywordUsingGET` — `GET /genes/keyword/{keyword}/{speciesTypeKey}`: Return a list of genes by keyword and species type key

## Verify

Run `bun test` inside `packages/apisguru-apis-mcw.edu-1.1-openapi/`.
