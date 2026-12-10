import type {
  CanonicalSupportPlanInfo,
  CanonicalSupportPlanResponseEnvelope,
  OperationList,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const PLAN_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Addons/supportProviders/canonical/supportPlanTypes/Standard`;

export const ENVELOPE: CanonicalSupportPlanResponseEnvelope = {
  id: PLAN_PATH,
  name: "Standard",
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Addons/supportProvider",
};

export const PURCHASING_ENVELOPE: CanonicalSupportPlanResponseEnvelope = {
  ...ENVELOPE,
  properties: { provisioningState: "Purchasing" },
};

export const PLAN_INFO: CanonicalSupportPlanInfo = [
  { enabled: true, oneTimeCharge: "no", supportPlanType: "essential" },
  { enabled: false, oneTimeCharge: "onReenabled", supportPlanType: "standard" },
];

export const OPERATIONS: OperationList = [
  { name: "Microsoft.Addons/register/action", display: { provider: "Microsoft Addons", operation: "Register" } },
  { name: "Microsoft.Addons/supportProviders/supportPlanTypes/read", display: { resource: "supportPlanTypes" } },
];
