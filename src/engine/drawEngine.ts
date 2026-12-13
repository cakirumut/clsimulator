import { TEAMS } from '../data/teams';
import { KnockoutTie, Match, MatchStage, StandingRow, Team } from '../types/ucl';

export type Rng = () => number;

export function shuffleWithRng<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Selects the 28 automatic qualifiers and 16 Play-Off qualifier clubs (8 ties -> 8 winners = 36 total).
 * If the user picked an automatic club AND opted to start from Play-Off Qualifiers,
 * we swap them into the Play-Off path so they play the 2-legged qualifying round.
 */
export function buildInitialParticipantPools(
  userTeamId: string,
  startFromQualifiers: boolean,
  rng: Rng = Math.random
): {
  automaticIds: string[];
  playoffIds: string[];
} {
  const sorted = [...TEAMS].sort((a, b) => b.ovr - a.ovr);
  let automatic = sorted.filter((t) => !t.isPlayoffPath).slice(0, 28);
  let playoff = sorted.filter((t) => t.isPlayoffPath).slice(0, 16);

  // Fill to exact 28 and 16 if needed
  const usedIds = new Set([...automatic, ...playoff].map((t) => t.id));
  for (const t of sorted) {
    if (automatic.length < 28 && !usedIds.has(t.id)) {
      automatic.push(t);
      usedIds.add(t.id);
    }
  }
  for (const t of sorted) {
    if (playoff.length < 16 && !usedIds.has(t.id)) {
      playoff.push(t);
      usedIds.add(t.id);
    }
  }

  const inAuto = automatic.some((t) => t.id === userTeamId);
  const inPlayoff = playoff.some((t) => t.id === userTeamId);
  const userTeam = TEAMS.find((t) => t.id === userTeamId);

  if (userTeam && !inAuto && !inPlayoff) {
    if (startFromQualifiers) {
      playoff[playoff.length - 1] = userTeam;
    } else {
      automatic[automatic.length - 1] = userTeam;
    }
  } else if (userTeam && startFromQualifiers && inAuto) {
    // Swap user team into playoff pool with the highest-OVR playoff team
    const autoIdx = automatic.findIndex((t) => t.id === userTeamId);
    const swapOut = playoff[0];
    playoff[0] = userTeam;
    automatic[autoIdx] = swapOut;
  } else if (userTeam && !startFromQualifiers && inPlayoff) {
    // User explicitly opted to skip qualifiers? Normally playoff teams play qualifiers,
    // but if startFromQualifiers is false, keep automatic as-is or swap if forced.
    const pIdx = playoff.findIndex((t) => t.id === userTeamId);
    const swapOut = automatic[automatic.length - 1];
    automatic[automatic.length - 1] = userTeam;
    playoff[pIdx] = swapOut;
  }

  return {
    automaticIds: automatic.map((t) => t.id),
    playoffIds: shuffleWithRng(
      playoff.map((t) => t.id),
      rng
    ),
  };
}

export function generatePlayoffQualifierTies(
  playoffIds: string[],
  userTeamId: string,
  rng: Rng = Math.random
): {
  ties: KnockoutTie[];
  matches: Match[];
} {
  // Seed top 8 by OVR vs bottom 8
  const teams = playoffIds
    .map((id) => TEAMS.find((t) => t.id === id)!)
    .filter(Boolean)
    .sort((a, b) => b.ovr - a.ovr);

  const seeded = shuffleWithRng(teams.slice(0, 8), rng);
  const unseeded = shuffleWithRng(teams.slice(8, 16), rng);

  // Ensure user team's tie is first for clear spotlight
  const ties: KnockoutTie[] = [];
  const matches: Match[] = [];

  for (let i = 0; i < 8; i++) {
    const team1 = seeded[i]; // Seeded plays Leg 2 at home
    const team2 = unseeded[i]; // Unseeded plays Leg 1 at home
    const tieId = `qual_tie_${i + 1}`;
    const leg1Id = `${tieId}_leg1`;
    const leg2Id = `${tieId}_leg2`;

    const leg1: Match = {
      id: leg1Id,
      stage: 'PLAYOFF_QUALIFIER',
      matchweek: 1,
      tieId,
      homeTeamId: team2.id,
      awayTeamId: team1.id,
      played: false,
      homeScore: 0,
      awayScore: 0,
      events: [],
    };
    const leg2: Match = {
      id: leg2Id,
      stage: 'PLAYOFF_QUALIFIER',
      matchweek: 2,
      tieId,
      homeTeamId: team1.id,
      awayTeamId: team2.id,
      played: false,
      homeScore: 0,
      awayScore: 0,
      events: [],
    };

    ties.push({
      id: tieId,
      stage: 'PLAYOFF_QUALIFIER',
      roundIndex: i,
      team1Id: team1.id,
      team2Id: team2.id,
      leg1MatchId: leg1Id,
      leg2MatchId: leg2Id,
    });
    matches.push(leg1, leg2);
  }

  // Sort user tie to index 0
  ties.sort((a, b) => {
    const aIsUser = a.team1Id === userTeamId || a.team2Id === userTeamId ? 0 : 1;
    const bIsUser = b.team1Id === userTeamId || b.team2Id === userTeamId ? 0 : 1;
    return aIsUser - bIsUser;
  });

  return { ties, matches };
}

interface DirectedEdge {
  home: string;
  away: string;
}

/**
 * Assigns 36 qualified teams into 4 Pots of 9 teams each based on OVR.
 */
export function assignLeaguePots(qualifiedTeamIds: string[]): [Team[], Team[], Team[], Team[]] {
  const teams = qualifiedTeamIds
    .map((id) => TEAMS.find((t) => t.id === id)!)
    .filter(Boolean)
    .sort((a, b) => b.ovr - a.ovr || a.name.localeCompare(b.name));

  return [
    teams.slice(0, 9),
    teams.slice(9, 18),
    teams.slice(18, 27),
    teams.slice(27, 36),
  ];
}

/**
 * Kempe-chain 8-edge-coloring for a 36-vertex 8-regular simple graph (144 edges).
 * Guarantees 8 matchweeks with 18 disjoint matches per week.
 */
function edgeColorEightWeeks(
  nodeIds: string[],
  edges: DirectedEdge[],
  rng: Rng
): DirectedEdge[][] | null {
  const n = nodeIds.length;
  const idxMap = new Map<string, number>();
  nodeIds.forEach((id, idx) => idxMap.set(id, idx));

  const adj: number[][] = Array.from({ length: n }, () => Array(8).fill(-1));
  const edgeColors = Array<number>(edges.length).fill(-1);
  const endpoints = edges.map((e) => [idxMap.get(e.home)!, idxMap.get(e.away)!] as [number, number]);

  const order = shuffleWithRng(
    edges.map((_, i) => i),
    rng
  );

  for (const eIdx of order) {
    const [u, v] = endpoints[eIdx];
    let placed = false;

    // 1. Try a color free at both u and v
    const freeColors: number[] = [];
    for (let c = 0; c < 8; c++) {
      if (adj[u][c] === -1 && adj[v][c] === -1) {
        freeColors.push(c);
      }
    }
    if (freeColors.length > 0) {
      const c = freeColors[Math.floor(rng() * freeColors.length)];
      edgeColors[eIdx] = c;
      adj[u][c] = eIdx;
      adj[v][c] = eIdx;
      placed = true;
    }

    if (placed) continue;

    // 2. Kempe chain swap: pick cU free at u, cV free at v
    const freeU: number[] = [];
    const freeV: number[] = [];
    for (let c = 0; c < 8; c++) {
      if (adj[u][c] === -1) freeU.push(c);
      if (adj[v][c] === -1) freeV.push(c);
    }

    for (const cV of freeV) {
      for (const cU of freeU) {
        // Walk alternating cV / cU chain starting at u with color cV
        const chainEdges: number[] = [];
        let curr = u;
        let curColor = cV;
        const visitedNodes = new Set<number>([u]);
        while (adj[curr][curColor] !== -1) {
          const nextEdge = adj[curr][curColor];
          chainEdges.push(nextEdge);
          const [a, b] = endpoints[nextEdge];
          const nextNode = a === curr ? b : a;
          if (visitedNodes.has(nextNode)) break;
          visitedNodes.add(nextNode);
          curr = nextNode;
          curColor = curColor === cV ? cU : cV;
        }

        // If chain did NOT reach v, swapping colors along chain frees cV at u!
        if (curr !== v) {
          // Clear old adj entries for chain
          for (const ce of chainEdges) {
            const [a, b] = endpoints[ce];
            const oldC = edgeColors[ce];
            adj[a][oldC] = -1;
            adj[b][oldC] = -1;
          }
          // Re-assign swapped colors
          for (const ce of chainEdges) {
            const [a, b] = endpoints[ce];
            const newC = edgeColors[ce] === cV ? cU : cV;
            edgeColors[ce] = newC;
            adj[a][newC] = ce;
            adj[b][newC] = ce;
          }
          // Now cV is free at both u and v!
          if (adj[u][cV] === -1 && adj[v][cV] === -1) {
            edgeColors[eIdx] = cV;
            adj[u][cV] = eIdx;
            adj[v][cV] = eIdx;
            placed = true;
            break;
          }
        }
      }
      if (placed) break;
    }

    if (!placed) {
      return null;
    }
  }

  const weeks: DirectedEdge[][] = Array.from({ length: 8 }, () => []);
  edges.forEach((edge, i) => {
    weeks[edgeColors[i]].push(edge);
  });

  if (weeks.some((w) => w.length !== 18)) {
    return null;
  }
  return weeks;
}

/**
 * Generates the complete 36-team UCL League Phase Draw (144 matches across 8 matchweeks).
 * Every club plays 8 matches (4 Home, 4 Away): 2 opponents (1H, 1A) from each of the 4 Pots.
 */
export function generateLeagueDraw(
  qualifiedTeamIds: string[],
  rng: Rng = Math.random
): {
  pots: [Team[], Team[], Team[], Team[]];
  matches: Match[];
  matchIdsByWeek: Record<number, string[]>;
} {
  if (qualifiedTeamIds.length !== 36) {
    throw new Error(`Expected 36 qualified teams, got ${qualifiedTeamIds.length}`);
  }

  const pots = assignLeaguePots(qualifiedTeamIds);
  let weeks: DirectedEdge[][] | null = null;

  for (let attempt = 0; attempt < 40; attempt++) {
    const potPerm = pots.map((pot) => shuffleWithRng(pot, rng));
    const edges: DirectedEdge[] = [];

    // 1. Same-pot matches: 9-cycle -> 1 Home + 1 Away per team within its own Pot
    for (let p = 0; p < 4; p++) {
      const grp = potPerm[p];
      for (let i = 0; i < 9; i++) {
        edges.push({
          home: grp[i].id,
          away: grp[(i + 1) % 9].id,
        });
      }
    }

    // 2. Cross-pot matches: for each pair (p < q), each team in p hosts 1 team in q and visits 1 different team in q
    for (let p = 0; p < 4; p++) {
      for (let q = p + 1; q < 4; q++) {
        const gP = shuffleWithRng(potPerm[p], rng);
        const gQ = shuffleWithRng(potPerm[q], rng);
        const offset = 1 + Math.floor(rng() * 8); // 1..8 ensures distinct opponent
        for (let i = 0; i < 9; i++) {
          // gP[i] hosts gQ[i]
          edges.push({ home: gP[i].id, away: gQ[i].id });
          // gQ[i] hosts gP[(i + offset) % 9]
          edges.push({ home: gQ[i].id, away: gP[(i + offset) % 9].id });
        }
      }
    }

    const nodeIds = potPerm.flat().map((t) => t.id);
    weeks = edgeColorEightWeeks(nodeIds, edges, rng);
    if (weeks) break;
  }

  if (!weeks) {
    throw new Error('Failed to generate balanced 8-week schedule after retries');
  }

  const shuffledWeekIndices = shuffleWithRng([0, 1, 2, 3, 4, 5, 6, 7], rng);
  const matches: Match[] = [];
  const matchIdsByWeek: Record<number, string[]> = {};

  shuffledWeekIndices.forEach((srcIdx, wIdx) => {
    const weekNum = wIdx + 1;
    const weekEdges = weeks![srcIdx];
    matchIdsByWeek[weekNum] = [];

    weekEdges.forEach((edge, mIdx) => {
      const matchId = `lg_w${weekNum}_m${mIdx + 1}`;
      matchIdsByWeek[weekNum].push(matchId);
      matches.push({
        id: matchId,
        stage: 'LEAGUE',
        matchweek: weekNum,
        homeTeamId: edge.home,
        awayTeamId: edge.away,
        played: false,
        homeScore: 0,
        awayScore: 0,
        events: [],
      });
    });
  });

  return { pots, matches, matchIdsByWeek };
}

/**
 * Generates the Knockout Phase Play-Offs (9th–24th ranked teams -> 8 two-legged ties).
 * Seeded: 9-16 play Leg 2 at home against unseeded 17-24.
 */
export function generateKnockoutPlayoffTies(
  standings: StandingRow[],
  rng: Rng = Math.random
): {
  ties: KnockoutTie[];
  matches: Match[];
} {
  const seeded = shuffleWithRng(standings.slice(8, 16), rng);
  const unseeded = shuffleWithRng(standings.slice(16, 24), rng);

  const ties: KnockoutTie[] = [];
  const matches: Match[] = [];

  for (let i = 0; i < 8; i++) {
    const team1Id = seeded[i].teamId; // Home in Leg 2
    const team2Id = unseeded[i].teamId; // Home in Leg 1
    const tieId = `ko_po_${i + 1}`;
    const leg1Id = `${tieId}_leg1`;
    const leg2Id = `${tieId}_leg2`;

    ties.push({
      id: tieId,
      stage: 'KNOCKOUT_PLAYOFF',
      roundIndex: i,
      team1Id,
      team2Id,
      leg1MatchId: leg1Id,
      leg2MatchId: leg2Id,
    });

    matches.push(
      {
        id: leg1Id,
        stage: 'KNOCKOUT_PLAYOFF',
        matchweek: 1,
        tieId,
        homeTeamId: team2Id,
        awayTeamId: team1Id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        events: [],
      },
      {
        id: leg2Id,
        stage: 'KNOCKOUT_PLAYOFF',
        matchweek: 2,
        tieId,
        homeTeamId: team1Id,
        awayTeamId: team2Id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        events: [],
      }
    );
  }

  return { ties, matches };
}

/**
 * Generates Round of 16 Ties: Top 8 seeded (Leg 2 at home) vs 8 Knockout Play-Off winners.
 */
export function generateRoundOf16Ties(
  top8TeamIds: string[],
  playoffWinnerIds: string[],
  rng: Rng = Math.random
): {
  ties: KnockoutTie[];
  matches: Match[];
} {
  const seeded = shuffleWithRng(top8TeamIds, rng);
  const unseeded = shuffleWithRng(playoffWinnerIds, rng);

  const ties: KnockoutTie[] = [];
  const matches: Match[] = [];

  for (let i = 0; i < 8; i++) {
    const team1Id = seeded[i];
    const team2Id = unseeded[i];
    const tieId = `r16_${i + 1}`;
    const leg1Id = `${tieId}_leg1`;
    const leg2Id = `${tieId}_leg2`;

    ties.push({
      id: tieId,
      stage: 'ROUND_OF_16',
      roundIndex: i,
      team1Id,
      team2Id,
      leg1MatchId: leg1Id,
      leg2MatchId: leg2Id,
    });

    matches.push(
      {
        id: leg1Id,
        stage: 'ROUND_OF_16',
        matchweek: 1,
        tieId,
        homeTeamId: team2Id,
        awayTeamId: team1Id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        events: [],
      },
      {
        id: leg2Id,
        stage: 'ROUND_OF_16',
        matchweek: 2,
        tieId,
        homeTeamId: team1Id,
        awayTeamId: team2Id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        events: [],
      }
    );
  }

  return { ties, matches };
}

/**
 * Generates Quarter-Finals, Semi-Finals, or the Single-Match Final.
 */
export function generateKnockoutRoundTies(
  stage: 'QUARTER_FINALS' | 'SEMI_FINALS' | 'FINAL',
  advancingTeamIds: string[],
  rng: Rng = Math.random
): {
  ties: KnockoutTie[];
  matches: Match[];
} {
  const shuffled = shuffleWithRng(advancingTeamIds, rng);
  const ties: KnockoutTie[] = [];
  const matches: Match[] = [];

  if (stage === 'FINAL') {
    const tieId = 'final_1';
    const matchId = `${tieId}_leg1`;
    ties.push({
      id: tieId,
      stage: 'FINAL',
      roundIndex: 0,
      team1Id: shuffled[0],
      team2Id: shuffled[1],
      leg1MatchId: matchId,
    });
    matches.push({
      id: matchId,
      stage: 'FINAL',
      matchweek: 1,
      tieId,
      homeTeamId: shuffled[0],
      awayTeamId: shuffled[1],
      played: false,
      homeScore: 0,
      awayScore: 0,
      events: [],
    });
    return { ties, matches };
  }

  const pairCount = shuffled.length / 2;
  const prefix = stage === 'QUARTER_FINALS' ? 'qf' : 'sf';

  for (let i = 0; i < pairCount; i++) {
    const team1Id = shuffled[i * 2]; // Leg 2 home
    const team2Id = shuffled[i * 2 + 1]; // Leg 1 home
    const tieId = `${prefix}_${i + 1}`;
    const leg1Id = `${tieId}_leg1`;
    const leg2Id = `${tieId}_leg2`;

    ties.push({
      id: tieId,
      stage,
      roundIndex: i,
      team1Id,
      team2Id,
      leg1MatchId: leg1Id,
      leg2MatchId: leg2Id,
    });

    matches.push(
      {
        id: leg1Id,
        stage,
        matchweek: 1,
        tieId,
        homeTeamId: team2Id,
        awayTeamId: team1Id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        events: [],
      },
      {
        id: leg2Id,
        stage,
        matchweek: 2,
        tieId,
        homeTeamId: team1Id,
        awayTeamId: team2Id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        events: [],
      }
    );
  }

  return { ties, matches };
}
