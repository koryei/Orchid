import type { Game, Team } from "../src/client";

/** Minimal team payload satisfying every required `Team` field. */
export const teamFixture: Team = {
  TeamID: 1,
  GlobalTeamID: 1001,
  Active: true,
  Key: "PHI",
  City: "Philadelphia",
  Name: "76ers",
  Conference: "Eastern",
  Division: "Atlantic",
};

/** Minimal game payload satisfying every required `Game` field. */
export const gameFixture: Game = {
  GameID: 7,
  GlobalGameID: 20000007,
  Season: 2019,
  SeasonType: 1,
  AwayTeamID: 3,
  HomeTeamID: 1,
  GlobalAwayTeamID: 1003,
  GlobalHomeTeamID: 1001,
  IsClosed: true,
  Status: "Final",
  AwayTeam: "BOS",
  HomeTeam: "PHI",
  AwayTeamScore: 98,
  HomeTeamScore: 105,
};
