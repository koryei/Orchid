import { describe, expect, test } from "bun:test";
import { HARDENED_MCP_TOOLS } from "../src/harden";
import { MCP_TOOLS } from "../src/mcp";
import { SDK_ENDPOINTS } from "../src/client";

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`tool ${name} missing`);
  }
  return found;
}

describe("table-driven tool schemas", () => {
  test("every endpoint of the table has exactly one tool", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
    for (const entry of MCP_TOOLS) {
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.method).toBe("GET");
      expect(entry.description.includes(entry.path)).toBe(true);
    }
  });

  test("optional query parameters are accepted and typed", () => {
    const teams = tool("get_teams");
    expect(teams.inputSchema.safeParse({}).success).toBe(true);
    expect(teams.inputSchema.safeParse({ conference: "SEC" }).success).toBe(true);
    expect(teams.inputSchema.safeParse({ conference: 5 }).success).toBe(false);
    const venues = tool("get_venues");
    expect(venues.inputSchema.safeParse({}).success).toBe(true);
    expect(venues.inputSchema.safeParse({ extra: 1 }).success).toBe(false);
  });

  test("required parameters are enforced from the required table", () => {
    const games = tool("get_games");
    expect(games.inputSchema.safeParse({}).success).toBe(false);
    expect(games.inputSchema.safeParse({ year: 2023 }).success).toBe(true);
    const calendar = tool("get_calendar");
    expect(calendar.inputSchema.safeParse({}).success).toBe(false);
    expect(calendar.inputSchema.safeParse({ year: 2023 }).success).toBe(true);
    const matchup = tool("get_team_matchup");
    expect(matchup.inputSchema.safeParse({ team1: "A" }).success).toBe(false);
    expect(matchup.inputSchema.safeParse({ team1: "A", team2: "B" }).success).toBe(true);
  });

  test("declared bounds are enforced", () => {
    expect(tool("get_plays").inputSchema.safeParse({ year: 2023, week: 99 }).success).toBe(false);
    expect(tool("get_plays").inputSchema.safeParse({ year: 2023, week: 2 }).success).toBe(true);
    const predicted = tool("get_predicted_points");
    expect(predicted.inputSchema.safeParse({ down: 9, distance: 10 }).success).toBe(false);
    expect(predicted.inputSchema.safeParse({ down: 2, distance: 10 }).success).toBe(true);
    expect(tool("get_games").inputSchema.safeParse({ year: 1 }).success).toBe(false);
  });

  test("boolean flags and untyped query values are accepted where declared", () => {
    const ppa = tool("get_team_ppa");
    expect(ppa.inputSchema.safeParse({ excludeGarbageTime: true }).success).toBe(true);
    expect(ppa.inputSchema.safeParse({ excludeGarbageTime: "yes" }).success).toBe(false);
  });

  test("hardened schemas reject oversized and deeply nested input", () => {
    expect(HARDENED_MCP_TOOLS).toHaveLength(MCP_TOOLS.length);
    const oversized = "A".repeat(20_000);
    for (const entry of HARDENED_MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ team: oversized }).success).toBe(false);
    }
    const nested = JSON.parse('{"team":{"a":{"b":{"c":{"d":{"e":{"f":1}}}}}}}') as unknown;
    expect(tool("get_teams").inputSchema.safeParse(nested).success).toBe(false);
  });

  test("handlers report schema failures as tool errors without dispatching", async () => {
    const venues = tool("get_venues");
    const failure = await venues.handler({ unexpected: true });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.length).toBeGreaterThan(0);
  });
});
