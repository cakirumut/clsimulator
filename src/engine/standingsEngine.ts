import { getTeamById, TEAM_MAP } from '../data/teams';
import { Match, PlayerSeasonStats, StandingRow } from '../types/ucl';
import { Rng } from './drawEngine';
import { simulateFullMatch } from './matchSimulator';

/**
 * Computes the 36-team League Phase Standings table from all League matches played so far.
 */
export function calculateStandings(
  qualifiedTeamIds: string[],
  matches: Match[]
): StandingRow[] {
  const rows: Record<string, StandingRow> = {};

  for (const teamId of qualifiedTeamIds) {
    rows[teamId] = {
      rank: 0,
      teamId,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      form: [],
      zone: 'ELIMINATED',
    };
  }

  const playedLeagueMatches = matches
    .filter((m) => m.stage === 'LEAGUE' && m.played)
    .sort((a, b) => a.matchweek - b.matchweek);

  for (const m of playedLeagueMatches) {
    const h = rows[m.homeTeamId];
    const a = rows[m.awayTeamId];
    if (!h || !a) continue;

    h.played += 1;
    a.played += 1;
    h.goalsFor += m.homeScore;
    h.goalsAgainst += m.awayScore;
    a.goalsFor += m.awayScore;
    a.goalsAgainst += m.homeScore;

    if (m.homeScore > m.awayScore) {
      h.won += 1;
      h.points += 3;
      h.form.push('W');
      a.lost += 1;
      a.form.push('L');
    } else if (m.homeScore < m.awayScore) {
      a.won += 1;
      a.points += 3;
      a.form.push('W');
      h.lost += 1;
      h.form.push('L');
    } else {
      h.drawn += 1;
      a.drawn += 1;
      h.points += 1;
      a.points += 1;
      h.form.push('D');
      a.form.push('D');
    }
  }

  const list = Object.values(rows).map((row) => ({
    ...row,
    goalDifference: row.goalsFor - row.goalsAgainst,
    form: row.form.slice(-5),
  }));

  list.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    if (b.won !== a.won) return b.won - a.won;
    const teamA = getTeamById(a.teamId);
    const teamB = getTeamById(b.teamId);
    if (teamB.ovr !== teamA.ovr) return teamB.ovr - teamA.ovr;
    return teamA.name.localeCompare(teamB.name);
  });

  return list.map((row, idx) => {
    const rank = idx + 1;
    const zone: StandingRow['zone'] =
      rank <= 8 ? 'DIRECT_R16' : rank <= 24 ? 'KNOCKOUT_PLAYOFF' : 'ELIMINATED';
    return {
      ...row,
      rank,
      zone,
    };
  });
}

/**
 * Automatically simulates all unplayed matches in a given league matchweek
 * (everything outside the user's already-played or targeted match).
 */
export function simulateRemainingWeekMatches(
  weekMatchIds: string[],
  allMatches: Record<string, Match>,
  excludeMatchId?: string,
  rng: Rng = Math.random
): Record<string, Match> {
  const updated = { ...allMatches };

  for (const mId of weekMatchIds) {
    if (mId === excludeMatchId) continue;
    const m = updated[mId];
    if (!m || m.played) continue;
    updated[mId] = simulateFullMatch(m, { rng });
  }

  return updated;
}

/**
 * Aggregates player statistics across all played matches in the tournament.
 */
export function calculatePlayerLeaderboard(matches: Match[]): PlayerSeasonStats[] {
  const map: Record<
    string,
    {
      playerId: string;
      playerName: string;
      teamId: string;
      position: PlayerSeasonStats['position'];
      number: number;
      ovr: number;
      matchesPlayed: number;
      minutesPlayed: number;
      goals: number;
      assists: number;
      totalXg: number;
      shots: number;
      yellowCards: number;
      redCards: number;
      saves: number;
      ratingSum: number;
      motmCount: number;
    }
  > = {};

  for (const m of matches) {
    if (!m.played || !m.analytics) continue;
    for (const perf of m.analytics.playerPerformances) {
      if (perf.minutesPlayed === 0) continue;
      const team = TEAM_MAP[perf.teamId];
      const playerObj = team?.players.find((p) => p.id === perf.playerId);

      if (!map[perf.playerId]) {
        map[perf.playerId] = {
          playerId: perf.playerId,
          playerName: perf.name,
          teamId: perf.teamId,
          position: perf.position,
          number: perf.number,
          ovr: playerObj?.ovr ?? 78,
          matchesPlayed: 0,
          minutesPlayed: 0,
          goals: 0,
          assists: 0,
          totalXg: 0,
          shots: 0,
          yellowCards: 0,
          redCards: 0,
          saves: 0,
          ratingSum: 0,
          motmCount: 0,
        };
      }

      const acc = map[perf.playerId];
      acc.matchesPlayed += 1;
      acc.minutesPlayed += perf.minutesPlayed;
      acc.goals += perf.goals;
      acc.assists += perf.assists;
      acc.totalXg = Number((acc.totalXg + perf.xg).toFixed(2));
      acc.shots += perf.shots;
      acc.yellowCards += perf.yellowCards;
      acc.redCards += perf.redCards;
      acc.saves += perf.saves;
      acc.ratingSum += perf.rating;
      if (perf.isMotm) acc.motmCount += 1;
    }
  }

  return Object.values(map).map((item) => ({
    playerId: item.playerId,
    playerName: item.playerName,
    teamId: item.teamId,
    position: item.position,
    number: item.number,
    ovr: item.ovr,
    matchesPlayed: item.matchesPlayed,
    minutesPlayed: item.minutesPlayed,
    goals: item.goals,
    assists: item.assists,
    totalXg: item.totalXg,
    shots: item.shots,
    yellowCards: item.yellowCards,
    redCards: item.redCards,
    saves: item.saves,
    avgRating: Number((item.ratingSum / Math.max(1, item.matchesPlayed)).toFixed(2)),
    motmCount: item.motmCount,
  }));
}
