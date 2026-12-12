---
name: apisguru-apis-geodesystems-com-1-0-0-openapi
description: Call the geodesystems.com:443 API (version 1.0.0, 241 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-geodesystems.com-1.0.0-openapi. Use when a task mentions geodesystems.com:443 or operations such as mediatabularextractsheet, search2017boulderelectionexpenditures, searchany.
---

# geodesystems.com:443

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the geodesystems.com:443 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-geodesystems.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-geodesystems.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://geodesystems.com:443/`.
4. Authentication: HTTP Basic (`basic`).

## Operations (25 of 241 shown)

- `mediatabularextractsheet` — `GET /repository/entry/show`: API for Extract sheets
- `search2017boulderelectionexpenditures` — `GET /repository/search/type/2017_boulder_election_expenditures`: Search API for '2017 Boulder Election Expenditures' entry type
- `searchany` — `GET /repository/search/type/any`: Search API for 'Any file type' entry type
- `searchbeforeafter` — `GET /repository/search/type/beforeafter`: Search API for 'Before and After Images' entry type
- `searchbiblio` — `GET /repository/search/type/biblio`: Search API for 'Bibliographic Entry' entry type
- `searchbiodicom` — `GET /repository/search/type/bio_dicom`: Search API for 'DICOM File' entry type
- `searchbiodicomtest` — `GET /repository/search/type/bio_dicom_test`: Search API for 'DICOM Test File' entry type
- `searchbiofasta` — `GET /repository/search/type/bio_fasta`: Search API for 'FASTA File' entry type
- `searchbiofastq` — `GET /repository/search/type/bio_fastq`: Search API for 'FASTQ File' entry type
- `searchbiohmmerindex` — `GET /repository/search/type/bio_hmmer_index`: Search API for 'HMMER Index File' entry type
- `searchbioometiff` — `GET /repository/search/type/bio_ome_tiff`: Search API for 'OME TIFF File' entry type
- `searchbioontologyassay` — `GET /repository/search/type/bio_ontology_assay`: Search API for 'Assay' entry type
- `searchbioontologycohort` — `GET /repository/search/type/bio_ontology_cohort`: Search API for 'Cohort' entry type
- `searchbioontologyperson` — `GET /repository/search/type/bio_ontology_person`: Search API for 'Person' entry type
- `searchbioontologysample` — `GET /repository/search/type/bio_ontology_sample`: Search API for 'Sample' entry type
- `searchbioontologyseries` — `GET /repository/search/type/bio_ontology_series`: Search API for 'Series' entry type
- `searchbioontologystudy` — `GET /repository/search/type/bio_ontology_study`: Search API for 'Study' entry type
- `searchbiosam` — `GET /repository/search/type/bio_sam`: Search API for 'SAM Data' entry type
- `searchbiosfpdb` — `GET /repository/search/type/bio_sf_pdb`: Search API for 'PDB Protein File' entry type
- `searchbiosra` — `GET /repository/search/type/bio_sra`: Search API for 'Sequence Read Archive' entry type
- `searchbiostockholm` — `GET /repository/search/type/bio_stockholm`: Search API for 'Stockholm File' entry type
- `searchbiotaxonomy` — `GET /repository/search/type/bio_taxonomy`: Search API for 'Taxonomic Entry' entry type
- `searchblogentry` — `GET /repository/search/type/blogentry`: Search API for 'Weblog Entry' entry type
- `searchbolderrentalhousing` — `GET /repository/search/type/bolder_rental_housing`: Search API for 'Boulder Rental Housing' entry type
- `searchbookmarks` — `GET /repository/search/type/bookmarks`: Search API for 'Bookmarks' entry type

## Verify

Run `bun test` inside `packages/apisguru-apis-geodesystems.com-1.0.0-openapi/`.
