import { describe, expect, test } from "bun:test";
import {
  FirewallPoliciesCreateOrUpdateInput,
  FirewallPoliciesGetInput,
  FirewallPolicyRuleGroupsCreateOrUpdateInput,
} from "../src/mcp.js";

describe("Zod schemas", () => {
  test("FirewallPoliciesGetInput rejects unknown properties", () => {
    expect(
      FirewallPoliciesGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        firewallPolicyName: "p",
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("FirewallPoliciesGetInput rejects an empty firewall policy name", () => {
    expect(
      FirewallPoliciesGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        firewallPolicyName: "",
      }).success
    ).toBe(false);
  });

  test("FirewallPoliciesCreateOrUpdateInput requires the body", () => {
    expect(
      FirewallPoliciesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        firewallPolicyName: "p",
      }).success
    ).toBe(false);
    expect(
      FirewallPoliciesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        firewallPolicyName: "p",
        body: { properties: { threatIntelMode: "Off" } },
      }).success
    ).toBe(true);
  });

  test("FirewallPolicyRuleGroupsCreateOrUpdateInput rejects an invalid rule type", () => {
    expect(
      FirewallPolicyRuleGroupsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        firewallPolicyName: "p",
        ruleGroupName: "g",
        body: { properties: { rules: [{ ruleType: "NotARule" }] } },
      }).success
    ).toBe(false);
  });

  test("FirewallPolicyRuleGroupsCreateOrUpdateInput rejects an out of range priority", () => {
    expect(
      FirewallPolicyRuleGroupsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        firewallPolicyName: "p",
        ruleGroupName: "g",
        body: { properties: { priority: 70000 } },
      }).success
    ).toBe(false);
  });
});
