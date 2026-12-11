/**
 * Table of every operation declared by the RGD OpenAPI document.
 *
 * One short row per endpoint keeps the SDK and the MCP server in lockstep and
 * keeps the gzipped bundle small.
 */
import type { HttpMethod, OperationSpec } from "../client.js";

const op = (
  method: HttpMethod,
  path: string,
  operationId: string,
  ints?: string,
  body?: boolean
): OperationSpec => ({
  method,
  path,
  operationId,
  ...(ints ? { ints } : {}),
  ...(body ? { body } : {}),
});

const ints = (...names: string[]): string => names.join(",");

const MAP_POSITION_INTS = ints("start", "stop", "mapKey");

const mapPosition = (prefix: string, id: string): OperationSpec =>
  op("GET", `${prefix}/{chr}/{start}/{stop}/{mapKey}`, id, MAP_POSITION_INTS);

const mapPositionGroup = (prefix: string, id: string): readonly OperationSpec[] => [mapPosition(prefix, id)];

/** External identifier namespaces served by `/lookup/id/map/{source}`. */
export const XDB_SOURCES: readonly string[] = [
  "EnsemblGene",
  "EnsemblProtein",
  "EnsemblTranscript",
  "GTEx",
  "GenBankNucleotide",
  "GenBankProtein",
  "HGNC",
  "MGI",
  "NCBIGene",
  "UniProt",
];

const xdbOps: readonly OperationSpec[] = XDB_SOURCES.flatMap((source) => [
  op("POST", `/lookup/id/map/${source}`, `get${source}MappingUsingPOST`, undefined, true),
  op("GET", `/lookup/id/map/${source}/{rgdId}`, `get${source}MappingUsingGET`, "rgdId"),
]);

/** Every operation declared by the RGD OpenAPI document. */
export const ALL_OPERATIONS: readonly OperationSpec[] = [
  op("GET", "/agr/affectedGenomicModels/{taxonId}", "getAffectedGenomicModelsUsingGET"),
  op("GET", "/agr/alleles/{taxonId}", "getAllelesForTaxonUsingGET"),
  op("GET", "/agr/expression/{taxonId}", "getExpressionForTaxonUsingGET"),
  op("GET", "/agr/phenotypes/{taxonId}", "getPhenotypesForTaxonUsingGET"),
  op("GET", "/agr/variants/{taxonId}", "getVariantsForTaxonUsingGET"),
  op("GET", "/agr/{taxonId}", "getGenesForLatestAssemblyUsingGET"),
  op("POST", "/annotations/", "getAnnotationsUsingPOST", undefined, true),
  op("GET", "/annotations/accId/{rgdId}", "getTermAccIdsUsingGET", "rgdId"),
  op("GET", "/annotations/count/{accId}/{includeChildren}", "getAnnotationCountByAccIdUsingGET"),
  op("GET", "/annotations/count/{accId}/{speciesTypeKey}/{includeChildren}", "getAnnotationCountByAccIdAndSpeciesUsingGET", "speciesTypeKey"),
  op("GET", "/annotations/count/{accId}/{speciesTypeKey}/{includeChildren}/{objectType}", "getAnnotationCountByAccIdAndObjectTypeUsingGET", ints("speciesTypeKey", "objectType")),
  op("GET", "/annotations/reference/{refRgdId}", "getAnnotsByRefrerenceUsingGET", "refRgdId"),
  op("GET", "/annotations/rgdId/{rgdId}", "getAnnotationsByRgdIdUsingGET", "rgdId"),
  op("GET", "/annotations/rgdId/{rgdId}/{ontologyPrefix}", "getAnnotationsByRgdIdAndOntologyUsingGET", "rgdId"),
  op("GET", "/annotations/{accId}/{rgdId}", "getAnnotationsByAccIdAndRgdIdUsingGET", "rgdId"),
  op("GET", "/annotations/{accId}/{speciesTypeKey}/{includeChildren}", "getAnnotationsUsingGET", "speciesTypeKey"),
  op("POST", "/enrichment/annotatedGenes", "getEnrichmentDataUsingPOST", undefined, true),
  op("POST", "/enrichment/data", "getEnrichmentDataUsingPOST_1", undefined, true),
  op("GET", "/genes/affyId/{affyId}/{speciesTypeKey}", "getGenesByAffyIdUsingGET", "speciesTypeKey"),
  op("GET", "/genes/alias/{aliasSymbol}/{speciesTypeKey}", "getGenesByAliasSymbolUsingGET", "speciesTypeKey"),
  op("GET", "/genes/allele/{rgdId}", "getGeneAllelesUsingGET", "rgdId"),
  op("POST", "/genes/annotation", "getAnnotatedGenesUsingPOST", undefined, true),
  op("GET", "/genes/annotation/{accId}", "getAllAnnotatedGenesUsingGET"),
  op("GET", "/genes/annotation/{accId}/{speciesTypeKey}", "getGenesAnnotatedUsingGET", "speciesTypeKey"),
  op("GET", "/genes/keyword/{keyword}/{speciesTypeKey}", "getGenesByKeywordUsingGET", "speciesTypeKey"),
  op("GET", "/genes/map/{mapKey}", "getGeneByMapKeyUsingGET", "mapKey"),
  ...mapPositionGroup("/genes/mapped", "getMappedGenesByPositionUsingGET"),
  op("POST", "/genes/orthologs", "getOrthologsByListUsingPOST", undefined, true),
  op("GET", "/genes/orthologs/{rgdId}", "getGeneOrthologsUsingGET", "rgdId"),
  ...mapPositionGroup("/genes/region", "getGenesInRegionUsingGET"),
  op("GET", "/genes/species/{speciesTypeKey}", "getGenesBySpeciesUsingGET", "speciesTypeKey"),
  ...mapPositionGroup("/genes", "getGenesByPositionUsingGET"),
  op("GET", "/genes/{rgdId}", "getGeneByRgdIdUsingGET", "rgdId"),
  op("GET", "/genes/{symbol}/{speciesTypeKey}", "getGeneBySymbolUsingGET", "speciesTypeKey"),
  op("GET", "/lookup/geneTypes", "getGeneTypesUsingGET"),
  ...xdbOps,
  op("GET", "/lookup/maps/{speciesTypeKey}", "getMapsUsingGET", "speciesTypeKey"),
  op("GET", "/lookup/speciesTypeKeys", "getSpeciesTypesUsingGET"),
  op("GET", "/lookup/standardUnit/{accId}", "getMapsUsingGET_1"),
  op("GET", "/maps/chr/{chromosome}/{mapKey}", "getChromosomeByAssemblyUsingGET", "mapKey"),
  op("GET", "/maps/chr/{mapKey}", "getChromosomesByAssemblyUsingGET", "mapKey"),
  op("GET", "/maps/{speciesTypeKey}", "getMapsBySpeciesUsingGET", "speciesTypeKey"),
  op("GET", "/ontology/ont/{accId}", "getOntDagsUsingGET"),
  op("GET", "/ontology/term/{accId1}/{accId2}", "isDescendantOfUsingGET"),
  op("GET", "/ontology/term/{accId}", "getTermUsingGET"),
  op("GET", "/pathways/diagrams/search/{searchString}", "searchPathwaysUsingGET"),
  op("GET", "/pathways/diagramsForCategory/{category}", "getPathwaysWithDiagramsForCategoryUsingGET"),
  op("GET", "/phenotype/phenominer/chart/{speciesTypeKey}/{refRgdId}/{termString}", "getChartInfoUsingGET", ints("speciesTypeKey", "refRgdId")),
  op("GET", "/phenotype/phenominer/chart/{speciesTypeKey}/{termString}", "getChartInfoUsingGET_1", "speciesTypeKey"),
  ...mapPositionGroup("/qtls/mapped", "getMappedQTLByPositionUsingGET"),
  ...mapPositionGroup("/qtls", "getQtlListByPositionUsingGET"),
  op("GET", "/qtls/{rgdId}", "getQTLByRgdIdUsingGET", "rgdId"),
  ...mapPositionGroup("/sslps/mapped", "getMappedSSLPByPositionUsingGET"),
  op("GET", "/stats/count/activeObject/{speciesTypeKey}/{dateYYYYMMDD}", "getActiveObjectCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/geneType/{speciesTypeKey}/{dateYYYYMMDD}", "getGeneTypeCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/objectStatus/{speciesTypeKey}/{dateYYYYMMDD}", "getObjectStatusCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/objectWithRefSeq/{speciesTypeKey}/{dateYYYYMMDD}", "getObjectsWithRefSeqCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/objectWithReference/{speciesTypeKey}/{dateYYYYMMDD}", "getObjectsWithReferenceCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/objectWithXdb/{speciesTypeKey}/{objectKey}/{dateYYYYMMDD}", "getObjectsWithXDBsCountUsingGET", ints("speciesTypeKey", "objectKey")),
  op("GET", "/stats/count/proteinInteraction/{speciesTypeKey}/{dateYYYYMMDD}", "getProteinInteractionCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/qtlInheritanceType/{speciesTypeKey}/{dateYYYYMMDD}", "getQtlInheritanceTypeCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/retiredObject/{speciesTypeKey}/{dateYYYYMMDD}", "getRetiredObjectCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/strainType/{speciesTypeKey}/{dateYYYYMMDD}", "getStrainTypeCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/withdrawnObject/{speciesTypeKey}/{dateYYYYMMDD}", "getWithdrawnObjectCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/count/xdb/{speciesTypeKey}/{dateYYYYMMDD}", "getXdbsCountUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/activeObject/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getActiveObjectDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/geneType/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getGeneTypeDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/objectStatus/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getObjectStatusDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/objectWithRefSeq/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getObjectsWithRefSeqDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/objectWithReference/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getObjectsWithReferenceDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/objectWithXdb/{speciesTypeKey}/{objectKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getObjectsWithXDBsDiffUsingGET", ints("speciesTypeKey", "objectKey")),
  op("GET", "/stats/diff/proteinInteraction/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getProteinInteractionDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/qtlInheritanceType/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getQtlInheritanceTypeDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/retiredObject/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getRetiredObjectDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/strainType/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getStrainTypeDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/withdrawnObject/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getWithdrawnObjectDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/diff/xdb/{speciesTypeKey}/{dateFromYYYYMMDD}/{dateToYYYYMMDD}", "getXdbsDiffUsingGET", "speciesTypeKey"),
  op("GET", "/stats/term/{accId}/{filterAccId}", "getTermStatsUsingGET"),
  op("GET", "/strains/all", "getAllStrainsUsingGET"),
  ...mapPositionGroup("/strains", "getStrainsByPositionUsingGET"),
  op("GET", "/strains/{rgdId}", "getStrainByRgdIdUsingGET", "rgdId"),
];

/** Compact endpoint manifest: `(method, path, operationId)` for every operation. */
export const SDK_ENDPOINTS: readonly EndpointSpecTable[] = ALL_OPERATIONS.map((entry) => ({
  method: entry.method,
  path: entry.path,
  operationId: entry.operationId,
}));

interface EndpointSpecTable {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

const OPERATION_INDEX = new Map<string, OperationSpec>(
  ALL_OPERATIONS.map((entry) => [`${entry.method} ${entry.path}`, entry])
);

/** Looks up the runtime description of an operation. */
export function getOperation(method: string, path: string): OperationSpec | undefined {
  return OPERATION_INDEX.get(`${method.toUpperCase()} ${path}`);
}
