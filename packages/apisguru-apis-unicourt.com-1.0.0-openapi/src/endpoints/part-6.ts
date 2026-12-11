import type { EndpointRow } from "./types";

export const part6: readonly EndpointRow[] = [
  ["GET", "/pacer/importCaseByCourtUsingCaseNumber", "importPacerCaseByCourtUsingCaseNumber"],
  ["GET", "/pacerCaseLocator/caseSearch/allCourts", "AllCourtsPacerCaseLocatorCaseSearch"],
  ["GET", "/pacerCaseLocator/caseSearch/appealCourts", "AppealCourtsPacerCaseLocatorCaseSearch"],
  ["GET", "/pacerCaseLocator/caseSearch/bankruptcyCourts", "BankruptcyCourtsPacerCaseLocatorCaseSearch"],
  ["GET", "/pacerCaseLocator/caseSearch/civilCourts", "CivilCourtsPacerCaseLocatorCaseSearch"],
  ["GET", "/pacerCaseLocator/caseSearch/criminalCourts", "CriminalCourtsPacerCaseLocatorCaseSearch"],
  ["GET", "/pacerCaseLocator/caseSearch/multiDistrictCourts", "MultiDistrictCourtsPacerCaseLocatorCaseSearch"],
  ["GET", "/pacerCaseLocator/partySearch/allCourts", "AllCourtsPacerCaseLocatorPartySearch"],
  ["GET", "/pacerCaseLocator/partySearch/appealCourts", "AppealCourtsPacerCaseLocatorPartySearch"],
  ["GET", "/pacerCaseLocator/partySearch/bankruptcyCourts", "BankruptcyCourtsPacerCaseLocatorPartySearch"],
  ["GET", "/pacerCaseLocator/partySearch/civilCourts", "CivilCourtsPacerCaseLocatorPartySearch"],
  ["GET", "/pacerCaseLocator/partySearch/criminalCourts", "CriminalCourtsPacerCaseLocatorPartySearch"],
  ["GET", "/pacerCaseLocator/partySearch/multiDistrictCourts", "MultiDistrictCourtsPacerCaseLocatorPartySearch"],
  ["GET", "/pacerCredential", "getPacerCredential"],
  ["PUT", "/pacerCredential", "addPacerCredential"],
  ["GET", "/pacerCredential/{pacerUserId}", "getPacerCredentialById"],
  ["DELETE", "/pacerCredential/{pacerUserId}", "removePacerCredentialById"],
  ["GET", "/party/{partyId}", "getParty"],
  ["GET", "/party/{partyId}/associatedAttorneys", "getAssociatedAttorneysForParty"],
];
