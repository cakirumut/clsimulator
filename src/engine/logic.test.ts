import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignLeaguePots,
  buildInitialParticipantPools,
  generateKnockoutPlayoffTies,
  generateKnockoutRoundTies,
  generateLeagueDraw,
  generatePlayoffQualifierTies,
} from './drawEngine';
import {
  applySubstitution,
  createLiveSimulation,
  resolveTieFromLegs,
  simulateFullMatch,
  stepLiveSimulationMinute,
} from './matchSimulator';
import {
  calculatePlayerLeaderboard,
  calculateStandings,
  simulateRemainingWeekMatches,
} from './standingsEngine';
import { Match } from '../types/ucl';

function makeSeededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('buildInitialParticipantPools produces 28 automatic + 16 playoff teams and honors startFromQualifiers', () => {
  const rng = makeSeededRng(42);
  const poolsGalatasaray = buildInitialParticipantPools('galatasaray', true, rng);
  assert.equal(poolsGalatasaray.automaticIds.length, 28);
  assert.equal(poolsGalatasaray.playoffIds.length, 16);
  assert.ok(poolsGalatasaray.playoffIds.includes('galatasaray'));
  assert.ok(!poolsGalatasaray.automaticIds.includes('galatasaray'));

  const poolsRealWithQual = buildInitialParticipantPools('real_madrid', true, rng);
  assert.equal(poolsRealWithQual.automaticIds.length, 28);
  assert.equal(poolsRealWithQual.playoffIds.length, 16);
  assert.ok(poolsRealWithQual.playoffIds.includes('real_madrid'));
});

test('generatePlayoffQualifierTies creates 8 two-legged ties with user team prioritized', () => {
  const rng = makeSeededRng(101);
  const pools = buildInitialParticipantPools('galatasaray', true, rng);
  const { ties, matches } = generatePlayoffQualifierTies(pools.playoffIds, 'galatasaray', rng);

  assert.equal(ties.length, 8);
  assert.equal(matches.length, 16);
  const firstTie = ties[0];
  assert.ok(firstTie.team1Id === 'galatasaray' || firstTie.team2Id === 'galatasaray');
});

test('generateLeagueDraw guarantees 36 teams, 8 matches (4H/4A), 2 per pot, 18 matches/week across 20 seeds', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rng = makeSeededRng(seed * 97);
    const pools = buildInitialParticipantPools('real_madrid', false, rng);
    const qualified = [...pools.automaticIds, ...pools.playoffIds.slice(0, 8)];
    assert.equal(qualified.length, 36);

    const { pots, matches, matchIdsByWeek } = generateLeagueDraw(qualified, rng);
    assert.equal(pots.length, 4);
    assert.equal(matches.length, 144);

    const potByTeam: Record<string, number> = {};
    pots.forEach((pot, pIdx) => {
      assert.equal(pot.length, 9);
      pot.forEach((t) => (potByTeam[t.id] = pIdx));
    });

    for (let w = 1; w <= 8; w++) {
      const weekIds = matchIdsByWeek[w];
      assert.equal(weekIds.length, 18);
      const seenInWeek = new Set<string>();
      for (const mId of weekIds) {
        const m = matches.find((x) => x.id === mId)!;
        assert.notEqual(m.homeTeamId, m.awayTeamId);
        assert.ok(!seenInWeek.has(m.homeTeamId));
        assert.ok(!seenInWeek.has(m.awayTeamId));
        seenInWeek.add(m.homeTeamId);
        seenInWeek.add(m.awayTeamId);
      }
    }

    // Verify per-team constraints: 4H, 4A, 8 unique opponents, 2 per pot
    for (const teamId of qualified) {
      const teamMatches = matches.filter((m) => m.homeTeamId === teamId || m.awayTeamId === teamId);
      assert.equal(teamMatches.length, 8);
      const homeCount = teamMatches.filter((m) => m.homeTeamId === teamId).length;
      const awayCount = teamMatches.filter((m) => m.awayTeamId === teamId).length;
      assert.equal(homeCount, 4);
      assert.equal(awayCount, 4);

      const oppPotCounts = [0, 0, 0, 0];
      const opponents = new Set<string>();
      for (const m of teamMatches) {
        const oppId = m.homeTeamId === teamId ? m.awayTeamId : m.homeTeamId;
        opponents.add(oppId);
        oppPotCounts[potByTeam[oppId]] += 1;
      }
      assert.equal(opponents.size, 8);
      assert.deepEqual(oppPotCounts, [2, 2, 2, 2]);
    }
  }
});

test('simulateFullMatch produces complete analytics, 9 momentum slices, and resolves knockouts cleanly', () => {
  const rng = makeSeededRng(777);
  const match: Match = {
    id: 'test_final',
    stage: 'FINAL',
    matchweek: 1,
    homeTeamId: 'real_madrid',
    awayTeamId: 'man_city',
    played: false,
    homeScore: 0,
    awayScore: 0,
    events: [],
  };

  const result = simulateFullMatch(match, { needKnockoutResolution: true, rng });
  assert.equal(result.played, true);
  assert.ok(result.winnerId === 'real_madrid' || result.winnerId === 'man_city');
  assert.ok(result.analytics);
  assert.equal(result.analytics!.momentum.length, 9);
  assert.ok(result.analytics!.playerPerformances.length >= 22);
  assert.ok(result.analytics!.motmPlayerId.length > 0);
  assert.equal(
    result.analytics!.homeStats.possession + result.analytics!.awayStats.possession,
    100
  );
});

test('substitutions track outgoing players and block re-entry for both user and AI teams', () => {
  const rng = makeSeededRng(505);
  const match: Match = {
    id: 'test_sub',
    stage: 'LEAGUE',
    matchweek: 1,
    homeTeamId: 'galatasaray',
    awayTeamId: 'lazio',
    played: false,
    homeScore: 0,
    awayScore: 0,
    events: [],
  };

  let session = createLiveSimulation(match);
  const firstOutId = session.homeTactics.starterIds[10];
  const firstInId = session.homeTeam.players.find((p) => !session.homeTactics.starterIds.includes(p.id))!.id;
  session = applySubstitution(session, 'home', firstOutId, firstInId);
  assert.equal(session.homeSubsUsed, 1);
  assert.ok(session.homeSubbedOutIds.includes(firstOutId));

  // Attempting to sub the already subbed-out player back in must be ignored
  const secondOutId = session.homeTactics.starterIds[9];
  const blocked = applySubstitution(session, 'home', secondOutId, firstOutId);
  assert.equal(blocked.homeSubsUsed, 1);
  assert.ok(!blocked.homeTactics.starterIds.includes(firstOutId));

  // Run full 90 minutes and confirm AI substitution events never reuse an outgoing player as incoming
  for (let m = 1; m <= 90; m++) {
    session = stepLiveSimulationMinute(session, rng);
  }
  const awaySubEvents = session.events.filter(
    (e) => e.type === 'SUBSTITUTION' && e.teamId === 'lazio'
  );
  const subbedOutSet = new Set<string>();
  for (const ev of awaySubEvents) {
    assert.ok(!subbedOutSet.has(ev.playerId));
    if (ev.assistPlayerId) subbedOutSet.add(ev.assistPlayerId);
  }
});

test('weekly auto-simulation updates all 36 standings uniformly and aggregates player leaderboard', () => {
  const rng = makeSeededRng(333);
  const pools = buildInitialParticipantPools('barcelona', false, rng);
  const qualified = [...pools.automaticIds, ...pools.playoffIds.slice(0, 8)];
  const { matches, matchIdsByWeek } = generateLeagueDraw(qualified, rng);

  const matchMap: Record<string, Match> = Object.fromEntries(matches.map((m) => [m.id, m]));
  // Simulate week 1 user match then auto-simulate remaining 17
  const userWeek1Id = matchIdsByWeek[1].find(
    (id) => matchMap[id].homeTeamId === 'barcelona' || matchMap[id].awayTeamId === 'barcelona'
  )!;
  matchMap[userWeek1Id] = simulateFullMatch(matchMap[userWeek1Id], { rng });
  const afterWeek1 = simulateRemainingWeekMatches(matchIdsByWeek[1], matchMap, userWeek1Id, rng);

  const standings = calculateStandings(qualified, Object.values(afterWeek1));
  assert.equal(standings.length, 36);
  for (const row of standings) {
    assert.equal(row.played, 1);
  }
  assert.equal(standings[0].zone, 'DIRECT_R16');
  assert.equal(standings[7].zone, 'DIRECT_R16');
  assert.equal(standings[8].zone, 'KNOCKOUT_PLAYOFF');
  assert.equal(standings[23].zone, 'KNOCKOUT_PLAYOFF');
  assert.equal(standings[24].zone, 'ELIMINATED');
  assert.equal(standings[35].zone, 'ELIMINATED');

  const leaderboard = calculatePlayerLeaderboard(Object.values(afterWeek1));
  assert.ok(leaderboard.length > 300);

  // Also test knockout tie resolution
  const ko = generateKnockoutPlayoffTies(standings, rng);
  assert.equal(ko.ties.length, 8);
  const firstTie = ko.ties[0];
  const leg1 = simulateFullMatch(ko.matches[0], { rng });
  const leg2 = simulateFullMatch(ko.matches[1], {
    needKnockoutResolution: true,
    priorLegHomeTeamAggBase: leg1.awayScore,
    priorLegAwayTeamAggBase: leg1.homeScore,
    rng,
  });
  const resolved = resolveTieFromLegs(firstTie, leg1, leg2);
  assert.ok(resolved.winnerId === firstTie.team1Id || resolved.winnerId === firstTie.team2Id);

  const finalRound = generateKnockoutRoundTies('FINAL', ['real_madrid', 'liverpool'], rng);
  assert.equal(finalRound.ties.length, 1);
  assert.equal(finalRound.matches.length, 1);
});

import {
  applyFootballDataToTeam,
  mapFootballDataPosition,
  matchLocalTeamForFootballData,
  normalizeFootballDataSquad,
  reconcileTactics,
  sanitizeCrestUrl,
} from './footballDataMapper';
import { getTeamById, TEAMS } from '../data/teams';

test('football-data position mapper and crest URL sanitizer enforce valid domains and roles', () => {
  assert.equal(mapFootballDataPosition('Goalkeeper'), 'GK');
  assert.equal(mapFootballDataPosition('Centre-Back'), 'DEF');
  assert.equal(mapFootballDataPosition('Defensive Midfield'), 'MID');
  assert.equal(mapFootballDataPosition('Centre-Forward'), 'FWD');
  assert.equal(mapFootballDataPosition('Offence'), 'FWD');

  assert.equal(
    sanitizeCrestUrl('https://crests.football-data.org/86.png'),
    'https://crests.football-data.org/86.png'
  );
  assert.equal(sanitizeCrestUrl('http://crests.football-data.org/86.png'), undefined);
  assert.equal(sanitizeCrestUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeCrestUrl('https://evil.example.com/crest.png'), undefined);
});

test('matchLocalTeamForFootballData, normalizeFootballDataSquad, and reconcileTactics work cleanly', () => {
  const matched = matchLocalTeamForFootballData(
    { id: 86, name: 'Real Madrid CF', shortName: 'Real Madrid', tla: 'RMA' },
    TEAMS
  );
  assert.ok(matched);
  assert.equal(matched!.id, 'real_madrid');

  const galatasaray = getTeamById('galatasaray');
  const rawSquad = [
    { id: 1, name: 'Fernando Muslera', position: 'Goalkeeper', shirtNumber: 1, dateOfBirth: '1986-06-16', nationality: 'Uruguay' },
    { id: 2, name: 'Davinson Sánchez', position: 'Centre-Back', shirtNumber: 6, dateOfBirth: '1996-06-12', nationality: 'Colombia' },
    { id: 3, name: 'Abdülkerim Bardakcı', position: 'Centre-Back', shirtNumber: 42, dateOfBirth: '1994-09-07', nationality: 'Turkey' },
    { id: 4, name: 'Kaan Ayhan', position: 'Right-Back', shirtNumber: 23, dateOfBirth: '1994-11-10', nationality: 'Turkey' },
    { id: 5, name: 'Ismail Jakobs', position: 'Left-Back', shirtNumber: 4, dateOfBirth: '1999-08-17', nationality: 'Senegal' },
    { id: 6, name: 'Lucas Torreira', position: 'Defensive Midfield', shirtNumber: 34, dateOfBirth: '1996-02-11', nationality: 'Uruguay' },
    { id: 7, name: 'Gabriel Sara', position: 'Central Midfield', shirtNumber: 20, dateOfBirth: '1999-06-26', nationality: 'Brazil' },
    { id: 8, name: 'Barış Alper Yılmaz', position: 'Right Winger', shirtNumber: 53, dateOfBirth: '2000-05-23', nationality: 'Turkey' },
    { id: 9, name: 'Dries Mertens', position: 'Attacking Midfield', shirtNumber: 10, dateOfBirth: '1987-05-06', nationality: 'Belgium' },
    { id: 10, name: 'Yunus Akgün', position: 'Left Winger', shirtNumber: 11, dateOfBirth: '2000-07-07', nationality: 'Turkey' },
    { id: 11, name: 'Victor Osimhen', position: 'Centre-Forward', shirtNumber: 45, dateOfBirth: '1998-12-29', nationality: 'Nigeria' },
    { id: 12, name: 'New Signing', position: 'Centre-Forward', shirtNumber: 99, dateOfBirth: '2002-01-10', nationality: 'Turkey' },
  ];

  const normalized = normalizeFootballDataSquad(galatasaray, rawSquad);
  assert.ok(normalized.length >= 12);
  assert.ok(normalized.some((p) => p.name === 'New Signing' && p.position === 'FWD'));

  const updatedTeam = applyFootballDataToTeam(galatasaray, {
    id: 610,
    name: 'Galatasaray SK',
    crest: 'https://crests.football-data.org/610.png',
    venue: 'Ali Sami Yen Spor Kompleksi RAMS Park',
    squad: rawSquad,
  });
  assert.equal(updatedTeam.crestUrl, 'https://crests.football-data.org/610.png');
  assert.equal(updatedTeam.dataSource, 'football-data');

  const reconciled = reconcileTactics(
    { formation: '4-2-3-1', mentality: 'BALANCED', starterIds: ['stale_id_1', 'stale_id_2'] },
    updatedTeam
  );
  assert.ok(reconciled);
  assert.equal(reconciled!.starterIds.length, 11);
  assert.ok(reconciled!.starterIds.every((id) => updatedTeam.players.some((p) => p.id === id)));
});

