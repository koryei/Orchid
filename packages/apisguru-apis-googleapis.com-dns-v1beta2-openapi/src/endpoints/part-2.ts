/** Endpoint rows for policies, responsePolicies and responsePolicyRules. */
const P = "/dns/v1beta2/projects/{project}";
const POL = `${P}/policies/{policy}`;
const RP = `${P}/responsePolicies/{responsePolicy}`;
const RPR = `${RP}/rules/{responsePolicyRule}`;

export const PART_2: readonly (readonly [string, string, string])[] = [
  ["GET", `${P}/policies`, "dns.policies.list"],
  ["POST", `${P}/policies`, "dns.policies.create"],
  ["DELETE", POL, "dns.policies.delete"],
  ["GET", POL, "dns.policies.get"],
  ["PATCH", POL, "dns.policies.patch"],
  ["PUT", POL, "dns.policies.update"],
  ["GET", `${P}/responsePolicies`, "dns.responsePolicies.list"],
  ["POST", `${P}/responsePolicies`, "dns.responsePolicies.create"],
  ["DELETE", RP, "dns.responsePolicies.delete"],
  ["GET", RP, "dns.responsePolicies.get"],
  ["PATCH", RP, "dns.responsePolicies.patch"],
  ["PUT", RP, "dns.responsePolicies.update"],
  ["GET", `${RP}/rules`, "dns.responsePolicyRules.list"],
  ["POST", `${RP}/rules`, "dns.responsePolicyRules.create"],
  ["DELETE", RPR, "dns.responsePolicyRules.delete"],
  ["GET", RPR, "dns.responsePolicyRules.get"],
  ["PATCH", RPR, "dns.responsePolicyRules.patch"],
  ["PUT", RPR, "dns.responsePolicyRules.update"],
];
