/**
 * TypeScript shapes for the Google PageSpeed Insights API v2 response model.
 *
 * Every interface mirrors a schema (or a nested property group) of
 * `specs/valid/apisguru-apis-googleapis.com-pagespeedonline-v2-openapi.json`.
 * All members are optional because the API omits empty values.
 */

/** A screen rectangle measured in CSS pixels. */
export interface PagespeedApiRect {
  height?: number;
  left?: number;
  top?: number;
  width?: number;
}

/** A single `{{PLACEHOLDER}}` argument of a localized format string. */
export interface PagespeedApiFormatArgument {
  key?: string;
  rects?: PagespeedApiRect[];
  secondary_rects?: PagespeedApiRect[];
  type?: string;
  value?: string;
}

/** A localized string with `{{FOO}}` placeholders resolved from `args`. */
export interface PagespeedApiFormatString {
  args?: PagespeedApiFormatArgument[];
  format?: string;
}

/** A base64 encoded screenshot plus its geometry. */
export interface PagespeedApiImage {
  data?: string;
  height?: number;
  key?: string;
  mime_type?: string;
  page_rect?: PagespeedApiRect;
  width?: number;
}

/** One URL entry inside a rule result block. */
export interface RuleResultUrl {
  details?: PagespeedApiFormatString[];
  result?: PagespeedApiFormatString;
}

/** A block of URLs sharing a heading. */
export interface RuleResultUrlBlock {
  header?: PagespeedApiFormatString;
  urls?: RuleResultUrl[];
}

/** The outcome of one PageSpeed rule. */
export interface RuleResult {
  groups?: string[];
  localizedRuleName?: string;
  ruleImpact?: number;
  summary?: PagespeedApiFormatString;
  urlBlocks?: RuleResultUrlBlock[];
}

/** Localized results keyed by rule identifier. */
export interface FormattedResults {
  locale?: string;
  ruleResults?: Record<string, RuleResult>;
}

/** Aggregate page statistics such as transferred bytes and resource counts. */
export interface PageStats {
  cssResponseBytes?: string;
  flashResponseBytes?: string;
  htmlResponseBytes?: string;
  imageResponseBytes?: string;
  javascriptResponseBytes?: string;
  numberCssResources?: number;
  numberHosts?: number;
  numberJsResources?: number;
  numberResources?: number;
  numberStaticResources?: number;
  otherResponseBytes?: string;
  textResponseBytes?: string;
  totalRequestBytes?: string;
}

/** A single rule group score (`SPEED` or `USABILITY`). */
export interface RuleGroup {
  score?: number;
}

/** PageSpeed engine version. */
export interface PageSpeedVersion {
  major?: number;
  minor?: number;
}

/** The `Result` schema returned by `GET /runPagespeed`. */
export interface Result {
  captchaResult?: string;
  formattedResults?: FormattedResults;
  id?: string;
  invalidRules?: string[];
  kind?: string;
  pageStats?: PageStats;
  responseCode?: number;
  ruleGroups?: Record<string, RuleGroup>;
  screenshot?: PagespeedApiImage;
  title?: string;
  version?: PageSpeedVersion;
}
