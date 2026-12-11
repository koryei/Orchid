/** Endpoint rows for the IAM policy operations of managed zones. */
const R = "/dns/v1beta2/{resource}";

export const PART_3: readonly (readonly [string, string, string])[] = [
  ["POST", `${R}:getIamPolicy`, "dns.managedZones.getIamPolicy"],
  ["POST", `${R}:setIamPolicy`, "dns.managedZones.setIamPolicy"],
  ["POST", `${R}:testIamPermissions`, "dns.managedZones.testIamPermissions"],
];
