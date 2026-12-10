/**
 * TypeScript types mirroring the component schemas of the UK Parliament
 * Statutory Instruments API v1 OpenAPI document.
 */

/** House of Parliament filter value. */
export type House = "Commons" | "Lords";

/** Kind of laid paper a business item refers to. */
export type LaidPaperType = "StatutoryInstrument" | "ProposedNegative";

/** Whether the parliamentary process for an instrument is concluded. */
export type ParliamentaryProcess = "NotConcluded" | "Concluded";

/** Statutory instrument type filter value. */
export type StatutoryInstrumentType = "DraftAffirmative" | "DraftNegative" | "MadeAffirmative" | "MadeNegative";

/** Hypermedia link attached to a resource. */
export interface Link {
  href?: string | null;
  method?: string | null;
  rel?: string | null;
}

/** RFC 7807 problem details payload returned on failures. */
export interface ProblemDetails {
  detail?: string | null;
  instance?: string | null;
  status?: number | null;
  title?: string | null;
  type?: string | null;
  [key: string]: unknown;
}

/** Department reference embedded in laying bodies and papers. */
export interface Department {
  departmentId?: number | null;
  id?: string | null;
  name?: string | null;
}

/** Minimal summary of a laid paper. */
export interface LaidPaperSummary {
  id?: string | null;
  name?: string | null;
}

/** Procedure summary attached to papers. */
export interface Procedure {
  id?: string | null;
  name?: string | null;
  uri?: string | null;
}

/** Procedure with its narrative description. */
export interface ProcedureDetails extends Procedure {
  description?: string | null;
}

/** House membership of a business item. */
export interface BusinessItemHouse {
  house?: House;
  name?: string | null;
}

/** A parliamentary business item for a laid paper. */
export interface BusinessItem {
  businessItemUri?: string | null;
  houseId?: string | null;
  houseName?: string | null;
  houseUri?: string | null;
  houses?: BusinessItemHouse[] | null;
  id?: string | null;
  itemDate?: string | null;
  laidPaperType?: LaidPaperType;
  link?: string | null;
  procedureStepId?: string | null;
  procedureStepUri?: string | null;
  sequence: number;
  statutoryInstrumentId?: string | null;
  statutoryInstrumentUri?: string | null;
  stepName?: string | null;
  workpackageProcedureUri?: string | null;
}

/** Business item wrapped with hypermedia links. */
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

/** An organisation that lays statutory instruments. */
export interface LayingBody {
  departmentId?: number | null;
  id?: string | null;
  name?: string | null;
}

/** Laying body wrapped with hypermedia links. */
export interface LayingBodyResource {
  links?: Link[] | null;
  value?: LayingBody;
}

/** Paged collection of laying bodies. */
export interface LayingBodyResourceCollection {
  items?: LayingBodyResource[] | null;
  itemsPerPage: number;
  links?: Link[] | null;
  totalResults: number;
}

/** Procedure wrapped with hypermedia links. */
export interface ProcedureResource {
  links?: Link[] | null;
  value?: Procedure;
}

/** Procedure details wrapped with hypermedia links. */
export interface ProcedureDetailsResource {
  links?: Link[] | null;
  value?: ProcedureDetails;
}

/** Paged collection of procedures. */
export interface ProcedureResourceCollection {
  items?: ProcedureResource[] | null;
  itemsPerPage: number;
  links?: Link[] | null;
  totalResults: number;
}

/** A proposed negative statutory instrument. */
export interface ProposedNegativeStatutoryInstrument {
  commonsLayingDate?: string | null;
  commonsPublishedDate?: string | null;
  departmentId?: number | null;
  id?: string | null;
  layingBodyDepartment?: Department;
  layingBodyId?: string | null;
  layingBodyName?: string | null;
  link?: string | null;
  lordsLayingDate?: string | null;
  lordsPublishedDate?: string | null;
  name?: string | null;
  procedure?: Procedure;
  procedureName?: string | null;
  procedureUri?: string | null;
  statutoryInstrument?: LaidPaperSummary;
  statutoryInstrumentPaperId?: string | null;
  statutoryInstrumentPaperName?: string | null;
  uri?: string | null;
}

/** Proposed negative statutory instrument wrapped with hypermedia links. */
export interface ProposedNegativeStatutoryInstrumentResource {
  links?: Link[] | null;
  value?: ProposedNegativeStatutoryInstrument;
}

/** Paged collection of proposed negative statutory instruments. */
export interface ProposedNegativeStatutoryInstrumentResourceCollection {
  items?: ProposedNegativeStatutoryInstrumentResource[] | null;
  itemsPerPage: number;
  links?: Link[] | null;
  totalResults: number;
}

/** A statutory instrument laid before Parliament. */
export interface StatutoryInstrument {
  commonsLayingDate?: string | null;
  commonsPublishedDate?: string | null;
  departmentId?: number | null;
  id?: string | null;
  layingBodyDepartment?: Department;
  layingBodyId?: string | null;
  layingBodyName?: string | null;
  link?: string | null;
  lordsLayingDate?: string | null;
  lordsPublishedDate?: string | null;
  name?: string | null;
  paperComingIntoForceDate?: string | null;
  paperComingIntoForceNote?: string | null;
  paperMadeDate: string;
  paperNumber?: number | null;
  paperPrefix?: string | null;
  paperYear?: string | null;
  procedure?: Procedure;
  procedureName?: string | null;
  procedureUri?: string | null;
  proposedNegativeStatutoryInstrument?: LaidPaperSummary;
  proposedNegativeStatutoryInstrumentPaperId?: string | null;
  proposedNegativeStatutoryInstrumentPaperName?: string | null;
  uri?: string | null;
}

/** Statutory instrument wrapped with hypermedia links. */
export interface StatutoryInstrumentResource {
  links?: Link[] | null;
  value?: StatutoryInstrument;
}

/** Paged collection of statutory instruments. */
export interface StatutoryInstrumentResourceCollection {
  items?: StatutoryInstrumentResource[] | null;
  itemsPerPage: number;
  links?: Link[] | null;
  totalResults: number;
}

/** Query parameters accepted by `GET /api/v1/StatutoryInstrument`. */
export interface StatutoryInstrumentQuery {
  Name?: string;
  StatutoryInstrumentType?: StatutoryInstrumentType;
  ScheduledDebate?: boolean;
  MotionToStop?: boolean;
  ConcernsRaisedByCommittee?: boolean;
  ParliamentaryProcessConcluded?: ParliamentaryProcess;
  DepartmentId?: number;
  LayingBodyId?: string;
  House?: House;
  Skip?: number;
  Take?: number;
}

/** Query parameters accepted by `GET /api/v1/ProposedNegativeStatutoryInstrument`. */
export interface ProposedNegativeStatutoryInstrumentQuery {
  Name?: string;
  RecommendedForProcedureChange?: boolean;
  DepartmentId?: number;
  LayingBodyId?: string;
  Skip?: number;
  Take?: number;
}
