/**
 * Typed surface of the bound convenience methods generated from the operation
 * table. Keeping the signatures explicit (instead of an index signature) means
 * every call site is checked under `noUncheckedIndexedAccess`.
 */
import type { BoundMethod } from "./methods.js";

/** One bound method per distinct operationId. */
export interface SdkMethods {
  getAffectedGenomicModelsUsingGET: BoundMethod;
  getAllelesForTaxonUsingGET: BoundMethod;
  getExpressionForTaxonUsingGET: BoundMethod;
  getPhenotypesForTaxonUsingGET: BoundMethod;
  getVariantsForTaxonUsingGET: BoundMethod;
  getGenesForLatestAssemblyUsingGET: BoundMethod;
  getAnnotationsUsingPOST: BoundMethod;
  getTermAccIdsUsingGET: BoundMethod;
  getAnnotationCountByAccIdUsingGET: BoundMethod;
  getAnnotationCountByAccIdAndSpeciesUsingGET: BoundMethod;
  getAnnotationCountByAccIdAndObjectTypeUsingGET: BoundMethod;
  getAnnotsByRefrerenceUsingGET: BoundMethod;
  getAnnotationsByRgdIdUsingGET: BoundMethod;
  getAnnotationsByRgdIdAndOntologyUsingGET: BoundMethod;
  getAnnotationsByAccIdAndRgdIdUsingGET: BoundMethod;
  getAnnotationsUsingGET: BoundMethod;
  getEnrichmentDataUsingPOST: BoundMethod;
  getEnrichmentDataUsingPOST_1: BoundMethod;
  getGenesByAffyIdUsingGET: BoundMethod;
  getGenesByAliasSymbolUsingGET: BoundMethod;
  getGeneAllelesUsingGET: BoundMethod;
  getAnnotatedGenesUsingPOST: BoundMethod;
  getAllAnnotatedGenesUsingGET: BoundMethod;
  getGenesAnnotatedUsingGET: BoundMethod;
  getGenesByKeywordUsingGET: BoundMethod;
  getGeneByMapKeyUsingGET: BoundMethod;
  getMappedGenesByPositionUsingGET: BoundMethod;
  getOrthologsByListUsingPOST: BoundMethod;
  getGeneOrthologsUsingGET: BoundMethod;
  getGenesInRegionUsingGET: BoundMethod;
  getGenesBySpeciesUsingGET: BoundMethod;
  getGenesByPositionUsingGET: BoundMethod;
  getGeneByRgdIdUsingGET: BoundMethod;
  getGeneBySymbolUsingGET: BoundMethod;
  getGeneTypesUsingGET: BoundMethod;
  getMapsUsingGET: BoundMethod;
  getSpeciesTypesUsingGET: BoundMethod;
  getMapsUsingGET_1: BoundMethod;
  getChromosomeByAssemblyUsingGET: BoundMethod;
  getChromosomesByAssemblyUsingGET: BoundMethod;
  getMapsBySpeciesUsingGET: BoundMethod;
  getOntDagsUsingGET: BoundMethod;
  isDescendantOfUsingGET: BoundMethod;
  getTermUsingGET: BoundMethod;
  searchPathwaysUsingGET: BoundMethod;
  getPathwaysWithDiagramsForCategoryUsingGET: BoundMethod;
  getChartInfoUsingGET: BoundMethod;
  getChartInfoUsingGET_1: BoundMethod;
  getMappedQTLByPositionUsingGET: BoundMethod;
  getQtlListByPositionUsingGET: BoundMethod;
  getQTLByRgdIdUsingGET: BoundMethod;
  getMappedSSLPByPositionUsingGET: BoundMethod;
  getTermStatsUsingGET: BoundMethod;
  getAllStrainsUsingGET: BoundMethod;
  getStrainsByPositionUsingGET: BoundMethod;
  getStrainByRgdIdUsingGET: BoundMethod;
  getEnsemblGeneMappingUsingPOST: BoundMethod;
  getEnsemblGeneMappingUsingGET: BoundMethod;
  getEnsemblProteinMappingUsingPOST: BoundMethod;
  getEnsemblProteinMappingUsingGET: BoundMethod;
  getEnsemblTranscriptMappingUsingPOST: BoundMethod;
  getEnsemblTranscriptMappingUsingGET: BoundMethod;
  getGTExMappingUsingPOST: BoundMethod;
  getGTExMappingUsingGET: BoundMethod;
  getGenBankNucleotideMappingUsingPOST: BoundMethod;
  getGenBankNucleotideMappingUsingGET: BoundMethod;
  getGenBankProteinMappingUsingPOST: BoundMethod;
  getGenBankProteinMappingUsingGET: BoundMethod;
  getHGNCMappingUsingPOST: BoundMethod;
  getHGNCMappingUsingGET: BoundMethod;
  getMGIMappingUsingPOST: BoundMethod;
  getMGIMappingUsingGET: BoundMethod;
  getNCBIGeneMappingUsingPOST: BoundMethod;
  getNCBIGeneMappingUsingGET: BoundMethod;
  getUniProtMappingUsingPOST: BoundMethod;
  getUniProtMappingUsingGET: BoundMethod;
}
