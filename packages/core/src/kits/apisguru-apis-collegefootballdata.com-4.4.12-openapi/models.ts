/**
 * Response model types of the College Football Data SDK, kept out of the
 * package so the package only holds its endpoint table and parameter
 * vocabulary.
 */

/** Arbitrary JSON value returned by loosely-typed endpoints. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Arbitrary JSON object returned by loosely-typed endpoints. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** A season calendar week. */
export interface Week {
  firstGameStart?: string;
  lastGameStart?: string;
  season?: number;
  seasonType?: string;
  week?: number;
}

/** A conference. */
export interface Conference {
  abbreviation?: string;
  classification?: string;
  id?: number;
  name?: string;
  short_name?: string;
}

/** A team. */
export interface Team {
  abbreviation?: string;
  alt_color?: string;
  alt_name_1?: string;
  alt_name_2?: string;
  alt_name_3?: string;
  classification?: string;
  color?: string;
  conference?: string;
  division?: string;
  id?: number;
  location?: JsonObject;
  logos?: string[];
  mascot?: string;
  school?: string;
  twitter?: string;
}

/** A venue. */
export interface Venue {
  capacity?: number;
  city?: string;
  country_code?: string;
  dome?: boolean;
  elevation?: number;
  grass?: boolean;
  id?: number;
  location?: JsonObject;
  name?: string;
  state?: string;
  timezone?: string;
  year_constructed?: number;
  zip?: string;
}

/** A play type. */
export interface PlayType {
  abbreviation?: string;
  id?: number;
  text?: string;
}

/** A play stat type. */
export interface PlayStatType {
  id?: number;
  name?: string;
}

/** An NFL draft position. */
export interface DraftPosition {
  abbreviation?: string;
  name?: string;
}

/** An NFL team as used by the draft endpoints. */
export interface DraftTeam {
  displayName?: string;
  location?: string;
  logo?: string;
  nickname?: string;
}

/** An NFL draft pick. */
export interface DraftPick {
  collegeAthleteId?: number;
  collegeConference?: string;
  collegeId?: number;
  collegeTeam?: string;
  height?: number;
  hometownInfo?: JsonObject;
  name?: string;
  nflAthleteId?: number;
  nflTeam?: string;
  overall?: number;
  pick?: number;
  position?: string;
  preDraftGrade?: number;
  preDraftPositionRanking?: number;
  preDraftRanking?: number;
  round?: number;
  weight?: number;
  year?: number;
}

/** A coach with season-by-season history. */
export interface Coach {
  first_name?: string;
  hire_date?: string;
  last_name?: string;
  seasons?: JsonObject[];
}

/** A game result. */
export interface Game {
  attendance?: number;
  away_conference?: string;
  away_division?: string;
  away_id?: number;
  away_line_scores?: number[];
  away_points?: number;
  away_post_win_prob?: number;
  away_postgame_elo?: number;
  away_pregame_elo?: number;
  away_team?: string;
  completed?: boolean;
  conference_game?: boolean;
  excitement_index?: number;
  highlights?: string;
  home_conference?: string;
  home_division?: string;
  home_id?: number;
  home_line_scores?: number[];
  home_points?: number;
  home_post_win_prob?: number;
  home_postgame_elo?: number;
  home_pregame_elo?: number;
  home_team?: string;
  id?: number;
  neutral_site?: boolean;
  notes?: string;
  season?: number;
  season_type?: string;
  start_date?: string;
  start_time_tbd?: boolean;
  venue?: string;
  venue_id?: number;
  week?: number;
}

/** Broadcast information for a game. */
export interface GameMedia {
  awayConference?: string;
  awayTeam?: string;
  homeConference?: string;
  homeTeam?: string;
  id?: number;
  isStartTimeTBD?: boolean;
  mediaType?: string;
  outlet?: string;
  season?: number;
  seasonType?: string;
  startTime?: string;
  week?: number;
}

/** Kickoff weather for a game. */
export interface GameWeather {
  awayConference?: string;
  awayTeam?: string;
  dewPoint?: number;
  gameIndoors?: boolean;
  homeConference?: string;
  homeTeam?: string;
  humidity?: number;
  id?: number;
  precipitation?: number;
  pressure?: number;
  season?: number;
  seasonType?: string;
  snowfall?: number;
  startTime?: string;
  temperature?: number;
  venue?: string;
  venueId?: number;
  weatherCondition?: string;
  weatherConditionCode?: number;
  week?: number;
  windDirection?: number;
  windSpeed?: number;
}

/** Closing betting lines for a game. */
export interface GameLines {
  awayConference?: string;
  awayScore?: number;
  awayTeam?: string;
  homeConference?: string;
  homeScore?: number;
  homeTeam?: string;
  id?: number;
  lines?: JsonObject[];
  season?: number;
  seasonType?: string;
  startDate?: string;
  week?: number;
}

/** A drive within a game. */
export interface Drive {
  defense?: string;
  defense_conference?: string;
  drive_number?: number;
  drive_result?: string;
  end_defense_score?: number;
  end_offense_score?: number;
  end_period?: number;
  end_time?: JsonObject;
  end_yardline?: number;
  end_yards_to_goal?: number;
  game_id?: number;
  id?: number;
  is_home_offense?: boolean;
  offense?: string;
  offense_conference?: string;
  plays?: number;
  scoring?: boolean;
  start_defense_score?: number;
  start_offense_score?: number;
  start_period?: number;
  start_time?: JsonObject;
  start_yardline?: number;
  start_yards_to_goal?: number;
  yards?: number;
}

/** A single play. */
export interface Play {
  away?: string;
  clock?: JsonObject;
  defense?: string;
  defense_conference?: string;
  defense_score?: number;
  defense_timeouts?: number;
  distance?: number;
  down?: number;
  drive_id?: number;
  drive_number?: number;
  game_id?: number;
  home?: string;
  id?: number;
  offense?: string;
  offense_conference?: string;
  offense_score?: number;
  offense_timeouts?: number;
  period?: number;
  play_number?: number;
  play_text?: string;
  play_type?: string;
  ppa?: number;
  scoring?: boolean;
  wallclock?: string;
  yard_line?: number;
  yards_gained?: number;
  yards_to_goal?: number;
}

/** A player statistic attached to a play. */
export interface PlayStat {
  athleteId?: number;
  athleteName?: string;
  clock?: JsonObject;
  conference?: string;
  distance?: number;
  down?: number;
  driveId?: number;
  gameId?: number;
  opponent?: string;
  opponentScore?: number;
  period?: number;
  playId?: number;
  season?: number;
  stat?: number;
  statType?: string;
  team?: string;
  teamScore?: number;
  week?: number;
  yardsToGoal?: number;
}

/** A win-probability point for a play. */
export interface PlayWP {
  away?: string;
  awayId?: number;
  awayScore?: number;
  distance?: number;
  down?: number;
  gamesId?: number;
  home?: string;
  homeBall?: boolean;
  homeId?: number;
  homeScore?: number;
  homeWinProb?: number;
  playId?: number;
  playNumber?: number;
  playText?: string;
  spread?: number;
  timeRemaining?: number;
  yardLine?: number;
}

/** A pregame win probability entry. */
export interface PregameWP {
  awayTeam?: string;
  gameId?: number;
  homeTeam?: string;
  homeWinProb?: number;
  season?: number;
  seasonType?: string;
  spread?: number;
  week?: number;
}

/** Team PPA metrics for a game. */
export interface GamePPA {
  conference?: string;
  defense?: JsonObject;
  gameId?: number;
  offense?: JsonObject;
  opponent?: string;
  season?: number;
  team?: string;
  week?: number;
}

/** Player PPA metrics for a game. */
export interface PlayerGamePPA {
  averagePPA?: JsonObject;
  name?: string;
  opponent?: string;
  position?: string;
  season?: number;
  team?: string;
  week?: number;
}

/** Player PPA metrics for a season. */
export interface PlayerSeasonPPA {
  averagePPA?: JsonObject;
  conference?: string;
  id?: number;
  name?: string;
  position?: string;
  season?: number;
  team?: string;
  totalPPA?: JsonObject;
}

/** Team PPA metrics for a season. */
export interface TeamPPA {
  conference?: string;
  defense?: JsonObject;
  offense?: JsonObject;
  season?: number;
  team?: string;
}

/** Predicted points for a yard line. */
export interface PredictedPoints {
  predictedPoints?: number;
  yardLine?: number;
}

/** A week of poll rankings. */
export interface RankingWeek {
  polls?: JsonObject[];
  season?: number;
  seasonType?: string;
  week?: number;
}

/** A roster player. */
export interface Player {
  first_name?: string;
  height?: number;
  home_city?: string;
  home_country?: string;
  home_county_fips?: string;
  home_latitude?: number;
  home_longitude?: number;
  home_state?: string;
  id?: number;
  jersey?: number;
  last_name?: string;
  position?: string;
  recruit_ids?: number[];
  team?: string;
  weight?: number;
  year?: number;
}

/** A player search hit. */
export interface PlayerSearchResult {
  firstName?: string;
  height?: number;
  hometown?: string;
  id?: number;
  jersey?: number;
  lastName?: string;
  name?: string;
  position?: string;
  team?: string;
  teamColor?: string;
  teamColorSecondary?: string;
  weight?: number;
}

/** A player season stat line. */
export interface PlayerSeasonStat {
  category?: string;
  conference?: string;
  player?: string;
  playerId?: number;
  season?: number;
  stat?: number;
  statType?: string;
  team?: string;
}

/** Player usage metrics. */
export interface PlayerUsage {
  conference?: string;
  id?: number;
  name?: string;
  position?: string;
  season?: number;
  team?: string;
  usage?: JsonObject;
}

/** A transfer-portal entry. */
export interface PortalPlayer {
  destination?: string;
  eligibility?: string;
  firstName?: string;
  lastName?: string;
  origin?: string;
  position?: string;
  rating?: number;
  season?: number;
  stars?: number;
  transferDate?: string;
}

/** Aggregated recruiting rating for a position group. */
export interface PositionGroupRecruitingRating {
  averageRating?: number;
  averageStars?: number;
  commits?: number;
  conference?: string;
  positionGroup?: string;
  team?: string;
  totalRating?: number;
}

/** A recruited player. */
export interface Recruit {
  athleteId?: number;
  city?: string;
  committedTo?: string;
  country?: string;
  height?: number;
  hometownInfo?: JsonObject;
  id?: number;
  name?: string;
  position?: string;
  ranking?: number;
  rating?: number;
  recruitType?: string;
  school?: string;
  stars?: number;
  stateProvince?: string;
  weight?: number;
  year?: number;
}

/** Returning production metrics for a team. */
export interface ReturningProduction {
  conference?: string;
  passingUsage?: number;
  percentPPA?: number;
  percentPassingPPA?: number;
  percentReceivingPPA?: number;
  percentRushingPPA?: number;
  receivingUsage?: number;
  rushingUsage?: number;
  season?: number;
  team?: string;
  totalPPA?: number;
  totalPassingPPA?: number;
  totalReceivingPPA?: number;
  totalRushingPPA?: number;
  usage?: number;
}

/** An Elo rating entry. */
export interface TeamEloRating {
  conference?: string;
  elo?: number;
  team?: string;
  year?: number;
}

/** A head-to-head matchup history. */
export interface TeamMatchup {
  endYear?: number;
  games?: JsonObject[];
  startYear?: number;
  team1?: string;
  team1Wins?: number;
  team2?: string;
  team2Wins?: number;
  ties?: number;
}

/** A team record for a season. */
export interface TeamRecord {
  awayGames?: JsonObject;
  conference?: string;
  conferenceGames?: JsonObject;
  division?: string;
  expectedWins?: number;
  homeGames?: JsonObject;
  team?: string;
  total?: JsonObject;
  year?: number;
}

/** A team recruiting ranking. */
export interface TeamRecruitingRank {
  points?: number;
  rank?: number;
  team?: string;
  year?: number;
}

/** An SP+ rating for a team. */
export interface TeamSPRating {
  conference?: string;
  defense?: JsonObject;
  offense?: JsonObject;
  ranking?: number;
  rating?: number;
  secondOrderWins?: number;
  sos?: number;
  specialTeams?: JsonObject;
  team?: string;
  year?: number;
}

/** An SP+ rating for a conference. */
export interface ConferenceSPRating {
  conference?: string;
  defense?: JsonObject;
  offense?: JsonObject;
  rating?: number;
  secondOrderWins?: number;
  sos?: number;
  specialTeams?: JsonObject;
  year?: number;
}

/** An SRS rating entry. */
export interface TeamSRSRating {
  conference?: string;
  division?: string;
  ranking?: number;
  rating?: number;
  team?: string;
  year?: number;
}

/** A team season statistic. */
export interface TeamSeasonStat {
  conference?: string;
  season?: number;
  statName?: string;
  statValue?: number;
  team?: string;
}

/** A team talent composite entry. */
export interface TeamTalent {
  school?: string;
  talent?: number;
  year?: number;
}
