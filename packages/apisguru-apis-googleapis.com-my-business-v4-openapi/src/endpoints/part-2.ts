/**
 * Endpoint row table of the Google My Business API v4, part 2 of 2.
 *
 * Each row is `"<tool> <METHOD> <path> <operationId> [query,names]"`.
 */
export const ROWS_2: readonly string[] = [
  "mybusiness_admins_list GET /v4/{parent}/admins mybusiness.accounts.locations.admins.list",
  "mybusiness_admins_create POST /v4/{parent}/admins mybusiness.accounts.locations.admins.create",
  "mybusiness_answers_list GET /v4/{parent}/answers mybusiness.accounts.locations.questions.answers.list orderBy,pageSize,pageToken",
  "mybusiness_answers_delete DELETE /v4/{parent}/answers:delete mybusiness.accounts.locations.questions.answers.delete",
  "mybusiness_answers_upsert POST /v4/{parent}/answers:upsert mybusiness.accounts.locations.questions.answers.upsert",
  "mybusiness_insurance_networks_list GET /v4/{parent}/insuranceNetworks mybusiness.accounts.locations.insuranceNetworks.list languageCode,pageSize,pageToken",
  "mybusiness_invitations_list GET /v4/{parent}/invitations mybusiness.accounts.invitations.list targetType",
  "mybusiness_local_posts_list GET /v4/{parent}/localPosts mybusiness.accounts.locations.localPosts.list pageSize,pageToken",
  "mybusiness_local_posts_create POST /v4/{parent}/localPosts mybusiness.accounts.locations.localPosts.create",
  "mybusiness_locations_list GET /v4/{parent}/locations mybusiness.accounts.locations.list filter,languageCode,orderBy,pageSize,pageToken",
  "mybusiness_locations_create POST /v4/{parent}/locations mybusiness.accounts.locations.create requestId,validateOnly",
  "mybusiness_media_list GET /v4/{parent}/media mybusiness.accounts.locations.media.list pageSize,pageToken",
  "mybusiness_media_create POST /v4/{parent}/media mybusiness.accounts.locations.media.create",
  "mybusiness_customer_media_list GET /v4/{parent}/media/customers mybusiness.accounts.locations.media.customers.list pageSize,pageToken",
  "mybusiness_media_start_upload POST /v4/{parent}/media:startUpload mybusiness.accounts.locations.media.startUpload",
  "mybusiness_questions_list GET /v4/{parent}/questions mybusiness.accounts.locations.questions.list answersPerQuestion,filter,orderBy,pageSize,pageToken",
  "mybusiness_questions_create POST /v4/{parent}/questions mybusiness.accounts.locations.questions.create",
  "mybusiness_reviews_list GET /v4/{parent}/reviews mybusiness.accounts.locations.reviews.list orderBy,pageSize,pageToken",
  "mybusiness_verifications_list GET /v4/{parent}/verifications mybusiness.accounts.locations.verifications.list pageSize,pageToken",
];
