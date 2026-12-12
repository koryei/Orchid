---
name: apisguru-apis-monarchinitiative-org-1-1-14-openapi
description: Call the BioLink API API (version 1.1.14, 168 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-monarchinitiative.org-1.1.14-openapi. Use when a task mentions BioLink API or operations such as getassociationsbetween, getassociationbysubjectcategorysearch, getassociationbysubjectandobjectcategorysearch.
---

# BioLink API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BioLink API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-monarchinitiative.org-1.1.14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-monarchinitiative.org-1.1.14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 168 shown)

- `getassociationsbetween` — `GET /association/between/{subject}/{object}`: Returns associations connecting two entities
- `getassociationbysubjectcategorysearch` — `GET /association/find/{subject_category}`: Returns list of matching associations for a given subject category
- `getassociationbysubjectandobjectcategorysearch` — `GET /association/find/{subject_category}/{object_category}`: Returns list of matching associations between a given subject and object category
- `getassociationsfrom` — `GET /association/from/{subject}`: Returns list of matching associations starting from a given subject (source)
- `getassociationsto` — `GET /association/to/{object}`: Returns list of matching associations pointing to a given object (target)
- `getassociationbysubjectandassoctype` — `GET /association/type/{association_type}`: Returns list of matching associations of a given type
- `getassociationobject` — `GET /association/{id}`: Returns the association with a given identifier
- `getanatomygeneassociations` — `GET /bioentity/anatomy/{id}/genes`: Returns genes associated with a given anatomy
- `getanatomygenebytaxonassociations` — `GET /bioentity/anatomy/{id}/genes/{taxid}`: Returns gene IDs for all genes associated with a given anatomy, filtered by taxon
- `getcasediseaseassociations` — `GET /bioentity/case/{id}/diseases`: Returns diseases associated with a case
- `getcasegenotypeassociations` — `GET /bioentity/case/{id}/genotypes`: Returns genotypes associated with a case
- `getcasemodelassociations` — `GET /bioentity/case/{id}/models`: Returns models associated with a case
- `getcasephenotypeassociations` — `GET /bioentity/case/{id}/phenotypes`: Returns phenotypes associated with a case
- `getcasevariantassociations` — `GET /bioentity/case/{id}/variants`: Returns variants associated with a case
- `getdiseasecaseassociations` — `GET /bioentity/disease/{id}/cases`: Returns cases associated with a disease
- `getdiseasegeneassociations` — `GET /bioentity/disease/{id}/genes`: Returns genes associated with a disease
- `getdiseasegenotypeassociations` — `GET /bioentity/disease/{id}/genotypes`: Returns genotypes associated with a disease
- `getdiseasemodelassociations` — `GET /bioentity/disease/{id}/models`: Returns associations to models of the disease
- `getdiseasemodeltaxonassociations` — `GET /bioentity/disease/{id}/models/{taxon}`: Returns associations to models of the disease constrained by taxon
- `getdiseasepathwayassociations` — `GET /bioentity/disease/{id}/pathways`: Returns pathways associated with a disease
- `getdiseasephenotypeassociations` — `GET /bioentity/disease/{id}/phenotypes`: Returns phenotypes associated with disease
- `getdiseasepublicationassociations` — `GET /bioentity/disease/{id}/publications`: Returns publications associated with a disease
- `getdiseasesubstanceassociations` — `GET /bioentity/disease/{id}/treatment`: Returns substances associated with a disease
- `getdiseasevariantassociations` — `GET /bioentity/disease/{id}/variants`: Returns variants associated with a disease
- `getfunctionassociations` — `GET /bioentity/function/{id}`: Returns annotations associated to a function term

## Verify

Run `bun test` inside `packages/apisguru-apis-monarchinitiative.org-1.1.14-openapi/`.
