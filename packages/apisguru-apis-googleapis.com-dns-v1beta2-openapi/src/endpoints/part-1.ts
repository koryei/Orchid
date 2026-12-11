/**
 * Endpoint rows for projects, managedZones, changes, dnsKeys,
 * managedZoneOperations and resourceRecordSets.
 */
const P = "/dns/v1beta2/projects/{project}";
const MZ = `${P}/managedZones`;
const MZI = `${MZ}/{managedZone}`;
const RR = `${MZI}/rrsets/{name}/{type}`;

export const PART_1: readonly (readonly [string, string, string])[] = [
  ["GET", P, "dns.projects.get"],
  ["GET", MZ, "dns.managedZones.list"],
  ["POST", MZ, "dns.managedZones.create"],
  ["DELETE", MZI, "dns.managedZones.delete"],
  ["GET", MZI, "dns.managedZones.get"],
  ["PATCH", MZI, "dns.managedZones.patch"],
  ["PUT", MZI, "dns.managedZones.update"],
  ["GET", `${MZI}/changes`, "dns.changes.list"],
  ["POST", `${MZI}/changes`, "dns.changes.create"],
  ["GET", `${MZI}/changes/{changeId}`, "dns.changes.get"],
  ["GET", `${MZI}/dnsKeys`, "dns.dnsKeys.list"],
  ["GET", `${MZI}/dnsKeys/{dnsKeyId}`, "dns.dnsKeys.get"],
  ["GET", `${MZI}/operations`, "dns.managedZoneOperations.list"],
  ["GET", `${MZI}/operations/{operation}`, "dns.managedZoneOperations.get"],
  ["GET", `${MZI}/rrsets`, "dns.resourceRecordSets.list"],
  ["POST", `${MZI}/rrsets`, "dns.resourceRecordSets.create"],
  ["DELETE", RR, "dns.resourceRecordSets.delete"],
  ["GET", RR, "dns.resourceRecordSets.get"],
  ["PATCH", RR, "dns.resourceRecordSets.patch"],
];
