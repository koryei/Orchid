/**
 * Endpoint row table of the Google My Business API v4, part 1 of 2.
 *
 * Each row is `"<tool> <METHOD> <path> <operationId> [query,names]"`.
 */
export const ROWS_1: readonly string[] = [
  "mybusiness_accounts_list GET /v4/accounts mybusiness.accounts.list filter,name,pageSize,pageToken",
  "mybusiness_accounts_create POST /v4/accounts mybusiness.accounts.create primaryOwner",
  "mybusiness_attributes_list GET /v4/attributes mybusiness.attributes.list categoryId,country,languageCode,name,pageSize,pageToken",
  "mybusiness_categories_list GET /v4/categories mybusiness.categories.list languageCode,pageSize,pageToken,regionCode,searchTerm,view",
  "mybusiness_categories_batch_get GET /v4/categories:batchGet mybusiness.categories.batchGet categoryIds,languageCode,regionCode,view",
  "mybusiness_chains_search GET /v4/chains:search mybusiness.chains.search chainDisplayName,resultCount",
  "mybusiness_google_locations_search POST /v4/googleLocations:search mybusiness.googleLocations.search",
  "mybusiness_questions_delete DELETE /v4/{name} mybusiness.accounts.locations.questions.delete updateMask",
  "mybusiness_chains_get GET /v4/{name} mybusiness.chains.get",
  "mybusiness_questions_patch PATCH /v4/{name} mybusiness.accounts.locations.questions.patch updateMask",
  "mybusiness_notifications_update PUT /v4/{name} mybusiness.accounts.updateNotifications",
  "mybusiness_local_posts_report_insights POST /v4/{name}/localPosts:reportInsights mybusiness.accounts.locations.localPosts.reportInsights",
  "mybusiness_locations_batch_get POST /v4/{name}/locations:batchGet mybusiness.accounts.locations.batchGet",
  "mybusiness_locations_batch_get_reviews POST /v4/{name}/locations:batchGetReviews mybusiness.accounts.locations.batchGetReviews",
  "mybusiness_locations_report_insights POST /v4/{name}/locations:reportInsights mybusiness.accounts.locations.reportInsights",
  "mybusiness_reviews_delete_reply DELETE /v4/{name}/reply mybusiness.accounts.locations.reviews.deleteReply",
  "mybusiness_reviews_update_reply PUT /v4/{name}/reply mybusiness.accounts.locations.reviews.updateReply",
  "mybusiness_invitations_accept POST /v4/{name}:accept mybusiness.accounts.invitations.accept",
  "mybusiness_locations_associate POST /v4/{name}:associate mybusiness.accounts.locations.associate",
  "mybusiness_locations_clear_association POST /v4/{name}:clearAssociation mybusiness.accounts.locations.clearAssociation",
  "mybusiness_verifications_complete POST /v4/{name}:complete mybusiness.accounts.locations.verifications.complete",
  "mybusiness_invitations_decline POST /v4/{name}:decline mybusiness.accounts.invitations.decline",
  "mybusiness_verifications_fetch_options POST /v4/{name}:fetchVerificationOptions mybusiness.accounts.locations.fetchVerificationOptions",
  "mybusiness_locations_find_matches POST /v4/{name}:findMatches mybusiness.accounts.locations.findMatches",
  "mybusiness_accounts_generate_number POST /v4/{name}:generateAccountNumber mybusiness.accounts.generateAccountNumber",
  "mybusiness_lodging_get_google_updated GET /v4/{name}:getGoogleUpdated mybusiness.accounts.locations.lodging.getGoogleUpdated readMask",
  "mybusiness_locations_get_google_updated GET /v4/{name}:googleUpdated mybusiness.accounts.locations.getGoogleUpdated",
  "mybusiness_locations_recommend_google_locations GET /v4/{name}:recommendGoogleLocations mybusiness.accounts.listRecommendGoogleLocations pageSize,pageToken",
  "mybusiness_google_locations_report POST /v4/{name}:report mybusiness.googleLocations.report",
  "mybusiness_locations_transfer POST /v4/{name}:transfer mybusiness.accounts.locations.transfer",
  "mybusiness_verifications_verify POST /v4/{name}:verify mybusiness.accounts.locations.verify",
];
