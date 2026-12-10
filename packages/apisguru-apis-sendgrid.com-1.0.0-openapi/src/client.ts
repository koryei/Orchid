/**
 * Zero-dependency TypeScript SDK for the Twilio SendGrid v3 Web API
 * (`apisguru-apis-sendgrid.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (334 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/access_settings/activity", operationId: "GET_access_settings-activity" },
  { method: "GET", path: "/access_settings/whitelist", operationId: "GET_access_settings-whitelist" },
  { method: "POST", path: "/access_settings/whitelist", operationId: "POST_access_settings-whitelist" },
  { method: "DELETE", path: "/access_settings/whitelist", operationId: "DELETE_access_settings-whitelist" },
  { method: "GET", path: "/access_settings/whitelist/{rule_id}", operationId: "GET_access_settings-whitelist-rule_id" },
  { method: "DELETE", path: "/access_settings/whitelist/{rule_id}", operationId: "DELETE_access_settings-whitelist-rule_id" },
  { method: "GET", path: "/alerts", operationId: "GET_alerts" },
  { method: "POST", path: "/alerts", operationId: "POST_alerts" },
  { method: "GET", path: "/alerts/{alert_id}", operationId: "GET_alerts-alert_id" },
  { method: "PATCH", path: "/alerts/{alert_id}", operationId: "PATCH_alerts-alert_id" },
  { method: "DELETE", path: "/alerts/{alert_id}", operationId: "DELETE_alerts-alert_id" },
  { method: "GET", path: "/api_keys", operationId: "GET_api_keys" },
  { method: "POST", path: "/api_keys", operationId: "create-api-keys" },
  { method: "GET", path: "/api_keys/{api_key_id}", operationId: "GET_api_keys-api_key_id" },
  { method: "PUT", path: "/api_keys/{api_key_id}", operationId: "PUT_api_keys-api_key_id" },
  { method: "PATCH", path: "/api_keys/{api_key_id}", operationId: "PATCH_api_keys-api_key_id" },
  { method: "DELETE", path: "/api_keys/{api_key_id}", operationId: "DELETE_api_keys-api_key_id" },
  { method: "GET", path: "/asm/groups", operationId: "GET_asm-groups" },
  { method: "POST", path: "/asm/groups", operationId: "POST_asm-groups" },
  { method: "GET", path: "/asm/groups/{group_id}", operationId: "GET_asm-groups-group_id" },
  { method: "PATCH", path: "/asm/groups/{group_id}", operationId: "PATCH_asm-groups-group_id" },
  { method: "DELETE", path: "/asm/groups/{group_id}", operationId: "DELETE_asm-groups-group_id" },
  { method: "GET", path: "/asm/groups/{group_id}/suppressions", operationId: "GET_asm-groups-group_id-suppressions" },
  { method: "POST", path: "/asm/groups/{group_id}/suppressions", operationId: "POST_asm-groups-group_id-suppressions" },
  {
    method: "POST",
    path: "/asm/groups/{group_id}/suppressions/search",
    operationId: "POST_asm-groups-group_id-suppressions-search",
  },
  {
    method: "DELETE",
    path: "/asm/groups/{group_id}/suppressions/{email}",
    operationId: "DELETE_asm-groups-group_id-suppressions-email",
  },
  { method: "GET", path: "/asm/suppressions", operationId: "GET_asm-suppressions" },
  { method: "POST", path: "/asm/suppressions/global", operationId: "POST_asm-suppressions-global" },
  { method: "GET", path: "/asm/suppressions/global/{email}", operationId: "GET_asm-suppressions-global-email" },
  { method: "DELETE", path: "/asm/suppressions/global/{email}", operationId: "DELETE_asm-suppressions-global-email" },
  { method: "GET", path: "/asm/suppressions/{email}", operationId: "GET_asm-suppressions-email" },
  { method: "GET", path: "/browsers/stats", operationId: "GET_browsers-stats" },
  { method: "GET", path: "/campaigns", operationId: "GET_campaigns" },
  { method: "POST", path: "/campaigns", operationId: "POST_campaigns" },
  { method: "GET", path: "/campaigns/{campaign_id}", operationId: "GET_campaigns-campaign_id" },
  { method: "PATCH", path: "/campaigns/{campaign_id}", operationId: "PATCH_campaigns-campaign_id" },
  { method: "DELETE", path: "/campaigns/{campaign_id}", operationId: "DELETE_campaigns-campaign_id" },
  { method: "GET", path: "/campaigns/{campaign_id}/schedules", operationId: "GET_campaigns-campaign_id-schedules" },
  { method: "POST", path: "/campaigns/{campaign_id}/schedules", operationId: "POST_campaigns-campaign_id-schedules" },
  { method: "PATCH", path: "/campaigns/{campaign_id}/schedules", operationId: "PATCH_campaigns-campaign_id-schedules" },
  { method: "DELETE", path: "/campaigns/{campaign_id}/schedules", operationId: "DELETE_campaigns-campaign_id-schedules" },
  {
    method: "POST",
    path: "/campaigns/{campaign_id}/schedules/now",
    operationId: "POST_campaigns-campaign_id-schedules-now",
  },
  {
    method: "POST",
    path: "/campaigns/{campaign_id}/schedules/test",
    operationId: "POST_campaigns-campaign_id-schedules-test",
  },
  { method: "GET", path: "/categories", operationId: "GET_categories" },
  { method: "GET", path: "/categories/stats", operationId: "GET_categories-stats" },
  { method: "GET", path: "/categories/stats/sums", operationId: "GET_categories-stats-sums" },
  { method: "GET", path: "/clients/stats", operationId: "GET_clients-stats" },
  { method: "GET", path: "/clients/{client_type}/stats", operationId: "GET_clients-client_type-stats" },
  { method: "GET", path: "/contactdb/custom_fields", operationId: "GET_contactdb-custom_fields" },
  { method: "POST", path: "/contactdb/custom_fields", operationId: "POST_contactdb-custom_fields" },
  {
    method: "GET",
    path: "/contactdb/custom_fields/{custom_field_id}",
    operationId: "GET_contactdb-custom_fields-custom_field_id",
  },
  {
    method: "DELETE",
    path: "/contactdb/custom_fields/{custom_field_id}",
    operationId: "DELETE_contactdb-custom_fields-custom_field_id",
  },
  { method: "GET", path: "/contactdb/lists", operationId: "GET_contactdb-lists" },
  { method: "POST", path: "/contactdb/lists", operationId: "POST_contactdb-lists" },
  { method: "DELETE", path: "/contactdb/lists", operationId: "DELETE_contactdb-lists" },
  { method: "GET", path: "/contactdb/lists/{list_id}", operationId: "GET_contactdb-lists-list_id" },
  { method: "PATCH", path: "/contactdb/lists/{list_id}", operationId: "PATCH_contactdb-lists-list_id" },
  { method: "DELETE", path: "/contactdb/lists/{list_id}", operationId: "DELETE_contactdb-lists-list_id" },
  { method: "GET", path: "/contactdb/lists/{list_id}/recipients", operationId: "GET_contactdb-lists-list_id-recipients" },
  {
    method: "POST",
    path: "/contactdb/lists/{list_id}/recipients",
    operationId: "POST_contactdb-lists-list_id-recipients",
  },
  {
    method: "POST",
    path: "/contactdb/lists/{list_id}/recipients/{recipient_id}",
    operationId: "POST_contactdb-lists-list_id-recipients-recipient_id",
  },
  {
    method: "DELETE",
    path: "/contactdb/lists/{list_id}/recipients/{recipient_id}",
    operationId: "DELETE_contactdb-lists-list_id-recipients-recipient_id",
  },
  { method: "GET", path: "/contactdb/recipients", operationId: "GET_contactdb-recipients" },
  { method: "POST", path: "/contactdb/recipients", operationId: "POST_contactdb-recipients" },
  { method: "PATCH", path: "/contactdb/recipients", operationId: "PATCH_contactdb-recipients" },
  { method: "DELETE", path: "/contactdb/recipients", operationId: "DELETE_contactdb-recipients" },
  {
    method: "GET",
    path: "/contactdb/recipients/billable_count",
    operationId: "GET_contactdb-recipients-billable_count",
  },
  { method: "GET", path: "/contactdb/recipients/count", operationId: "GET_contactdb-recipients-count" },
  { method: "GET", path: "/contactdb/recipients/search", operationId: "GET_contactdb-recipients-search" },
  { method: "POST", path: "/contactdb/recipients/search", operationId: "POST_contactdb-recipients-search" },
  {
    method: "GET",
    path: "/contactdb/recipients/{recipient_id}",
    operationId: "GET_contactdb-recipients-recipient_id",
  },
  {
    method: "DELETE",
    path: "/contactdb/recipients/{recipient_id}",
    operationId: "DELETE_contactdb-recipients-recipient_id",
  },
  {
    method: "GET",
    path: "/contactdb/recipients/{recipient_id}/lists",
    operationId: "GET_contactdb-recipients-recipient_id-lists",
  },
  { method: "GET", path: "/contactdb/reserved_fields", operationId: "GET_contactdb-reserved_fields" },
  { method: "GET", path: "/contactdb/segments", operationId: "GET_contactdb-segments" },
  { method: "POST", path: "/contactdb/segments", operationId: "POST_contactdb-segments" },
  { method: "GET", path: "/contactdb/segments/{segment_id}", operationId: "GET_contactdb-segments-segment_id" },
  { method: "PATCH", path: "/contactdb/segments/{segment_id}", operationId: "PATCH_contactdb-segments-segment_id" },
  { method: "DELETE", path: "/contactdb/segments/{segment_id}", operationId: "DELETE_contactdb-segments-segment_id" },
  {
    method: "GET",
    path: "/contactdb/segments/{segment_id}/recipients",
    operationId: "GET_contactdb-segments-segment_id-recipients",
  },
  { method: "GET", path: "/contactdb/status", operationId: "GET_contactdb-status" },
  { method: "GET", path: "/designs", operationId: "LIST-designs" },
  { method: "POST", path: "/designs", operationId: "post_/designs" },
  { method: "GET", path: "/designs/pre-builts", operationId: "LIST-Sendgrid-Pre-built-designs" },
  { method: "GET", path: "/designs/pre-builts/{id}", operationId: "GET-sendgrid-pre-built-design" },
  { method: "POST", path: "/designs/pre-builts/{id}", operationId: "POST-sendgrid-pre-built-design" },
  { method: "GET", path: "/designs/{id}", operationId: "GET-design" },
  { method: "POST", path: "/designs/{id}", operationId: "POST-design" },
  { method: "PATCH", path: "/designs/{id}", operationId: "PUT-design" },
  { method: "DELETE", path: "/designs/{id}", operationId: "DELETE-design" },
  { method: "GET", path: "/devices/stats", operationId: "GET_devices-stats" },
  { method: "GET", path: "/geo/stats", operationId: "GET_geo-stats" },
  { method: "GET", path: "/ips", operationId: "GET_ips" },
  { method: "POST", path: "/ips", operationId: "POST_ips" },
  { method: "GET", path: "/ips/assigned", operationId: "GET_ips-assigned" },
  { method: "GET", path: "/ips/pools", operationId: "GET_ips-pools" },
  { method: "POST", path: "/ips/pools", operationId: "POST_ips-pools" },
  { method: "GET", path: "/ips/pools/{pool_name}", operationId: "GET_ips-pools-pool_name" },
  { method: "PUT", path: "/ips/pools/{pool_name}", operationId: "PUT_ips-pools-pool_name" },
  { method: "DELETE", path: "/ips/pools/{pool_name}", operationId: "DELETE_ips-pools-pool_name" },
  { method: "POST", path: "/ips/pools/{pool_name}/ips", operationId: "POST_ips-pools-pool_name-ips" },
  { method: "DELETE", path: "/ips/pools/{pool_name}/ips/{ip}", operationId: "DELETE_ips-pools-pool_name-ips-ip" },
  { method: "GET", path: "/ips/remaining", operationId: "GET_ips-remaining" },
  { method: "GET", path: "/ips/warmup", operationId: "GET_ips-warmup" },
  { method: "POST", path: "/ips/warmup", operationId: "POST_ips-warmup" },
  { method: "GET", path: "/ips/warmup/{ip_address}", operationId: "GET_ips-warmup-ip_address" },
  { method: "DELETE", path: "/ips/warmup/{ip_address}", operationId: "DELETE_ips-warmup-ip_address" },
  { method: "GET", path: "/ips/{ip_address}", operationId: "GET_ips-ip_address" },
  { method: "POST", path: "/mail/batch", operationId: "POST_mail-batch" },
  { method: "GET", path: "/mail/batch/{batch_id}", operationId: "GET_mail-batch-batch_id" },
  { method: "POST", path: "/mail/send", operationId: "POST_mail-send" },
  { method: "GET", path: "/mail_settings", operationId: "GET_mail_settings" },
  { method: "GET", path: "/mail_settings/address_whitelist", operationId: "GET_mail_settings-address_whitelist" },
  { method: "PATCH", path: "/mail_settings/address_whitelist", operationId: "PATCH_mail_settings-address_whitelist" },
  { method: "GET", path: "/mail_settings/bounce_purge", operationId: "GET_mail_settings-bounce_purge" },
  { method: "PATCH", path: "/mail_settings/bounce_purge", operationId: "PATCH_mail_settings-bounce_purge" },
  { method: "GET", path: "/mail_settings/footer", operationId: "GET_mail_settings-footer" },
  { method: "PATCH", path: "/mail_settings/footer", operationId: "PATCH_mail_settings-footer" },
  { method: "GET", path: "/mail_settings/forward_bounce", operationId: "GET_mail_settings-forward_bounce" },
  { method: "PATCH", path: "/mail_settings/forward_bounce", operationId: "PATCH_mail_settings-forward_bounce" },
  { method: "GET", path: "/mail_settings/forward_spam", operationId: "GET_mail_settings-forward_spam" },
  { method: "PATCH", path: "/mail_settings/forward_spam", operationId: "PATCH_mail_settings-forward_spam" },
  { method: "GET", path: "/mail_settings/template", operationId: "GET_mail_settings-template" },
  { method: "PATCH", path: "/mail_settings/template", operationId: "PATCH_mail_settings-template" },
  { method: "GET", path: "/mailbox_providers/stats", operationId: "GET_mailbox_providers-stats" },
  { method: "GET", path: "/marketing/contacts", operationId: "GET_mc-contats" },
  { method: "PUT", path: "/marketing/contacts", operationId: "PUT_mc-contacts" },
  { method: "DELETE", path: "/marketing/contacts", operationId: "DELETE_mc-contacts" },
  { method: "POST", path: "/marketing/contacts/batch", operationId: "POST_marketing-contacts-batch" },
  { method: "GET", path: "/marketing/contacts/count", operationId: "GET_mc-contacts-count" },
  { method: "GET", path: "/marketing/contacts/exports", operationId: "GET_marketing-contacts-exports" },
  { method: "POST", path: "/marketing/contacts/exports", operationId: "POST_mc-contacts-exports" },
  { method: "GET", path: "/marketing/contacts/exports/{id}", operationId: "GET_mc-contacts-exports-id" },
  { method: "PUT", path: "/marketing/contacts/imports", operationId: "PUT_mc-contacts-imports" },
  { method: "GET", path: "/marketing/contacts/imports/{id}", operationId: "GET_marketing-contacts-imports-id" },
  { method: "POST", path: "/marketing/contacts/search", operationId: "POST_mc-contacts-search" },
  { method: "POST", path: "/marketing/contacts/search/emails", operationId: "POST_marketing-contacts-search-emails" },
  { method: "GET", path: "/marketing/contacts/{id}", operationId: "GET_mc-contacts-id" },
  { method: "GET", path: "/marketing/field_definitions", operationId: "GET_mc-field_definitions" },
  { method: "POST", path: "/marketing/field_definitions", operationId: "POST_mc-field_definitions" },
  {
    method: "PATCH",
    path: "/marketing/field_definitions/{custom_field_id}",
    operationId: "PATCH_mc-field_definitions-custom_field_id",
  },
  {
    method: "DELETE",
    path: "/marketing/field_definitions/{custom_field_id}",
    operationId: "DELETE_mc-field_definitions-custom_field_id",
  },
  { method: "GET", path: "/marketing/lists", operationId: "GET_mc-lists" },
  { method: "POST", path: "/marketing/lists", operationId: "POST_mc-lists" },
  { method: "GET", path: "/marketing/lists/{id}", operationId: "GET_mc-lists-id" },
  { method: "PATCH", path: "/marketing/lists/{id}", operationId: "PATCH_mc-lists-id" },
  { method: "DELETE", path: "/marketing/lists/{id}", operationId: "DELETE_lists-id" },
  { method: "DELETE", path: "/marketing/lists/{id}/contacts", operationId: "DELETE_mc-lists-id-contacts" },
  { method: "GET", path: "/marketing/lists/{id}/contacts/count", operationId: "GET_mc-lists-id-contacts-count" },
  { method: "GET", path: "/marketing/segments", operationId: "GET_marketing-segments" },
  { method: "POST", path: "/marketing/segments", operationId: "POST_marketing-segments" },
  { method: "GET", path: "/marketing/segments/2.0", operationId: "GET_segments" },
  { method: "POST", path: "/marketing/segments/2.0", operationId: "POST_segments" },
  { method: "GET", path: "/marketing/segments/2.0/{segment_id}", operationId: "GET_segments-segment_id" },
  { method: "PATCH", path: "/marketing/segments/2.0/{segment_id}", operationId: "PATCH_segments-segment_id" },
  { method: "DELETE", path: "/marketing/segments/2.0/{segment_id}", operationId: "DELETE_segments-segment_id" },
  { method: "POST", path: "/marketing/segments/delete", operationId: "POST_marketing-segments-delete" },
  {
    method: "GET",
    path: "/marketing/segments/{segment_id}",
    operationId: "GET_marketing-segments-segment_id",
  },
  {
    method: "PATCH",
    path: "/marketing/segments/{segment_id}",
    operationId: "PATCH_marketing-segments-segment_id",
  },
  {
    method: "DELETE",
    path: "/marketing/segments/{segment_id}",
    operationId: "DELETE_marketing-segments-segment_id",
  },
  { method: "POST", path: "/marketing/senders", operationId: "POST_marketing-senders" },
  { method: "GET", path: "/marketing/singlesends", operationId: "GET_marketing-singlesends" },
  { method: "POST", path: "/marketing/singlesends", operationId: "POST_marketing-singlesends" },
  { method: "DELETE", path: "/marketing/singlesends", operationId: "DELETE_marketing-singlesends" },
  {
    method: "GET",
    path: "/marketing/singlesends/categories",
    operationId: "GET_marketing-singlesends-categories",
  },
  { method: "POST", path: "/marketing/singlesends/search", operationId: "POST_marketing-singlesends-search" },
  { method: "GET", path: "/marketing/singlesends/{id}", operationId: "GET_marketing-singlesends-id" },
  { method: "POST", path: "/marketing/singlesends/{id}", operationId: "POST_marketing-singlesends-id" },
  { method: "PATCH", path: "/marketing/singlesends/{id}", operationId: "PATCH_marketing-singlesends-id" },
  { method: "DELETE", path: "/marketing/singlesends/{id}", operationId: "DELETE_marketing-singlesends-id" },
  {
    method: "PUT",
    path: "/marketing/singlesends/{id}/schedule",
    operationId: "PUT_marketing-singlesends-id-schedule",
  },
  {
    method: "DELETE",
    path: "/marketing/singlesends/{id}/schedule",
    operationId: "DELETE_marketing-singlesends-id-schedule",
  },
  { method: "GET", path: "/marketing/stats/automations", operationId: "getall-automation-stats" },
  { method: "GET", path: "/marketing/stats/automations/export", operationId: "get-automations-stats-export" },
  { method: "GET", path: "/marketing/stats/automations/{id}", operationId: "get-automation-stat" },
  { method: "GET", path: "/marketing/stats/automations/{id}/links", operationId: "get-automation-link-stat" },
  { method: "GET", path: "/marketing/stats/singlesends", operationId: "getall-singlesend-stats" },
  { method: "GET", path: "/marketing/stats/singlesends/export", operationId: "get-singlesend-stats-export" },
  { method: "GET", path: "/marketing/stats/singlesends/{id}", operationId: "get-singlesend-stat" },
  { method: "GET", path: "/marketing/stats/singlesends/{id}/links", operationId: "get-singlesend-link-stat" },
  { method: "POST", path: "/marketing/test/send_email", operationId: "POST_marketing-test-send_email" },
  { method: "GET", path: "/messages", operationId: "GET-messages" },
  { method: "POST", path: "/messages/download", operationId: "POST_v3-messages-download" },
  {
    method: "GET",
    path: "/messages/download/{download_uuid}",
    operationId: "GET_v3-messages-download-download_uuid",
  },
  { method: "GET", path: "/messages/{msg_id}", operationId: "GET-v3-messages-msg_id" },
  { method: "GET", path: "/partner_settings", operationId: "GET_partner_settings" },
  { method: "GET", path: "/partner_settings/new_relic", operationId: "GET_partner_settings-new_relic" },
  { method: "PATCH", path: "/partner_settings/new_relic", operationId: "PATCH_partner_settings-new_relic" },
  { method: "GET", path: "/scopes", operationId: "GET_scopes" },
  { method: "GET", path: "/scopes/requests", operationId: "GET_v3-scopes-requests" },
  { method: "DELETE", path: "/scopes/requests/{request_id}", operationId: "DELETE_v3-scopes-requests-request_id" },
  {
    method: "PATCH",
    path: "/scopes/requests/{request_id}/approve",
    operationId: "PATCH_v3-scopes-requests-approve-id",
  },
  { method: "GET", path: "/senders", operationId: "GET_v3-senders" },
  { method: "POST", path: "/senders", operationId: "POST_senders" },
  { method: "GET", path: "/senders/{sender_id}", operationId: "GET_v3-senders-sender_id" },
  { method: "PATCH", path: "/senders/{sender_id}", operationId: "PATCH_v3-senders-sender_id" },
  { method: "DELETE", path: "/senders/{sender_id}", operationId: "DELETE_v3-senders-sender_id" },
  {
    method: "POST",
    path: "/senders/{sender_id}/resend_verification",
    operationId: "POST_v3-senders-sender_id-resend_verification",
  },
  { method: "POST", path: "/sso/certificates", operationId: "POST_sso-certificates" },
  { method: "GET", path: "/sso/certificates/{cert_id}", operationId: "GET_sso-certificates-cert_id" },
  { method: "PATCH", path: "/sso/certificates/{cert_id}", operationId: "PATCH_sso-certificates-cert_id" },
  { method: "DELETE", path: "/sso/certificates/{cert_id}", operationId: "DELETE_sso-certificates-cert_id" },
  { method: "GET", path: "/sso/integrations", operationId: "GET_sso-integrations" },
  { method: "POST", path: "/sso/integrations", operationId: "POST_sso-integrations" },
  { method: "GET", path: "/sso/integrations/{id}", operationId: "GET_sso-integrations-id" },
  { method: "PATCH", path: "/sso/integrations/{id}", operationId: "PATCH_sso-integrations-id" },
  { method: "DELETE", path: "/sso/integrations/{id}", operationId: "DELETE_sso-integrations-id" },
  {
    method: "GET",
    path: "/sso/integrations/{integration_id}/certificates",
    operationId: "GET_sso-integrations-integration_id-certificates",
  },
  { method: "POST", path: "/sso/teammates", operationId: "POST_sso-teammates" },
  { method: "PATCH", path: "/sso/teammates/{username}", operationId: "PATCH_sso-teammates-username" },
  { method: "GET", path: "/stats", operationId: "GET_stats" },
  { method: "GET", path: "/subusers", operationId: "GET_subusers" },
  { method: "POST", path: "/subusers", operationId: "POST_subusers" },
  { method: "GET", path: "/subusers/reputations", operationId: "GET_subusers-reputations" },
  { method: "GET", path: "/subusers/stats", operationId: "GET_subusers-stats" },
  { method: "GET", path: "/subusers/stats/monthly", operationId: "GET_subusers-stats-monthly" },
  { method: "GET", path: "/subusers/stats/sums", operationId: "GET_subusers-stats-sums" },
  { method: "PATCH", path: "/subusers/{subuser_name}", operationId: "PATCH_subusers-subuser_name" },
  { method: "DELETE", path: "/subusers/{subuser_name}", operationId: "DELETE_subusers-subuser_name" },
  { method: "PUT", path: "/subusers/{subuser_name}/ips", operationId: "PUT_subusers-subuser_name-ips" },
  { method: "GET", path: "/subusers/{subuser_name}/monitor", operationId: "GET_subusers-subuser_name-monitor" },
  { method: "POST", path: "/subusers/{subuser_name}/monitor", operationId: "POST_subusers-subuser_name-monitor" },
  { method: "PUT", path: "/subusers/{subuser_name}/monitor", operationId: "PUT_subusers-subuser_name-monitor" },
  {
    method: "DELETE",
    path: "/subusers/{subuser_name}/monitor",
    operationId: "DELETE_subusers-subuser_name-monitor",
  },
  {
    method: "GET",
    path: "/subusers/{subuser_name}/stats/monthly",
    operationId: "GET_subusers-subuser_name-stats-monthly",
  },
  { method: "GET", path: "/suppression/blocks", operationId: "GET_suppression-blocks" },
  { method: "DELETE", path: "/suppression/blocks", operationId: "DELETE_suppression-blocks" },
  { method: "GET", path: "/suppression/blocks/{email}", operationId: "GET_suppression-blocks-email" },
  { method: "DELETE", path: "/suppression/blocks/{email}", operationId: "DELETE_suppression-blocks-email" },
  { method: "GET", path: "/suppression/bounces", operationId: "GET_suppression-bounces" },
  { method: "DELETE", path: "/suppression/bounces", operationId: "DELETE_suppression-bounces" },
  { method: "GET", path: "/suppression/bounces/{email}", operationId: "GET_suppression-bounces-email" },
  { method: "DELETE", path: "/suppression/bounces/{email}", operationId: "DELETE_suppression-bounces-email" },
  { method: "GET", path: "/suppression/invalid_emails", operationId: "GET_suppression-invalid_emails" },
  { method: "DELETE", path: "/suppression/invalid_emails", operationId: "DELETE_suppression-invalid_emails" },
  {
    method: "GET",
    path: "/suppression/invalid_emails/{email}",
    operationId: "GET_suppression-invalid_emails-email",
  },
  {
    method: "DELETE",
    path: "/suppression/invalid_emails/{email}",
    operationId: "DELETE_suppression-invalid_emails-email",
  },
  { method: "GET", path: "/suppression/spam_reports", operationId: "GET_suppression-spam_reports" },
  { method: "DELETE", path: "/suppression/spam_reports", operationId: "DELETE_suppression-spam_reports" },
  { method: "GET", path: "/suppression/spam_reports/{email}", operationId: "GET_suppression-spam_reports-email" },
  {
    method: "DELETE",
    path: "/suppression/spam_reports/{email}",
    operationId: "DELETE_suppression-spam_reports-email",
  },
  { method: "GET", path: "/suppression/unsubscribes", operationId: "GET_suppression-unsubscribes" },
  { method: "GET", path: "/teammates", operationId: "GET_v3-teammates" },
  { method: "POST", path: "/teammates", operationId: "POST_v3-teammates" },
  { method: "GET", path: "/teammates/pending", operationId: "GET_v3-teammates-pending" },
  { method: "DELETE", path: "/teammates/pending/{token}", operationId: "DELETE_v3-teammates-pending-token" },
  { method: "POST", path: "/teammates/pending/{token}/resend", operationId: "POST_v3-teammates-pending-token-resend" },
  { method: "GET", path: "/teammates/{username}", operationId: "GET_v3-teammates-username" },
  { method: "PATCH", path: "/teammates/{username}", operationId: "PATCH_v3-teammates-username" },
  { method: "DELETE", path: "/teammates/{username}", operationId: "DELETE_v3-teammates-username" },
  { method: "GET", path: "/templates", operationId: "GET_templates" },
  { method: "POST", path: "/templates", operationId: "POST_templates" },
  { method: "GET", path: "/templates/{template_id}", operationId: "GET_templates-template_id" },
  { method: "POST", path: "/templates/{template_id}", operationId: "POST_templates-template_id" },
  { method: "PATCH", path: "/templates/{template_id}", operationId: "PATCH_templates-template_id" },
  { method: "DELETE", path: "/templates/{template_id}", operationId: "DELETE_templates-template_id" },
  { method: "POST", path: "/templates/{template_id}/versions", operationId: "POST_templates-template_id-versions" },
  {
    method: "GET",
    path: "/templates/{template_id}/versions/{version_id}",
    operationId: "GET_templates-template_id-versions-version_id",
  },
  {
    method: "PATCH",
    path: "/templates/{template_id}/versions/{version_id}",
    operationId: "PATCH_templates-template_id-versions-version_id",
  },
  {
    method: "DELETE",
    path: "/templates/{template_id}/versions/{version_id}",
    operationId: "DELETE_templates-template_id-versions-version_id",
  },
  {
    method: "POST",
    path: "/templates/{template_id}/versions/{version_id}/activate",
    operationId: "POST_templates-template_id-versions-version_id-activate",
  },
  { method: "GET", path: "/tracking_settings", operationId: "GET_tracking_settings" },
  { method: "GET", path: "/tracking_settings/click", operationId: "GET_tracking_settings-click" },
  { method: "PATCH", path: "/tracking_settings/click", operationId: "PATCH_tracking_settings-click" },
  {
    method: "GET",
    path: "/tracking_settings/google_analytics",
    operationId: "GET_tracking_settings-google_analytics",
  },
  {
    method: "PATCH",
    path: "/tracking_settings/google_analytics",
    operationId: "PATCH_tracking_settings-google_analytics",
  },
  { method: "GET", path: "/tracking_settings/open", operationId: "GET_tracking_settings-open" },
  { method: "PATCH", path: "/tracking_settings/open", operationId: "PATCH_tracking_settings-open" },
  { method: "GET", path: "/tracking_settings/subscription", operationId: "GET_tracking_settings-subscription" },
  { method: "PATCH", path: "/tracking_settings/subscription", operationId: "PATCH_tracking_settings-subscription" },
  { method: "GET", path: "/user/account", operationId: "GET_user-account" },
  { method: "GET", path: "/user/credits", operationId: "GET_user-credits" },
  { method: "GET", path: "/user/email", operationId: "GET_user-email" },
  { method: "PUT", path: "/user/email", operationId: "PUT_user-email" },
  { method: "PUT", path: "/user/password", operationId: "PUT_user-password" },
  { method: "GET", path: "/user/profile", operationId: "GET_user-profile" },
  { method: "PATCH", path: "/user/profile", operationId: "PATCH_user-profile" },
  { method: "GET", path: "/user/scheduled_sends", operationId: "GET_user-scheduled_sends" },
  { method: "POST", path: "/user/scheduled_sends", operationId: "POST_user-scheduled_sends" },
  { method: "GET", path: "/user/scheduled_sends/{batch_id}", operationId: "GET_user-scheduled_sends-batch_id" },
  { method: "PATCH", path: "/user/scheduled_sends/{batch_id}", operationId: "PATCH_user-scheduled_sends-batch_id" },
  { method: "DELETE", path: "/user/scheduled_sends/{batch_id}", operationId: "DELETE_user-scheduled_sends-batch_id" },
  { method: "GET", path: "/user/settings/enforced_tls", operationId: "GET_user-settings-enforced_tls" },
  { method: "PATCH", path: "/user/settings/enforced_tls", operationId: "PATCH_user-settings-enforced_tls" },
  { method: "GET", path: "/user/username", operationId: "GET_user-username" },
  { method: "PUT", path: "/user/username", operationId: "PUT_user-username" },
  { method: "GET", path: "/user/webhooks/event/settings", operationId: "GET_user-webhooks-event-settings" },
  { method: "PATCH", path: "/user/webhooks/event/settings", operationId: "PATCH_user-webhooks-event-settings" },
  {
    method: "GET",
    path: "/user/webhooks/event/settings/signed",
    operationId: "GET_user-webhooks-event-settings-signed",
  },
  {
    method: "PATCH",
    path: "/user/webhooks/event/settings/signed",
    operationId: "PATCH_user-webhooks-event-settings-signed",
  },
  { method: "POST", path: "/user/webhooks/event/test", operationId: "POST_user-webhooks-event-test" },
  { method: "GET", path: "/user/webhooks/parse/settings", operationId: "GET_user-webhooks-parse-settings" },
  { method: "POST", path: "/user/webhooks/parse/settings", operationId: "POST_user-webhooks-parse-settings" },
  {
    method: "GET",
    path: "/user/webhooks/parse/settings/{hostname}",
    operationId: "GET_user-webhooks-parse-settings-hostname",
  },
  {
    method: "PATCH",
    path: "/user/webhooks/parse/settings/{hostname}",
    operationId: "PATCH_user-webhooks-parse-settings-hostname",
  },
  {
    method: "DELETE",
    path: "/user/webhooks/parse/settings/{hostname}",
    operationId: "DELETE_user-webhooks-parse-settings-hostname",
  },
  { method: "GET", path: "/user/webhooks/parse/stats", operationId: "GET_user-webhooks-parse-stats" },
  { method: "POST", path: "/validations/email", operationId: "POST_validations-email" },
  { method: "GET", path: "/verified_senders", operationId: "GET_verified_senders" },
  { method: "POST", path: "/verified_senders", operationId: "POST_verified_senders" },
  { method: "GET", path: "/verified_senders/domains", operationId: "GET_verified_senders-domains" },
  { method: "POST", path: "/verified_senders/resend/{id}", operationId: "POST_verified_senders-resend-id" },
  { method: "GET", path: "/verified_senders/steps_completed", operationId: "GET_verified_senders-steps_completed" },
  { method: "GET", path: "/verified_senders/verify/{token}", operationId: "GET_verified_senders-verify-token" },
  { method: "PATCH", path: "/verified_senders/{id}", operationId: "PATCH_verified_senders-id" },
  { method: "DELETE", path: "/verified_senders/{id}", operationId: "DELETE_verified_senders-id" },
  { method: "POST", path: "/whitelabel/dns/email", operationId: "POST_whitelabel-dns-email" },
  { method: "GET", path: "/whitelabel/domains", operationId: "GET_whitelabel-domains" },
  { method: "POST", path: "/whitelabel/domains", operationId: "POST_whitelabel-domains" },
  { method: "GET", path: "/whitelabel/domains/default", operationId: "GET_whitelabel-domains-default" },
  { method: "GET", path: "/whitelabel/domains/subuser", operationId: "GET_whitelabel-domains-subuser" },
  { method: "DELETE", path: "/whitelabel/domains/subuser", operationId: "DELETE_whitelabel-domains-subuser" },
  { method: "GET", path: "/whitelabel/domains/{domain_id}", operationId: "GET_whitelabel-domains-domain_id" },
  { method: "PATCH", path: "/whitelabel/domains/{domain_id}", operationId: "PATCH_whitelabel-domains-domain_id" },
  { method: "DELETE", path: "/whitelabel/domains/{domain_id}", operationId: "DELETE_whitelabel-domains-domain_id" },
  {
    method: "POST",
    path: "/whitelabel/domains/{domain_id}/subuser",
    operationId: "POST_whitelabel-domains-domain_id-subuser",
  },
  { method: "POST", path: "/whitelabel/domains/{id}/ips", operationId: "POST_whitelabel-domains-id-ips" },
  {
    method: "DELETE",
    path: "/whitelabel/domains/{id}/ips/{ip}",
    operationId: "DELETE_whitelabel-domains-id-ips-ip",
  },
  { method: "POST", path: "/whitelabel/domains/{id}/validate", operationId: "POST_whitelabel-domains-id-validate" },
  { method: "GET", path: "/whitelabel/ips", operationId: "GET_whitelabel-ips" },
  { method: "POST", path: "/whitelabel/ips", operationId: "POST_whitelabel-ips" },
  { method: "GET", path: "/whitelabel/ips/{id}", operationId: "GET_whitelabel-ips-id" },
  { method: "DELETE", path: "/whitelabel/ips/{id}", operationId: "DELETE_whitelabel-ips-id" },
  { method: "POST", path: "/whitelabel/ips/{id}/validate", operationId: "POST_whitelabel-ips-id-validate" },
  { method: "GET", path: "/whitelabel/links", operationId: "GET_whitelabel-links" },
  { method: "POST", path: "/whitelabel/links", operationId: "POST_whitelabel-links" },
  { method: "GET", path: "/whitelabel/links/default", operationId: "GET_whitelabel-links-default" },
  { method: "GET", path: "/whitelabel/links/subuser", operationId: "GET_whitelabel-links-subuser" },
  { method: "DELETE", path: "/whitelabel/links/subuser", operationId: "DELETE_whitelabel-links-subuser" },
  { method: "GET", path: "/whitelabel/links/{id}", operationId: "GET_whitelabel-links-id" },
  { method: "PATCH", path: "/whitelabel/links/{id}", operationId: "PATCH_whitelabel-links-id" },
  { method: "DELETE", path: "/whitelabel/links/{id}", operationId: "DELETE_whitelabel-links-id" },
  { method: "POST", path: "/whitelabel/links/{id}/validate", operationId: "POST_whitelabel-links-id-validate" },
  {
    method: "POST",
    path: "/whitelabel/links/{link_id}/subuser",
    operationId: "POST_whitelabel-links-link_id-subuser",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path or body parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Per-request input: path params, query params, JSON body and transport controls. */
export interface RequestInput {
  /** Values substituted into `{placeholder}` segments of the endpoint path. */
  path?: Record<string, ParamValue>;
  /** Query-string parameters (undefined/null values are dropped). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Additional per-call headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Parsed HTTP response returned by {@link OrchidClient.request}. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token used for the `Authorization` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "http://api.sendgrid.com/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

/** Header values must never smuggle CR/LF sequences. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Substitute `{name}` segments and percent-encode every provided value. */
export function fillPath(template: string, params: Record<string, ParamValue> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json") && !/^[[{]/.test(text.trim())) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Twilio SendGrid v3 Web API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SENDGRID_API_KEY });
 * const { data } = await client.get("/api_keys");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up an OpenAPI operation by operationId. */
  endpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const originUrl = new URL(base);
    if (originUrl.protocol !== "https:" && originUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${originUrl.protocol}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== originUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any OpenAPI operation by HTTP method and templated path. */
  async request<T = unknown>(
    method: string,
    path: string,
    input: RequestInput = {}
  ): Promise<ApiResponse<T>> {
    const upper = method.toUpperCase();
    if (!HTTP_METHODS.has(upper)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const url = this.buildUrl(fillPath(path, input.path), input.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${this.apiKey}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(input.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const data = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: data as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${url.pathname}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${upper} ${path}`);
  }

  /** Shorthand for a GET request. */
  get<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("GET", path, input);
  }

  /** Shorthand for a POST request. */
  post<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("POST", path, input);
  }

  /** Shorthand for a PUT request. */
  put<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", path, input);
  }

  /** Shorthand for a PATCH request. */
  patch<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("PATCH", path, input);
  }

  /** Shorthand for a DELETE request. */
  delete<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", path, input);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
