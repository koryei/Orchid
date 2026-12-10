/**
 * Wire types for the UK Parliament Treaties API v1, mirroring the
 * `components.schemas` of
 * `specs/valid/apisguru-apis-parliament.uk-treaties-v1-openapi.json`.
 */

/** Numeric identifier wrapper used by reference resources. */
export interface Link {
  href?: string | null;
  method?: string | null;
  rel?: string | null;
}

/** Parliamentary house a business item belongs to. */
export type House = "Commons" | "Lords";

/** Whether the parliamentary process on a treaty is concluded. */
export type ParliamentaryProcess = "NotConcluded" | "Concluded";

/** Ratification conclusion reached by Parliament. */
export type ParliamentaryConclusion = "NotConcluded" | "CanRatify" | "CantRatify";

/** Kind of treaty series membership. */
export type SeriesMembershipType =
  | "CountrySeriesMembership"
  | "EuropeanUnionSeriesMembership"
  | "MiscellaneousSeriesMembership";

/** A house participating in a business item. */
export interface BusinessItemHouse {
  house?: House;
  name?: string | null;
}

/** A single step in the treaty scrutiny procedure. */
export interface BusinessItem {
  businessItemUri?: string | null;
  houseId?: string | null;
  houseName?: string | null;
  houseUri?: string | null;
  houses?: BusinessItemHouse[] | null;
  id?: string | null;
  itemDate: string;
  link?: string | null;
  procedureStepId?: string | null;
  procedureStepUri?: string | null;
  sequence: number;
  stepName?: string | null;
  treatyId?: string | null;
  treatyUri?: string | null;
  workpackageProcedureUri?: string | null;
}

/** Resource envelope around a {@link BusinessItem}. */
export interface BusinessItemResource {
  links?: Link[] | null;
  value?: BusinessItem;
}

/** Paged collection of business items. */
export interface BusinessItemResourceCollection {
  items?: BusinessItemResource[] | null;
  itemsPerPage: number;
  links?: Link[] | null;
  totalResults: number;
}

/** Government department that owns a treaty. */
export interface Department {
  id: number;
  name?: string | null;
}

/** Government organisation that owns a treaty. */
export interface GovernmentOrganisation {
  id: number;
  name?: string | null;
}

/** Resource envelope around a {@link GovernmentOrganisation}. */
export interface GovernmentOrganisationResource {
  links?: Link[] | null;
  value?: GovernmentOrganisation;
}

/** Paged collection of government organisations. */
export interface GovernmentOrganisationResourceCollection {
  items?: GovernmentOrganisationResource[] | null;
  itemsPerPage: number;
  links?: Link[] | null;
  totalResults: number;
}

/** Treaty series membership entry. */
export interface SeriesMembership {
  description?: string | null;
  id: number;
}

/** Resource envelope around a {@link SeriesMembership}. */
export interface SeriesMembershipResource {
  links?: Link[] | null;
  value?: SeriesMembership;
}

/** Paged collection of series memberships. */
export interface SeriesMembershipResourceCollection {
  items?: SeriesMembershipResource[] | null;
  itemsPerPage: number;
  links?: Link[] | null;
  totalResults: number;
}

/** Series membership attached to a treaty. */
export interface TreatySeriesMembership {
  citation?: string | null;
  seriesMembershipType?: SeriesMembershipType;
  uri?: string | null;
}

/** A treaty laid before Parliament. */
export interface Treaty {
  commandPaperNumber?: number | null;
  commandPaperPrefix?: string | null;
  commonsLayingDate: string;
  countrySeriesItemCitation?: string | null;
  countrySeriesMembership?: string | null;
  debateScheduled?: string | null;
  europeanSeriesItemCitation?: string | null;
  europeanUnionSeriesMembership?: string | null;
  id?: string | null;
  layingBodyDepartment?: Department;
  layingBodyDepartmentId?: number | null;
  layingBodyName?: string | null;
  leadDepartment?: Department;
  leadGovernmentOrganisationDepartmentId?: number | null;
  leadGovernmentOrganisationGroupName?: string | null;
  lordsLayingDate: string;
  miscSeriesItemCitation?: string | null;
  miscellaneousSeriesMembership?: string | null;
  name?: string | null;
  parliamentaryConclusion?: ParliamentaryConclusion;
  treatySeriesMembership?: TreatySeriesMembership;
  uri?: string | null;
  webLink?: string | null;
}

/** Resource envelope around a {@link Treaty}. */
export interface TreatyResource {
  links?: Link[] | null;
  value?: Treaty;
}

/** Paged collection of treaties. */
export interface TreatyResourceCollection {
  items?: TreatyResource[] | null;
  itemsPerPage: number;
  links?: Link[] | null;
  totalResults: number;
}

/** Query filters accepted by `GET /api/Treaty`. */
export interface TreatyListQuery {
  SearchText?: string;
  GovernmentOrganisationId?: number;
  Series?: SeriesMembershipType;
  ParliamentaryProcess?: ParliamentaryProcess;
  DebateScheduled?: boolean;
  MotionToNotRatify?: boolean;
  RecommendedNotRatify?: boolean;
  House?: House;
  Skip?: number;
  Take?: number;
}
