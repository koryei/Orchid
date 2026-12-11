/**
 * Shared public types for the TheTVDB v3 SDK.
 *
 * Keeping them in their own module means the runtime client only pays for the
 * code it actually ships: esbuild erases every declaration here.
 */

/** Query value accepted by the URL builder. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature so callers can inject any Web-Standard fetch. */
export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/** One documented OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options shared by every endpoint. */
export interface CallOptions {
  readonly language?: string;
  readonly token?: string;
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
}

/** Options accepted by the HEAD /series/{id} probe. */
export type HeadSeriesOptions = CallOptions;

/** Construction options for the client. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly fetch?: FetchLike;
  readonly token?: string;
  readonly apiKey?: string;
  readonly headers?: Record<string, string>;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Status and lower-cased headers returned by bodyless operations. */
export interface ResponseMeta {
  readonly status: number;
  readonly headers: Record<string, string>;
}

export interface Auth {
  apikey?: string;
  userkey?: string;
  username?: string;
}

export type LoginOptions = Auth;

export interface Token {
  token?: string;
}

export interface JSONErrors {
  invalidFilters?: string[];
  invalidLanguage?: string;
  invalidQueryParams?: string[];
}

export interface Language {
  abbreviation?: string;
  englishName?: string;
  id?: number;
  name?: string;
}

export interface LanguageData {
  data?: Language[];
}

export interface Links {
  first?: number;
  last?: number;
  next?: number;
  previous?: number;
}

export interface EpisodeLanguageInfo {
  episodeName?: string;
  overview?: string;
}

export interface Episode {
  absoluteNumber?: number;
  airedEpisodeNumber?: number;
  airedSeason?: number;
  airsAfterSeason?: number;
  airsBeforeEpisode?: number;
  airsBeforeSeason?: number;
  director?: string;
  directors?: string[];
  dvdChapter?: number;
  dvdDiscid?: string;
  dvdEpisodeNumber?: number;
  dvdSeason?: number;
  episodeName?: string;
  filename?: string;
  firstAired?: string;
  guestStars?: string[];
  id?: number;
  imdbId?: string;
  language?: EpisodeLanguageInfo;
  lastUpdated?: number;
  lastUpdatedBy?: string;
  overview?: string;
  productionCode?: string;
  seriesId?: string;
  showUrl?: string;
  siteRating?: number;
  siteRatingCount?: number;
  thumbAdded?: string;
  thumbAuthor?: number;
  thumbHeight?: string;
  thumbWidth?: string;
  writers?: string[];
}

export interface EpisodeRecordData {
  data?: Episode;
  errors?: JSONErrors;
}

export interface EpisodeDataQueryParams {
  data?: string[];
}

export interface FilterKeys {
  data?: string[];
}

export interface Series {
  added?: string;
  airsDayOfWeek?: string;
  airsTime?: string;
  aliases?: string[];
  banner?: string;
  firstAired?: string;
  genre?: string[];
  id?: number;
  imdbId?: string;
  lastUpdated?: number;
  network?: string;
  networkId?: string;
  overview?: string;
  rating?: string;
  runtime?: string;
  seriesId?: string;
  seriesName?: string;
  siteRating?: number;
  siteRatingCount?: number;
  slug?: string;
  status?: string;
  zap2itId?: string;
}

export interface SeriesData {
  data?: Series;
  errors?: JSONErrors;
}

export interface SeriesActorsData {
  id?: number;
  image?: string;
  imageAdded?: string;
  imageAuthor?: number;
  lastUpdated?: string;
  name?: string;
  role?: string;
  seriesId?: number;
  sortOrder?: number;
}

export interface SeriesActors {
  data?: SeriesActorsData[];
  errors?: JSONErrors;
}

export interface SeriesEpisodes {
  data?: Episode[];
  errors?: JSONErrors;
  links?: Links;
}

export type SeriesEpisodesQuery = SeriesEpisodes;

export interface SeriesEpisodesQueryParams {
  data?: string[];
}

export interface SeriesEpisodesQueryParamsInput {
  absoluteNumber?: string;
  airedSeason?: string;
  airedEpisode?: string;
  dvdSeason?: string;
  dvdEpisode?: string;
  imdbId?: string;
  page?: string;
}

export interface SeriesEpisodesSummary {
  airedEpisodes?: string;
  airedSeasons?: string[];
  dvdEpisodes?: string;
  dvdSeasons?: string[];
}

export interface SeriesImageQueryResult {
  fileName?: string;
  id?: number;
  keyType?: string;
  languageId?: number;
  ratingsInfo?: { average?: number; count?: number };
  resolution?: string;
  subKey?: string;
  thumbnail?: string;
}

export interface SeriesImageQueryResults {
  data?: SeriesImageQueryResult[];
  errors?: JSONErrors;
}

export interface SeriesImagesCount {
  fanart?: number;
  poster?: number;
  season?: number;
  seasonwide?: number;
  series?: number;
}

export interface SeriesImagesCounts {
  data?: SeriesImagesCount;
}

export interface SeriesImagesQueryParam {
  keyType?: string;
  languageId?: string;
  resolution?: string[];
  subKey?: string[];
}

export interface SeriesImagesQueryParams {
  data?: SeriesImagesQueryParam[];
}

export interface SeriesImagesQueryParamsInput {
  keyType?: string;
  resolution?: string;
  subKey?: string;
}

export interface SeriesSearchParams {
  name?: string;
  imdbId?: string;
  zap2itId?: string;
  slug?: string;
}

export interface SeriesSearchResult {
  aliases?: string[];
  banner?: string;
  firstAired?: string;
  id?: number;
  image?: string;
  network?: string;
  overview?: string;
  poster?: string;
  seriesName?: string;
  slug?: string;
  status?: string;
}

export interface SeriesSearchResults {
  data?: SeriesSearchResult[];
}

export interface MovieArtwork {
  artwork_type?: string;
  height?: number;
  id?: string;
  is_primary?: boolean;
  tags?: string;
  thumb_url?: string;
  url?: string;
  width?: number;
}

export interface MovieGenre {
  id?: number;
  name?: string;
  url?: string;
}

export interface MoviePeople {
  id?: string;
  imdb_id?: string;
  is_featured?: boolean;
  name?: string;
  people_facebook?: string;
  people_id?: string;
  people_image?: string;
  people_instagram?: string;
  people_twitter?: string;
  role?: string;
  role_image?: string;
}

export interface MovieReleaseDate {
  country?: string;
  date?: string;
  type?: string;
}

export interface MovieRemoteId {
  id?: string;
  source_id?: number;
  source_name?: string;
  source_url?: string;
  url?: string;
}

export interface MovieTrailer {
  name?: string;
  url?: string;
}

export interface MovieTranslation {
  is_primary?: boolean;
  language_code?: string;
  name?: string;
  overview?: string;
  tagline?: string;
}

export interface MoviePeopleSet {
  actors?: MoviePeople[];
  directors?: MoviePeople;
  producers?: MoviePeople;
  writers?: MoviePeople;
}

export interface Movie {
  artworks?: MovieArtwork[];
  genres?: MovieGenre[];
  id?: number;
  people?: MoviePeopleSet;
  release_dates?: MovieReleaseDate[];
  remoteids?: MovieRemoteId[];
  runtime?: number;
  trailers?: MovieTrailer[];
  translations?: MovieTranslation[];
  url?: string;
}

export interface Update {
  id?: number;
  lastUpdated?: number;
}

export interface UpdateData {
  data?: Update[];
  errors?: JSONErrors;
}

export interface UpdateDataQueryParams {
  data?: string[];
}

export interface UpdatedMovies {
  movies?: number[];
}

export interface UpdatedQueryParams {
  fromTime: string;
  toTime?: string;
}

export interface User {
  favoritesDisplaymode?: string;
  language?: string;
  userName?: string;
}

export interface UserData {
  data?: User;
}

export interface UserFavorites {
  favorites?: string[];
}

export interface UserFavoritesData {
  data?: UserFavorites;
  errors?: JSONErrors;
}

export interface UserRatings {
  rating?: number;
  ratingItemId?: number;
  ratingType?: string;
}

export interface UserRatingsData {
  data?: UserRatings[];
  errors?: JSONErrors;
  links?: Links;
}

export interface UserRatingsDataNoLinks {
  data?: UserRatings[];
}

export interface UserRatingsDataNoLinksEmptyArray {
  data?: unknown[];
}

export interface UserRatingsQueryParams {
  data?: string[];
}
