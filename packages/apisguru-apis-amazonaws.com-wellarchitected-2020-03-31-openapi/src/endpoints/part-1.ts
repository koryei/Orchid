/**
 * First half of the operation table.
 *
 * One row per OpenAPI operation: `"<METHOD> <path template> <operationId>"`,
 * optionally followed by a comma separated list of query parameter names that
 * the path template's `#fragment` does not already name. Path parameters are
 * the `{placeholders}` of the template, so nothing is repeated.
 */
export const ROWS_A: readonly string[] = [
  "PATCH /workloads/{WorkloadId}/associateLenses AssociateLenses",
  "PATCH /workloads/{WorkloadId}/associateProfiles AssociateProfiles",
  "POST /lenses/{LensAlias}/shares CreateLensShare",
  "GET /lenses/{LensAlias}/shares ListLensShares SharedWithPrefix,NextToken,MaxResults,Status",
  "POST /lenses/{LensAlias}/versions CreateLensVersion",
  "POST /workloads/{WorkloadId}/milestones CreateMilestone",
  "POST /profiles CreateProfile",
  "POST /profiles/{ProfileArn}/shares CreateProfileShare",
  "GET /profiles/{ProfileArn}/shares ListProfileShares SharedWithPrefix,NextToken,MaxResults,Status",
  "POST /workloads CreateWorkload",
  "POST /workloads/{WorkloadId}/shares CreateWorkloadShare",
  "GET /workloads/{WorkloadId}/shares ListWorkloadShares SharedWithPrefix,NextToken,MaxResults,Status",
  "DELETE /lenses/{LensAlias}#ClientRequestToken&LensStatus DeleteLens",
  "DELETE /lenses/{LensAlias}/shares/{ShareId}#ClientRequestToken DeleteLensShare",
  "DELETE /profiles/{ProfileArn}#ClientRequestToken DeleteProfile",
  "DELETE /profiles/{ProfileArn}/shares/{ShareId}#ClientRequestToken DeleteProfileShare",
  "DELETE /workloads/{WorkloadId}#ClientRequestToken DeleteWorkload",
  "DELETE /workloads/{WorkloadId}/shares/{ShareId}#ClientRequestToken DeleteWorkloadShare",
  "PATCH /workloads/{WorkloadId}/disassociateLenses DisassociateLenses",
  "PATCH /workloads/{WorkloadId}/disassociateProfiles DisassociateProfiles",
  "GET /lenses/{LensAlias}/export ExportLens LensVersion",
  "GET /workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId} GetAnswer MilestoneNumber",
  "PATCH /workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId} UpdateAnswer",
  "GET /consolidatedReport#Format GetConsolidatedReport IncludeSharedResources,NextToken,MaxResults",
  "GET /lenses/{LensAlias} GetLens LensVersion",
  "GET /workloads/{WorkloadId}/lensReviews/{LensAlias} GetLensReview MilestoneNumber",
  "PATCH /workloads/{WorkloadId}/lensReviews/{LensAlias} UpdateLensReview",
  "GET /workloads/{WorkloadId}/lensReviews/{LensAlias}/report GetLensReviewReport MilestoneNumber",
];
