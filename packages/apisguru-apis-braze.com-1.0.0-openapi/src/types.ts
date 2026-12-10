/**
 * Typed data model for the Braze REST API (v1.0.0).
 *
 * Every interface mirrors the JSON payloads documented by the published
 * Postman-derived OpenAPI document. All fields are optional because Braze
 * omits empty values from its responses.
 */

/** Envelope shared by every successful Braze REST response. */
export interface BrazeMessage {
  /** Status of the request; `success` when completed without errors. */
  message?: string;
}

/** Identifier of a Braze object as used by the export endpoints. */
export interface BrazeIdentifier {
  id?: string;
  name?: string;
  tags?: string[];
}

/** A single point in a campaign analytics time series. */
export interface CampaignDataPoint {
  /** ISO 8601 timestamp of the bucket. */
  time?: string;
  conversions?: number;
  conversions_by_send_time?: number;
  conversions1?: number;
  conversions1_by_send_time?: number;
  conversions2?: number;
  conversions2_by_send_time?: number;
  conversions3?: number;
  conversions3_by_send_time?: number;
  unique_recipients?: number;
  revenue?: number;
  /** Per-channel message statistics keyed by channel name. */
  messages?: Record<string, MessageStat[]>;
}

/** Statistics for one message variation of one channel. */
export interface MessageStat {
  variation_name?: string;
  sent?: number;
  delivered?: number;
  undelivered?: number;
  delivery_failed?: number;
  direct_opens?: number;
  total_opens?: number;
  unique_opens?: number;
  opens?: number;
  bounces?: number;
  body_clicks?: number;
  clicks?: number;
  unique_clicks?: number;
  unsubscribes?: number;
  reported_spam?: number;
  errors?: number;
  impressions?: number;
  first_button_clicks?: number;
  second_button_clicks?: number;
  revenue?: number;
  unique_recipients?: number;
  conversions?: number;
  conversions_by_send_time?: number;
  conversions1?: number;
  conversions1_by_send_time?: number;
  conversions2?: number;
  conversions2_by_send_time?: number;
  conversions3?: number;
  conversions3_by_send_time?: number;
}

/** Response of `GET /campaigns/data_series`. */
export interface CampaignDataSeriesResponse extends BrazeMessage {
  data?: CampaignDataPoint[];
}

/** A message variation's configuration inside campaign details. */
export interface CampaignMessageDetails {
  channel?: string;
  name?: string;
  alert?: string;
  subject?: string;
  body?: string;
  from?: string;
  reply_to?: string;
  title?: string;
  url?: string;
  type?: string;
  method?: string;
  headers?: Record<string, string>;
  subscription_group_id?: string;
  extras?: Record<string, unknown>;
}

/** A conversion behaviour configured on a campaign. */
export interface ConversionBehavior {
  type?: string;
  window?: number;
  product?: string;
  custom_event_name?: string;
  app_ids?: string[] | null;
}

/** Response of `GET /campaigns/details`. */
export interface CampaignDetailsResponse extends BrazeMessage {
  created_at?: string;
  updated_at?: string;
  archived?: boolean;
  draft?: boolean;
  name?: string;
  description?: string;
  schedule_type?: string;
  channels?: string[];
  first_sent?: string;
  last_sent?: string;
  tags?: string[];
  messages?: Record<string, CampaignMessageDetails>;
  conversion_behaviors?: ConversionBehavior[];
}

/** A campaign entry of the campaign list endpoint. */
export interface CampaignSummary {
  id?: string;
  last_edited?: string;
  name?: string;
  is_api_campaign?: boolean;
  tags?: string[];
}

/** Response of `GET /campaigns/list`. */
export interface CampaignListResponse extends BrazeMessage {
  campaigns?: CampaignSummary[];
}

/** Totals of a Canvas stat bucket. */
export interface CanvasTotalStats {
  revenue?: number;
  conversions?: number;
  conversions_by_entry_time?: number;
  entries?: number;
}

/** Per-variant statistics of a Canvas. */
export interface CanvasVariantStats {
  name?: string;
  revenue?: number;
  conversions?: number;
  conversions_by_entry_time?: number;
  entries?: number;
}

/** Per-step statistics of a Canvas. */
export interface CanvasStepStats {
  name?: string;
  revenue?: number;
  conversions?: number;
  conversions_by_entry_time?: number;
  messages?: Record<string, MessageStat[]>;
}

/** One time bucket of the Canvas data series. */
export interface CanvasDataPoint {
  time?: string;
  total_stats?: CanvasTotalStats;
  variant_stats?: Record<string, CanvasVariantStats>;
  step_stats?: Record<string, CanvasStepStats>;
}

/** Response of `GET /canvas/data_series`. */
export interface CanvasDataSeriesResponse extends BrazeMessage {
  data?: {
    name?: string;
    stats?: CanvasDataPoint[];
  };
}

/** Response of `GET /canvas/data_summary`. */
export interface CanvasDataSummaryResponse extends BrazeMessage {
  data?: {
    name?: string;
    total_stats?: CanvasTotalStats;
    variant_stats?: Record<string, CanvasVariantStats>;
    step_stats?: Record<string, CanvasStepStats>;
  };
}

/** A variant of a Canvas. */
export interface CanvasVariant {
  name?: string;
  id?: string;
  first_step_ids?: string[];
  first_step_id?: string;
}

/** A step of a Canvas. */
export interface CanvasStep {
  name?: string;
  id?: string;
  next_step_ids?: string[];
  channels?: string[];
  messages?: Record<string, CampaignMessageDetails>;
}

/** Response of `GET /canvas/details`. */
export interface CanvasDetailsResponse extends BrazeMessage {
  created_at?: string;
  updated_at?: string;
  name?: string;
  description?: string;
  archived?: boolean;
  draft?: boolean;
  schedule_type?: string;
  first_entry?: string;
  last_entry?: string;
  channels?: string[];
  variants?: CanvasVariant[];
  tags?: string[];
  steps?: CanvasStep[];
}

/** A Canvas entry of the Canvas list endpoint. */
export interface CanvasSummary {
  id?: string;
  last_edited?: string;
  name?: string;
  tags?: string[];
}

/** Response of `GET /canvas/list`. */
export interface CanvasListResponse extends BrazeMessage {
  canvases?: CanvasSummary[];
}

/** Recipient object accepted by the messaging endpoints. */
export interface Recipient {
  external_user_id?: string;
  user_alias?: string | Record<string, string>;
  trigger_properties?: Record<string, unknown>;
  canvas_entry_properties?: Record<string, unknown>;
}

/** Connected audience filter accepted by the messaging endpoints. */
export interface AudienceFilter {
  AND?: Record<string, unknown>[];
  OR?: Record<string, unknown>[];
  custom_attribute?: Record<string, unknown>;
  push_subscription_status?: Record<string, unknown>;
  email_subscription_status?: Record<string, unknown>;
  last_used_app?: Record<string, unknown>;
}

/** Schedule object accepted by the messaging endpoints.
 * Named to avoid clashing with the Web Standards `RequestInit.schedule`.
 */
export interface ScheduleSpec {
  time?: string;
  in_local_time?: boolean;
  at_optimal_time?: boolean;
}

/** Request body of `POST /canvas/trigger/schedule/create`. */
export interface ScheduleCanvasRequest {
  canvas_id?: string;
  send_id?: string;
  recipients?: Recipient[];
  audience?: AudienceFilter;
  broadcast?: boolean;
  trigger_properties?: Record<string, unknown>;
  canvas_entry_properties?: Record<string, unknown>;
  schedule?: ScheduleSpec;
}

/** Response of the scheduling endpoints. */
export interface ScheduleResponse extends BrazeMessage {
  schedule_id?: string;
  send_id?: string;
  dispatch_id?: string;
}

/** Response of `GET /content_blocks/info`. */
export interface ContentBlockInfoResponse extends BrazeMessage {
  content_block_id?: string;
  name?: string;
  content?: string;
  description?: string;
  content_type?: string;
  tags?: string[];
  created_at?: string;
  last_edited?: string;
  inclusion_count?: number;
  inclusion_data?: unknown[];
}

/** A content block entry of the content block list endpoint. */
export interface ContentBlockSummary {
  content_block_id?: string;
  name?: string;
  content_type?: string;
  liquid_tag?: string;
  inclusion_count?: number;
  created_at?: string;
  last_edited?: string;
  tags?: string[];
}

/** Response of `GET /content_blocks/list`. */
export interface ContentBlockListResponse {
  count?: number;
  content_blocks?: ContentBlockSummary[];
}

/** A hard bounced email address. */
export interface HardBounce {
  email?: string;
  hard_bounced_at?: string;
}

/** Response of `GET /email/hard_bounces`. */
export interface HardBounceResponse extends BrazeMessage {
  emails?: HardBounce[];
}

/** Response of `GET /email/unsubscribes`. */
export interface EmailUnsubscribeResponse extends BrazeMessage {
  emails?: string[];
  total_count?: number;
}

/** One bucket of the custom event analytics series. */
export interface EventDataPoint {
  time?: string;
  count?: number;
}

/** Response of `GET /events/data_series`. */
export interface EventDataSeriesResponse extends BrazeMessage {
  data?: EventDataPoint[];
}

/** Response of `GET /events/list`. */
export interface EventListResponse extends BrazeMessage {
  events?: string[];
}

/** One bucket of the news feed card analytics series. */
export interface FeedDataPoint {
  time?: string;
  clicks?: number;
  impressions?: number;
  unique_clicks?: number;
  unique_impressions?: number;
}

/** Response of `GET /feed/data_series`. */
export interface FeedDataSeriesResponse extends BrazeMessage {
  data?: FeedDataPoint[];
}

/** Response of `GET /feed/details`. */
export interface FeedDetailsResponse extends BrazeMessage {
  created_at?: string;
  updated_at?: string;
  name?: string;
  publish_at?: string;
  end_at?: string;
  tags?: string[];
  title?: string;
  image_url?: string;
  extras?: Record<string, unknown>;
  description?: string;
  archived?: boolean;
  draft?: boolean;
}

/** A news feed card entry of the card list endpoint. */
export interface FeedCardSummary {
  id?: string;
  type?: string;
  title?: string;
  tags?: string[];
}

/** Response of `GET /feed/list`. */
export interface FeedListResponse extends BrazeMessage {
  cards?: FeedCardSummary[];
}

/** One bucket of a KPI series. */
export interface KpiDataPoint {
  time?: string;
  dau?: number;
  mau?: number;
  new_users?: number;
  uninstalls?: number;
}

/** Response of the KPI data series endpoints. */
export interface KpiDataSeriesResponse extends BrazeMessage {
  data?: KpiDataPoint[];
}

/** A scheduled campaign or Canvas entry. */
export interface ScheduledBroadcast {
  name?: string;
  id?: string;
  type?: string;
  tags?: string[];
  next_send_time?: string;
  schedule_type?: string;
}

/** Response of `GET /messages/scheduled_broadcasts`. */
export interface ScheduledBroadcastsResponse {
  scheduled_broadcasts?: ScheduledBroadcast[];
}

/** One bucket of the segment size series. */
export interface SegmentDataPoint {
  time?: string;
  size?: number;
}

/** Response of `GET /segments/data_series`. */
export interface SegmentDataSeriesResponse extends BrazeMessage {
  data?: SegmentDataPoint[];
}

/** Response of `GET /segments/details`. */
export interface SegmentDetailsResponse extends BrazeMessage {
  created_at?: string;
  updated_at?: string;
  name?: string;
  description?: string;
  text_description?: string;
  tags?: string[];
}

/** A segment entry of the segment list endpoint. */
export interface SegmentSummary {
  id?: string;
  name?: string;
  analytics_tracking_enabled?: boolean;
  tags?: string[];
}

/** Response of `GET /segments/list`. */
export interface SegmentListResponse extends BrazeMessage {
  segments?: SegmentSummary[];
}

/** One entry of the send analytics series. */
export interface SendDataPoint {
  variation_name?: string;
  sent?: number;
  delivered?: number;
  undelivered?: number;
  delivery_failed?: number;
  direct_opens?: number;
  total_opens?: number;
  bounces?: number;
  body_clicks?: number;
  revenue?: number;
  unique_recipients?: number;
  conversions?: number;
  conversions_by_send_time?: number;
  conversions1?: number;
  conversions1_by_send_time?: number;
  conversions2?: number;
  conversions2_by_send_time?: number;
  conversions3?: number;
  conversions3_by_send_time?: number;
}

/** Response of `GET /sends/data_series`. */
export interface SendDataSeriesResponse extends BrazeMessage {
  data?: SendDataPoint[];
}

/** One bucket of the session analytics series. */
export interface SessionDataPoint {
  time?: string;
  sessions?: number;
}

/** Response of `GET /sessions/data_series`. */
export interface SessionDataSeriesResponse extends BrazeMessage {
  data?: SessionDataPoint[];
}

/** Response of `GET /subscription/status/get`. */
export interface SubscriptionStatusResponse extends BrazeMessage {
  status?: Record<string, string>;
}

/** A subscription group state entry. */
export interface SubscriptionGroupState {
  subscription_group_id?: string;
  subscription_status?: string;
  channel?: string;
}

/** Response of `GET /subscription/user/status`. */
export interface SubscriptionUserStatusResponse extends BrazeMessage {
  users?: Array<{
    external_id?: string;
    email?: string;
    phone?: string;
    subscription_groups?: SubscriptionGroupState[];
  }>;
  total_count?: number;
}

/** Response of `GET /templates/email/info`. */
export interface EmailTemplateInfoResponse extends BrazeMessage {
  email_template_id?: string;
  template_name?: string;
  created_at?: string;
  updated_at?: string;
  tags?: string[];
  subject?: string;
  body?: string;
  plaintext_body?: string;
  should_inline_css?: boolean;
}

/** An email template entry of the template list endpoint. */
export interface EmailTemplateSummary {
  email_template_id?: string;
  template_name?: string;
  created_at?: string;
  updated_at?: string;
  tags?: string[];
}

/** Response of `GET /templates/email/list`. */
export interface EmailTemplateListResponse {
  count?: number;
  templates?: EmailTemplateSummary[];
}
