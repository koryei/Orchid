/**
 * Route table of the UK Parliament Members API: one row per operation.
 */
import type { EndpointSpec } from "./params";

/** One row of the route table. */
export interface RouteRow {
  readonly operationId: string;
  readonly path: string;
  readonly flag: string;
}

/**
 * Route table: one line per operation, `operationId path [flags]`.
 * Flags: `r` returns the raw `Response`, `p` defaults `webVersion` to true.
 */
export const ROUTE_TABLE = `browseLocation /api/Location/Browse/{locationType}/{locationName}
searchConstituencies /api/Location/Constituency/Search
getConstituency /api/Location/Constituency/{id}
getConstituencyLatestElectionResult /api/Location/Constituency/{id}/ElectionResult/Latest
getConstituencyElectionResult /api/Location/Constituency/{id}/ElectionResult/{electionId}
listConstituencyElectionResults /api/Location/Constituency/{id}/ElectionResults
getConstituencyGeometry /api/Location/Constituency/{id}/Geometry
listConstituencyRepresentations /api/Location/Constituency/{id}/Representations
getConstituencySynopsis /api/Location/Constituency/{id}/Synopsis
searchLordsInterestsRegister /api/LordsInterests/Register
searchLordsInterestsStaff /api/LordsInterests/Staff
getMemberHistory /api/Members/History
searchMembers /api/Members/Search
searchHistoricalMembers /api/Members/SearchHistorical
getMember /api/Members/{id}
getMemberBiography /api/Members/{id}/Biography
getMemberContact /api/Members/{id}/Contact
getMemberContributionSummary /api/Members/{id}/ContributionSummary
getMemberEarlyDayMotions /api/Members/{id}/Edms
getMemberExperience /api/Members/{id}/Experience
getMemberFocus /api/Members/{id}/Focus
getMemberLatestElectionResult /api/Members/{id}/LatestElectionResult
getMemberPortrait /api/Members/{id}/Portrait rp
getMemberPortraitUrl /api/Members/{id}/PortraitUrl
getMemberRegisteredInterests /api/Members/{id}/RegisteredInterests
getMemberStaff /api/Members/{id}/Staff
getMemberSynopsis /api/Members/{id}/Synopsis
getMemberThumbnail /api/Members/{id}/Thumbnail r
getMemberThumbnailUrl /api/Members/{id}/ThumbnailUrl
getMemberVoting /api/Members/{id}/Voting
getMemberWrittenQuestions /api/Members/{id}/WrittenQuestions
getActiveParties /api/Parties/GetActive/{house}
getLordsByType /api/Parties/LordsByType/{forDate}
getStateOfTheParties /api/Parties/StateOfTheParties/{house}/{forDate}
listDepartmentsByType /api/Posts/Departments/{type}
listGovernmentPosts /api/Posts/GovernmentPosts
listOppositionPosts /api/Posts/OppositionPosts
listSpeakerAndDeputies /api/Posts/SpeakerAndDeputies/{forDate}
listSpokespersons /api/Posts/Spokespersons
listAnsweringBodies /api/Reference/AnsweringBodies
listReferenceDepartments /api/Reference/Departments
getDepartmentLogo /api/Reference/Departments/{id}/Logo r
listPolicyInterests /api/Reference/PolicyInterests`;

/** Parsed rows of {@link ROUTE_TABLE}. */
export const ROUTES: readonly RouteRow[] = ROUTE_TABLE.split("\n").map((line) => {
  const [operationId = "", path = "", flag = ""] = line.trim().split(" ");
  return { operationId, path, flag };
});

/** Placeholder names of a path template, in order. */
export function placeholderNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]*)\}/g)].map((match) => match[1] ?? "");
}

/** 100% of the operations defined in the OpenAPI document (43 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => ({
  method: "GET",
  path: row.path,
  operationId: row.operationId,
}));

/** Path of every operation, keyed by operation id. */
export const PATHS_BY_OPERATION: ReadonlyMap<string, string> = new Map(
  SDK_ENDPOINTS.map((entry) => [entry.operationId, entry.path])
);
