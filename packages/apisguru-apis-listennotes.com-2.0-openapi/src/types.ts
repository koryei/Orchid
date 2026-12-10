/**
 * Response and parameter shapes for the Listen Notes Podcast API v2
 * (`apisguru-apis-listennotes.com-2.0-openapi`).
 *
 * Every interface mirrors a schema of the OpenAPI document. Optional properties
 * model the nullable fields the upstream document leaves untyped.
 */

/** One podcast genre. */
export interface Genre {
  id?: number;
  name?: string;
  parent_id?: number;
}

/** Minimal podcast metadata. */
export interface PodcastMinimum {
  id?: string;
  image?: string;
  listen_score?: number;
  listen_score_global_rank?: string;
  listennotes_url?: string;
  publisher?: string;
  thumbnail?: string;
  title?: string;
}

/** Social handles and urls attached to a podcast. */
export interface PodcastExtra {
  amazon_music_url?: string;
  facebook_handle?: string;
  google_url?: string;
  instagram_handle?: string;
  linkedin_url?: string;
  patreon_handle?: string;
  spotify_url?: string;
  twitter_handle?: string;
  url1?: string;
  url2?: string;
  url3?: string;
  wechat_handle?: string;
  youtube_url?: string;
}

/** Collaboration interests of a podcast. */
export interface PodcastLookingFor {
  cohosts?: boolean;
  cross_promotion?: boolean;
  guests?: boolean;
  sponsors?: boolean;
}

/** Full podcast metadata without episodes. */
export interface PodcastSimple extends PodcastMinimum {
  audio_length_sec?: number;
  country?: string;
  description?: string;
  earliest_pub_date_ms?: number;
  email?: string;
  explicit_content?: boolean;
  extra?: PodcastExtra;
  genre_ids?: number[];
  is_claimed?: boolean;
  itunes_id?: number;
  language?: string;
  latest_episode_id?: string;
  latest_pub_date_ms?: number;
  looking_for?: PodcastLookingFor;
  rss?: string;
  total_episodes?: number;
  type?: "episodic" | "serial";
  update_frequency_hours?: number;
  website?: string;
}

/** Minimal episode metadata. */
export interface EpisodeMinimum {
  audio?: string;
  audio_length_sec?: number;
  description?: string;
  explicit_content?: boolean;
  id?: string;
  image?: string;
  link?: string;
  listennotes_edit_url?: string;
  listennotes_url?: string;
  maybe_audio_invalid?: boolean;
  pub_date_ms?: number;
  thumbnail?: string;
  title?: string;
}

/** Episode metadata bundled with its podcast summary. */
export interface EpisodeSimple extends EpisodeMinimum {
  podcast?: PodcastMinimum;
}

/** Detailed episode metadata. */
export interface EpisodeFull extends EpisodeMinimum {
  podcast?: PodcastSimple;
  transcript?: string;
}

/** Detailed podcast metadata including a page of episodes. */
export interface PodcastFull extends PodcastSimple {
  episodes?: EpisodeMinimum[];
  next_episode_pub_date?: number;
}

/** A best-podcasts page. */
export interface BestPodcastsResponse {
  has_next: boolean;
  has_previous: boolean;
  id: number;
  listennotes_url: string;
  name: string;
  next_page_number: number;
  page_number: number;
  parent_id: number;
  podcasts: PodcastSimple[];
  previous_page_number: number;
  total: number;
}

/** A curated list summary. */
export interface CuratedListSimple {
  description?: string;
  id?: string;
  listennotes_url?: string;
  podcasts?: PodcastMinimum[];
  pub_date_ms?: number;
  source_domain?: string;
  source_url?: string;
  title?: string;
  total?: number;
}

/** A curated list with complete podcast metadata. */
export interface CuratedListFull {
  description?: string;
  id?: string;
  listennotes_url?: string;
  podcasts?: PodcastSimple[];
  pub_date_ms?: number;
  source_domain?: string;
  source_url?: string;
  title?: string;
  total?: number;
}

/** A page of curated lists. */
export interface GetCuratedPodcastsResponse {
  curated_lists: CuratedListSimple[];
  has_next: boolean;
  has_previous: boolean;
  next_page_number: number;
  page_number: number;
  previous_page_number: number;
  total: number;
}

/** Form body of `POST /episodes`. */
export interface GetEpisodesInBatchForm {
  /** Comma-separated list of episode ids. */
  ids: string;
}

/** Response of `POST /episodes`. */
export interface GetEpisodesInBatchResponse {
  episodes: EpisodeSimple[];
}

/** Form body of `POST /podcasts`. */
export interface GetPodcastsInBatchForm {
  ids?: string;
  itunes_ids?: string;
  next_episode_pub_date?: number;
  rsses?: string;
  show_latest_episodes?: 0 | 1;
  spotify_ids?: string;
}

/** Response of `POST /podcasts`. */
export interface GetPodcastsInBatchResponse {
  latest_episodes?: EpisodeSimple[];
  podcasts: PodcastSimple[];
}

/** Form body of `POST /podcasts/submit`. */
export interface SubmitPodcastForm {
  /** A valid email address notified once the podcast is accepted. */
  email?: string;
  /** A valid podcast rss url. */
  rss: string;
}

/** Response of `POST /podcasts/submit`. */
export interface SubmitPodcastResponse {
  podcast: PodcastMinimum;
  status: "found" | "in review" | "rejected";
}

/** Response of `DELETE /podcasts/{id}`. */
export interface DeletePodcastResponse {
  status: "deleted" | "in review";
}

/** Response of `GET /podcasts/{id}/audience`. */
export interface PodcastAudienceResponse {
  by_regions?: { ratio?: string; region?: string }[];
}

/** Response of `GET /podcasts/domains/{domain_name}`. */
export interface PodcastDomainResponse {
  has_next?: boolean;
  has_previous?: boolean;
  next_page_number?: number;
  page_number?: number;
  podcasts?: PodcastSimple[];
  previous_page_number?: number;
}

/** Response of `GET /genres`. */
export interface GetGenresResponse {
  genres: Genre[];
}

/** Response of `GET /languages`. */
export interface GetLanguagesResponse {
  languages: string[];
}

/** Response of `GET /regions`. */
export interface GetRegionsResponse {
  regions: Record<string, string>;
}

/** Response of `GET /related_searches`. */
export interface RelatedSearchesResponse {
  terms: string[];
}

/** Response of `GET /trending_searches`. */
export interface TrendingSearchesResponse {
  terms: string[];
}

/** Response of `GET /spellcheck`. */
export interface SpellCheckResponse {
  corrected_text_html: string;
  tokens: { offset?: number; suggestion?: string; token?: string }[];
}

/** Response of `GET /episodes/{id}/recommendations`. */
export interface GetEpisodeRecommendationsResponse {
  recommendations: EpisodeSimple[];
}

/** Response of `GET /podcasts/{id}/recommendations`. */
export interface GetPodcastRecommendationsResponse {
  recommendations: PodcastSimple[];
}

/** Typeahead podcast suggestion. */
export interface PodcastTypeaheadResult {
  explicit_content?: boolean;
  id?: string;
  image?: string;
  publisher_highlighted?: string;
  publisher_original?: string;
  thumbnail?: string;
  title_highlighted?: string;
  title_original?: string;
}

/** Response of `GET /typeahead`. */
export interface TypeaheadResponse {
  genres?: Genre[];
  podcasts?: PodcastTypeaheadResult[];
  terms: string[];
}

/** An episode hit of a full-text search. */
export interface EpisodeSearchResult {
  audio?: string;
  audio_length_sec?: number;
  description_highlighted?: string;
  description_original?: string;
  explicit_content?: boolean;
  id?: string;
  image?: string;
  itunes_id?: number;
  link?: string;
  listennotes_url?: string;
  podcast?: PodcastTypeaheadResult & { genre_ids?: number[] };
  pub_date_ms?: number;
  rss?: string;
  thumbnail?: string;
  title_highlighted?: string;
  title_original?: string;
  transcripts_highlighted?: string[];
}

/** A podcast hit of a full-text search. */
export interface PodcastSearchResult {
  audio_length_sec?: number;
  description_highlighted?: string;
  description_original?: string;
  earliest_pub_date_ms?: number;
  email?: string;
  explicit_content?: boolean;
  genre_ids?: number[];
  id?: string;
  image?: string;
  itunes_id?: number;
  latest_episode_id?: string;
  latest_pub_date_ms?: number;
  listen_score?: number;
  listen_score_global_rank?: string;
  listennotes_url?: string;
  publisher_highlighted?: string;
  publisher_original?: string;
  rss?: string;
  thumbnail?: string;
  title_highlighted?: string;
  title_original?: string;
  total_episodes?: number;
  update_frequency_hours?: number;
  website?: string;
}

/** A curated-list hit of a full-text search. */
export interface CuratedListSearchResult {
  description_highlighted?: string;
  description_original?: string;
  id?: string;
  listennotes_url?: string;
  podcasts?: PodcastMinimum[];
  pub_date_ms?: number;
  source_domain?: string;
  source_url?: string;
  title_highlighted?: string;
  title_original?: string;
  total?: number;
}

/** One hit of a full-text search. */
export type SearchResult = EpisodeSearchResult | PodcastSearchResult | CuratedListSearchResult;

/** Response of `GET /search`. */
export interface SearchResponse {
  count?: number;
  next_offset?: number;
  results?: SearchResult[];
  took?: number;
  total?: number;
}

/** A custom audio item inside a playlist. */
export interface CustomAudio {
  audio?: string;
  audio_length_sec?: number;
  image?: string;
  pub_date_ms?: number;
  thumbnail?: string;
  title?: string;
}

/** A deleted episode or podcast. */
export interface DeletedItem {
  error?: string;
  id?: string;
  status?: string;
  title?: string;
}

/** An item of a playlist. */
export interface PlaylistItem {
  added_at_ms?: number;
  data?: EpisodeSimple | PodcastSimple | CustomAudio | DeletedItem;
  id?: number;
  notes?: string;
  type?: "episode" | "custom_audio" | "podcast";
}

/** A playlist with its items. */
export interface PlaylistResponse {
  description?: string;
  id?: string;
  image?: string;
  items?: PlaylistItem[];
  last_timestamp_ms?: number;
  listennotes_url?: string;
  name?: string;
  thumbnail?: string;
  total?: number;
  total_audio_length_sec?: number;
  type?: "episode_list" | "podcast_list";
  visibility?: "public" | "unlisted" | "private";
}

/** One playlist of `GET /playlists`. */
export interface PlaylistSummary {
  description?: string;
  episode_count?: number;
  id?: string;
  image?: string;
  last_timestamp_ms?: number;
  listennotes_url?: string;
  name?: string;
  podcast_count?: number;
  thumbnail?: string;
  total_audio_length_sec?: number;
  visibility?: "public" | "unlisted" | "private";
}

/** Response of `GET /playlists`. */
export interface PlaylistsResponse {
  has_next?: boolean;
  has_previous?: boolean;
  next_page_number?: number;
  page_number?: number;
  playlists?: PlaylistSummary[];
  previous_page_number?: number;
  total?: number;
}

/** Query parameters of `GET /search`, all optional except `q`. */
export interface SearchParams {
  q: string;
  sort_by_date?: 0 | 1;
  type?: "episode" | "podcast" | "curated";
  offset?: number;
  len_min?: number;
  len_max?: number;
  episode_count_min?: number;
  episode_count_max?: number;
  update_freq_min?: number;
  update_freq_max?: number;
  genre_ids?: string;
  published_before?: number;
  published_after?: number;
  only_in?: string;
  language?: string;
  region?: string;
  ocid?: string;
  ncid?: string;
  safe_mode?: 0 | 1;
  unique_podcasts?: 0 | 1;
  page_size?: number;
}

/** Query parameters of `GET /best_podcasts`. */
export interface BestPodcastsParams {
  genre_id?: string;
  page?: number;
  region?: string;
  publisher_region?: string;
  language?: string;
  sort?: "recent_added_first" | "oldest_added_first" | "recent_published_first" | "oldest_published_first" | "listen_score";
  safe_mode?: 0 | 1;
}

/** Query parameters of `GET /episodes/{id}`. */
export interface EpisodeByIdParams {
  show_transcript?: 0 | 1;
}

/** Query parameters of `GET /podcasts/{id}`. */
export interface PodcastByIdParams {
  next_episode_pub_date?: number;
  sort?: "recent_first" | "oldest_first";
}

/** Query parameters of `DELETE /podcasts/{id}`. */
export interface DeletePodcastParams {
  reason?: string;
}

/** Query parameters of `GET /playlists/{id}`. */
export interface PlaylistByIdParams {
  type?: "episode_list" | "podcast_list";
  last_timestamp_ms?: number;
  sort?: "recent_added_first" | "oldest_added_first" | "recent_published_first" | "oldest_published_first";
}

/** Query parameters of `GET /playlists`. */
export interface PlaylistsParams {
  sort?: "recent_added_first" | "oldest_added_first" | "name_a_to_z" | "name_z_to_a";
  page?: number;
}
