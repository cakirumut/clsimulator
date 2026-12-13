import { getTeamById } from '../data/teams';
import {
  Formation,
  KnockoutTie,
  Match,
  MatchAnalytics,
  MatchEvent,
  Mentality,
  MomentumSlice,
  Player,
  PlayerMatchPerformance,
  Tactics,
  Team,
  TeamMatchStats,
} from '../types/ucl';
import { Rng } from './drawEngine';

export function getDefaultStarters(team: Team, formation: Formation = team.defaultFormation): string[] {
  const gks = team.players.filter((p) => p.position === 'GK').sort((a, b) => b.ovr - a.ovr);
  const defs = team.players.filter((p) => p.position === 'DEF').sort((a, b) => b.ovr - a.ovr);
  const mids = team.players.filter((p) => p.position === 'MID').sort((a, b) => b.ovr - a.ovr);
  const fwds = team.players.filter((p) => p.position === 'FWD').sort((a, b) => b.ovr - a.ovr);

  const counts: Record<Formation, { def: number; mid: number; fwd: number }> = {
    '4-3-3': { def: 4, mid: 3, fwd: 3 },
    '4-2-3-1': { def: 4, mid: 5, fwd: 1 },
    '3-5-2': { def: 3, mid: 5, fwd: 2 },
    '4-4-2': { def: 4, mid: 4, fwd: 2 },
  };
  const target = counts[formation];
  const picked: Player[] = [];
  if (gks[0]) picked.push(gks[0]);
  picked.push(...defs.slice(0, target.def));
  picked.push(...mids.slice(0, target.mid));
  picked.push(...fwds.slice(0, target.fwd));

  // Fill to 11 if any club lacks enough of one position
  const pickedSet = new Set(picked.map((p) => p.id));
  for (const player of [...team.players].sort((a, b) => b.ovr - a.ovr)) {
    if (picked.length >= 11) break;
    if (!pickedSet.has(player.id) && player.position !== 'GK') {
      picked.push(player);
      pickedSet.add(player.id);
    }
  }
  return picked.slice(0, 11).map((p) => p.id);
}

export function getDefaultTactics(team: Team): Tactics {
  return {
    formation: team.defaultFormation,
    mentality: 'BALANCED',
    starterIds: getDefaultStarters(team, team.defaultFormation),
  };
}

function getMentalityModifiers(mentality: Mentality): {
  attMod: number;
  defMod: number;
  possMod: number;
} {
  switch (mentality) {
    case 'ATTACKING':
      return { attMod: 1.12, defMod: 0.91, possMod: 1.07 };
    case 'COUNTER':
      return { attMod: 1.04, defMod: 1.03, possMod: 0.88 };
    case 'DEFENSIVE':
      return { attMod: 0.86, defMod: 1.14, possMod: 0.86 };
    default:
      return { attMod: 1.0, defMod: 1.0, possMod: 1.0 };
  }
}

function getFormationModifiers(formation: Formation): {
  attMod: number;
  midMod: number;
  defMod: number;
} {
  switch (formation) {
    case '4-3-3':
      return { attMod: 1.05, midMod: 1.0, defMod: 0.98 };
    case '4-2-3-1':
      return { attMod: 1.02, midMod: 1.04, defMod: 0.99 };
    case '3-5-2':
      return { attMod: 1.02, midMod: 1.05, defMod: 0.97 };
    case '4-4-2':
      return { attMod: 1.01, midMod: 0.98, defMod: 1.03 };
  }
}

function pickWeightedPlayer(
  players: Player[],
  weights: Record<string, number>,
  rng: Rng
): Player {
  const scored = players.map((p) => {
    const posW = weights[p.position] ?? 1;
    const ovrBoost = Math.pow(Math.max(1, p.ovr - 62), 1.35);
    return { player: p, weight: posW * ovrBoost };
  });
  const total = scored.reduce((s, x) => s + x.weight, 0);
  let r = rng() * total;
  for (const item of scored) {
    r -= item.weight;
    if (r <= 0) return item.player;
  }
  return scored[scored.length - 1]?.player ?? players[0];
}

export interface LiveMatchSession {
  matchId: string;
  stage: Match['stage'];
  homeTeam: Team;
  awayTeam: Team;
  homeTactics: Tactics;
  awayTactics: Tactics;
  isNeutralVenue: boolean;
  minute: number; // 0..90 (or 120)
  homeScore: number;
  awayScore: number;
  events: MatchEvent[];
  homeStats: TeamMatchStats;
  awayStats: TeamMatchStats;
  momentumSlices: MomentumSlice[];
  currentSliceHome: number;
  currentSliceAway: number;
  performances: Record<string, PlayerMatchPerformance>;
  homeSubsUsed: number;
  awaySubsUsed: number;
  homeSubbedOutIds: string[];
  awaySubbedOutIds: string[];
  homeRedCards: number;
  awayRedCards: number;
  penaltiesHome?: number;
  penaltiesAway?: number;
  needKnockoutResolution: boolean;
  priorLegHomeTeamAggBase: number; // Goals homeTeam scored in Leg 1
  priorLegAwayTeamAggBase: number; // Goals awayTeam scored in Leg 1
}

function buildInitialPerformances(
  team: Team,
  starterIds: string[]
): Record<string, PlayerMatchPerformance> {
  const starterSet = new Set(starterIds);
  const map: Record<string, PlayerMatchPerformance> = {};
  for (const p of team.players) {
    const started = starterSet.has(p.id);
    map[p.id] = {
      playerId: p.id,
      teamId: team.id,
      name: p.name,
      position: p.position,
      number: p.number,
      started,
      minutesPlayed: started ? 0 : 0,
      goals: 0,
      assists: 0,
      shots: 0,
      xg: 0,
      passAccuracy: Math.min(96, Math.max(70, Math.round(p.ovr * 0.98))),
      yellowCards: 0,
      redCards: 0,
      saves: 0,
      rating: 6.4,
    };
  }
  return map;
}

function emptyTeamStats(): TeamMatchStats {
  return {
    possession: 50,
    shots: 0,
    shotsOnTarget: 0,
    xg: 0,
    bigChances: 0,
    passAccuracy: 84,
    passesCompleted: 0,
    corners: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
    saves: 0,
  };
}

export function createLiveSimulation(
  match: Match,
  homeTactics?: Tactics,
  awayTactics?: Tactics,
  options?: {
    needKnockoutResolution?: boolean;
    priorLegHomeTeamAggBase?: number;
    priorLegAwayTeamAggBase?: number;
  }
): LiveMatchSession {
  const homeTeam = getTeamById(match.homeTeamId);
  const awayTeam = getTeamById(match.awayTeamId);
  const hTac = homeTactics ?? getDefaultTactics(homeTeam);
  const aTac = awayTactics ?? getDefaultTactics(awayTeam);

  return {
    matchId: match.id,
    stage: match.stage,
    homeTeam,
    awayTeam,
    homeTactics: hTac,
    awayTactics: aTac,
    isNeutralVenue: match.stage === 'FINAL',
    minute: 0,
    homeScore: 0,
    awayScore: 0,
    events: [],
    homeStats: emptyTeamStats(),
    awayStats: emptyTeamStats(),
    momentumSlices: [],
    currentSliceHome: 0,
    currentSliceAway: 0,
    performances: {
      ...buildInitialPerformances(homeTeam, hTac.starterIds),
      ...buildInitialPerformances(awayTeam, aTac.starterIds),
    },
    homeSubsUsed: 0,
    awaySubsUsed: 0,
    homeSubbedOutIds: [],
    awaySubbedOutIds: [],
    homeRedCards: 0,
    awayRedCards: 0,
    needKnockoutResolution: options?.needKnockoutResolution ?? match.stage === 'FINAL',
    priorLegHomeTeamAggBase: options?.priorLegHomeTeamAggBase ?? 0,
    priorLegAwayTeamAggBase: options?.priorLegAwayTeamAggBase ?? 0,
  };
}

function getActivePlayers(session: LiveMatchSession, side: 'home' | 'away'): Player[] {
  const team = side === 'home' ? session.homeTeam : session.awayTeam;
  const tac = side === 'home' ? session.homeTactics : session.awayTactics;
  const activeSet = new Set(tac.starterIds);
  return team.players.filter(
    (p) => activeSet.has(p.id) && (session.performances[p.id]?.redCards ?? 0) === 0
  );
}

export function applySubstitution(
  session: LiveMatchSession,
  side: 'home' | 'away',
  outPlayerId: string,
  inPlayerId: string
): LiveMatchSession {
  const tac = side === 'home' ? session.homeTactics : session.awayTactics;
  const subsUsed = side === 'home' ? session.homeSubsUsed : session.awaySubsUsed;
  const subbedOutIds = side === 'home' ? session.homeSubbedOutIds : session.awaySubbedOutIds;
  if (subsUsed >= 5) return session;
  if (
    !tac.starterIds.includes(outPlayerId) ||
    tac.starterIds.includes(inPlayerId) ||
    subbedOutIds.includes(inPlayerId)
  ) {
    return session;
  }

  const team = side === 'home' ? session.homeTeam : session.awayTeam;
  const outP = team.players.find((p) => p.id === outPlayerId);
  const inP = team.players.find((p) => p.id === inPlayerId);
  if (!outP || !inP) return session;

  const nextStarters = tac.starterIds.map((id) => (id === outPlayerId ? inPlayerId : id));
  const nextTac: Tactics = { ...tac, starterIds: nextStarters };
  const nextSubbedOut = [...subbedOutIds, outPlayerId];

  const ev: MatchEvent = {
    id: `${session.matchId}_sub_${session.minute}_${inPlayerId}`,
    minute: Math.max(1, session.minute),
    teamId: team.id,
    type: 'SUBSTITUTION',
    playerId: inP.id,
    playerName: inP.name,
    assistPlayerId: outP.id,
    assistPlayerName: outP.name,
    description: `${inP.name}, ${outP.name} yerine oyuna girdi.`,
  };

  return {
    ...session,
    homeTactics: side === 'home' ? nextTac : session.homeTactics,
    awayTactics: side === 'away' ? nextTac : session.awayTactics,
    homeSubsUsed: side === 'home' ? subsUsed + 1 : session.homeSubsUsed,
    awaySubsUsed: side === 'away' ? subsUsed + 1 : session.awaySubsUsed,
    homeSubbedOutIds: side === 'home' ? nextSubbedOut : session.homeSubbedOutIds,
    awaySubbedOutIds: side === 'away' ? nextSubbedOut : session.awaySubbedOutIds,
    events: [...session.events, ev],
  };
}

export function stepLiveSimulationMinute(
  session: LiveMatchSession,
  rng: Rng = Math.random
): LiveMatchSession {
  const nextMin = session.minute + 1;

  // Update active players' minutes
  const homeActive = getActivePlayers(session, 'home');
  const awayActive = getActivePlayers(session, 'away');
  const performances = { ...session.performances };

  for (const p of [...homeActive, ...awayActive]) {
    performances[p.id] = {
      ...performances[p.id],
      minutesPlayed: performances[p.id].minutesPlayed + 1,
    };
  }

  // Compute effective team strengths
  const hMent = getMentalityModifiers(session.homeTactics.mentality);
  const aMent = getMentalityModifiers(session.awayTactics.mentality);
  const hForm = getFormationModifiers(session.homeTactics.formation);
  const aForm = getFormationModifiers(session.awayTactics.formation);

  const homeAdv = session.isNeutralVenue ? 1.0 : 1.035;
  const hRedPenalty = Math.max(0.7, 1 - session.homeRedCards * 0.13);
  const aRedPenalty = Math.max(0.7, 1 - session.awayRedCards * 0.13);

  const hAtt = session.homeTeam.attack * hMent.attMod * hForm.attMod * homeAdv * hRedPenalty;
  const hMid = session.homeTeam.midfield * hMent.possMod * hForm.midMod * homeAdv * hRedPenalty;
  const hDef = session.homeTeam.defense * hMent.defMod * hForm.defMod * homeAdv * hRedPenalty;

  const aAtt = session.awayTeam.attack * aMent.attMod * aForm.attMod * aRedPenalty;
  const aMid = session.awayTeam.midfield * aMent.possMod * aForm.midMod * aRedPenalty;
  const aDef = session.awayTeam.defense * aMent.defMod * aForm.defMod * aRedPenalty;

  const homePossRatio = hMid / (hMid + aMid);
  const homeStats = { ...session.homeStats };
  const awayStats = { ...session.awayStats };

  // Smooth possession tracking
  const targetHomePoss = Math.min(72, Math.max(28, Math.round(homePossRatio * 100)));
  homeStats.possession = Math.round((homeStats.possession * (nextMin - 1) + targetHomePoss) / nextMin);
  awayStats.possession = 100 - homeStats.possession;

  // Pass volume per minute
  homeStats.passesCompleted += Math.round(4.5 * homePossRatio * (0.85 + rng() * 0.3));
  awayStats.passesCompleted += Math.round(4.5 * (1 - homePossRatio) * (0.85 + rng() * 0.3));

  let homeScore = session.homeScore;
  let awayScore = session.awayScore;
  const events = [...session.events];
  let sliceHome = session.currentSliceHome;
  let sliceAway = session.currentSliceAway;
  let homeRedCards = session.homeRedCards;
  let awayRedCards = session.awayRedCards;

  // Chance creation probability per minute (~0.27 total shots/min => ~24 shots/match)
  const chanceRate = 0.255;
  if (rng() < chanceRate) {
    const homeAttackProb = (hAtt + hMid * 0.4) / (hAtt + hMid * 0.4 + aAtt + aMid * 0.4);
    const isHomeAttack = rng() < homeAttackProb;
    const attTeam = isHomeAttack ? session.homeTeam : session.awayTeam;
    const defTeam = isHomeAttack ? session.awayTeam : session.homeTeam;
    const attActive = isHomeAttack ? homeActive : awayActive;
    const defActive = isHomeAttack ? awayActive : homeActive;
    const attStats = isHomeAttack ? homeStats : awayStats;
    const defStats = isHomeAttack ? awayStats : homeStats;
    const attPower = isHomeAttack ? hAtt : aAtt;
    const defPower = isHomeAttack ? aDef : hDef;

    const shooter = pickWeightedPlayer(
      attActive,
      { FWD: 5.5, MID: 2.3, DEF: 0.4, GK: 0.01 },
      rng
    );
    const assisterPool = attActive.filter((p) => p.id !== shooter.id);
    const assister =
      assisterPool.length > 0
        ? pickWeightedPlayer(assisterPool, { MID: 4.5, FWD: 3.0, DEF: 1.4, GK: 0.05 }, rng)
        : undefined;
    const keeper = defActive.find((p) => p.position === 'GK') ?? defTeam.players[0];

    // Shot quality (xG)
    const edgeRatio = Math.max(0.75, Math.min(1.4, attPower / Math.max(60, defPower)));
    const baseXg = (0.04 + Math.pow(rng(), 2.2) * 0.42) * edgeRatio;
    const xg = Number(Math.min(0.78, baseXg).toFixed(2));
    const isBigChance = xg >= 0.26;

    attStats.shots += 1;
    attStats.xg = Number((attStats.xg + xg).toFixed(2));
    if (isBigChance) attStats.bigChances += 1;

    if (isHomeAttack) {
      sliceHome += Math.round(xg * 100 + 8);
    } else {
      sliceAway += Math.round(xg * 100 + 8);
    }

    const shooterPerf = performances[shooter.id];
    if (shooterPerf) {
      performances[shooter.id] = {
        ...shooterPerf,
        shots: shooterPerf.shots + 1,
        xg: Number((shooterPerf.xg + xg).toFixed(2)),
      };
    }

    // Corner chance
    if (rng() < 0.32) {
      attStats.corners += 1;
    }

    // Determine outcome: Goal vs Saved vs Off-target/Woodwork
    const onTargetProb = Math.min(0.62, 0.34 + (shooter.ovr - 75) * 0.012);
    const isOnTarget = rng() < onTargetProb;

    if (isOnTarget) {
      attStats.shotsOnTarget += 1;
      const gkFactor = keeper ? (keeper.ovr - 75) * 0.008 : 0;
      const goalProb = Math.max(0.14, Math.min(0.68, xg * 0.92 - gkFactor + (shooter.ovr - 78) * 0.006));

      if (rng() < goalProb) {
        if (isHomeAttack) homeScore += 1;
        else awayScore += 1;

        if (performances[shooter.id]) {
          performances[shooter.id] = {
            ...performances[shooter.id],
            goals: performances[shooter.id].goals + 1,
            rating: Math.min(10, Number((performances[shooter.id].rating + 1.15).toFixed(1))),
          };
        }
        if (assister && rng() < 0.78 && performances[assister.id]) {
          performances[assister.id] = {
            ...performances[assister.id],
            assists: performances[assister.id].assists + 1,
            rating: Math.min(10, Number((performances[assister.id].rating + 0.65).toFixed(1))),
          };
        }

        const hasAssist = assister && performances[assister.id]?.assists > (session.performances[assister.id]?.assists ?? 0);
        events.push({
          id: `${session.matchId}_g_${nextMin}_${events.length}`,
          minute: nextMin,
          teamId: attTeam.id,
          type: 'GOAL',
          playerId: shooter.id,
          playerName: shooter.name,
          assistPlayerId: hasAssist ? assister?.id : undefined,
          assistPlayerName: hasAssist ? assister?.name : undefined,
          xgValue: xg,
          description: hasAssist
            ? `GOOOL! ${shooter.name}, ${assister!.name}'in pasıyla ağları sarstı (${xg.toFixed(2)} xG).`
            : `GOOOL! ${shooter.name} klas bir vuruşla topu ağlara gönderdi (${xg.toFixed(2)} xG).`,
        });
      } else {
        // Save
        defStats.saves += 1;
        if (keeper && performances[keeper.id]) {
          performances[keeper.id] = {
            ...performances[keeper.id],
            saves: performances[keeper.id].saves + 1,
            rating: Math.min(10, Number((performances[keeper.id].rating + (isBigChance ? 0.4 : 0.18)).toFixed(1))),
          };
        }
        if (isBigChance) {
          events.push({
            id: `${session.matchId}_sv_${nextMin}_${events.length}`,
            minute: nextMin,
            teamId: defTeam.id,
            type: 'BIG_SAVE',
            playerId: keeper?.id ?? '',
            playerName: keeper?.name ?? 'Kaleci',
            xgValue: xg,
            description: `Kritik kurtarış! ${keeper?.name ?? 'Kaleci'}, ${shooter.name}'in mutlak gol vuruşunu çıkardı.`,
          });
        }
      }
    } else if (isBigChance && rng() < 0.25) {
      events.push({
        id: `${session.matchId}_ww_${nextMin}_${events.length}`,
        minute: nextMin,
        teamId: attTeam.id,
        type: 'WOODWORK',
        playerId: shooter.id,
        playerName: shooter.name,
        xgValue: xg,
        description: `Direkten döndü! ${shooter.name}'in sert şutu üst direkten oyun alanına geri geldi.`,
      });
    }
  }

  // Fouls & Cards (~0.24 fouls/min)
  if (rng() < 0.23) {
    const isHomeFoul = rng() < 0.5;
    const foulTeam = isHomeFoul ? session.homeTeam : session.awayTeam;
    const foulStats = isHomeFoul ? homeStats : awayStats;
    const foulActive = isHomeFoul ? homeActive : awayActive;
    foulStats.fouls += 1;

    if (rng() < 0.16 && foulActive.length > 0) {
      const culprit = pickWeightedPlayer(
        foulActive,
        { DEF: 3.5, MID: 2.8, FWD: 1.0, GK: 0.03 },
        rng
      );
      const perf = performances[culprit.id];
      if (perf) {
        if (perf.yellowCards >= 1) {
          // Second yellow -> Red
          foulStats.yellowCards += 1;
          foulStats.redCards += 1;
          if (isHomeFoul) homeRedCards += 1;
          else awayRedCards += 1;
          performances[culprit.id] = {
            ...perf,
            yellowCards: perf.yellowCards + 1,
            redCards: 1,
            rating: Math.max(3.5, Number((perf.rating - 1.3).toFixed(1))),
          };
          events.push({
            id: `${session.matchId}_rc_${nextMin}_${events.length}`,
            minute: nextMin,
            teamId: foulTeam.id,
            type: 'RED_CARD',
            playerId: culprit.id,
            playerName: culprit.name,
            description: `KIRMIZI KART! ${culprit.name} ikinci sarı karttan oyun dışında kaldı.`,
          });
        } else {
          foulStats.yellowCards += 1;
          performances[culprit.id] = {
            ...perf,
            yellowCards: 1,
            rating: Math.max(4.0, Number((perf.rating - 0.35).toFixed(1))),
          };
          events.push({
            id: `${session.matchId}_yc_${nextMin}_${events.length}`,
            minute: nextMin,
            teamId: foulTeam.id,
            type: 'YELLOW_CARD',
            playerId: culprit.id,
            playerName: culprit.name,
            description: `Sarı kart: ${culprit.name} rakibine yaptığı müdahale sonrası uyarıldı.`,
          });
        }
      }
    }
  }

  // Record 10-minute momentum slice (0-10, 11-20, ..., 81-90)
  const momentumSlices = [...session.momentumSlices];
  if (nextMin <= 90 && nextMin % 10 === 0) {
    const startM = nextMin - 9;
    const label = startM === 1 ? "0-10'" : `${startM}-${nextMin}'`;
    momentumSlices.push({
      label,
      homePressure: Math.min(100, Math.max(12, sliceHome + Math.round(homePossRatio * 20))),
      awayPressure: Math.min(100, Math.max(12, sliceAway + Math.round((1 - homePossRatio) * 20))),
    });
    sliceHome = 0;
    sliceAway = 0;
  }

  // Automatic AI substitutions for away team around 64', 76', 84'
  let nextAwayTactics = session.awayTactics;
  let awaySubsUsed = session.awaySubsUsed;
  let awaySubbedOutIds = session.awaySubbedOutIds;
  if ((nextMin === 64 || nextMin === 76 || nextMin === 84) && awaySubsUsed < 4) {
    const bench = session.awayTeam.players
      .filter(
        (p) =>
          !nextAwayTactics.starterIds.includes(p.id) &&
          !awaySubbedOutIds.includes(p.id) &&
          p.position !== 'GK'
      )
      .sort((a, b) => b.ovr - a.ovr);
    const outCandidates = awayActive.filter((p) => p.position !== 'GK');
    if (bench[0] && outCandidates.length > 0) {
      const outP = outCandidates[outCandidates.length - 1];
      const inP = bench[0];
      nextAwayTactics = {
        ...nextAwayTactics,
        starterIds: nextAwayTactics.starterIds.map((id) => (id === outP.id ? inP.id : id)),
      };
      awaySubsUsed += 1;
      awaySubbedOutIds = [...awaySubbedOutIds, outP.id];
      events.push({
        id: `${session.matchId}_asub_${nextMin}_${inP.id}`,
        minute: nextMin,
        teamId: session.awayTeam.id,
        type: 'SUBSTITUTION',
        playerId: inP.id,
        playerName: inP.name,
        assistPlayerId: outP.id,
        assistPlayerName: outP.name,
        description: `${session.awayTeam.shortName} değişiklik: ${inP.name}, ${outP.name} yerine oyunda.`,
      });
    }
  }

  return {
    ...session,
    minute: nextMin,
    homeScore,
    awayScore,
    events,
    homeStats,
    awayStats,
    momentumSlices,
    currentSliceHome: sliceHome,
    currentSliceAway: sliceAway,
    performances,
    awayTactics: nextAwayTactics,
    awaySubsUsed,
    awaySubbedOutIds,
    homeRedCards,
    awayRedCards,
  };
}

export function simulatePenalties(
  homeTeam: Team,
  awayTeam: Team,
  rng: Rng = Math.random
): { homePens: number; awayPens: number } {
  let homePens = 0;
  let awayPens = 0;
  const hSkill = Math.min(0.84, 0.72 + (homeTeam.attack - 75) * 0.005);
  const aSkill = Math.min(0.84, 0.72 + (awayTeam.attack - 75) * 0.005);

  for (let round = 0; round < 5; round++) {
    if (rng() < hSkill) homePens += 1;
    const remainingH = 4 - round;
    const remainingA = 5 - round;
    if (homePens > awayPens + remainingA || awayPens > homePens + remainingH) {
      return { homePens, awayPens };
    }
    if (rng() < aSkill) awayPens += 1;
    if (homePens > awayPens + (4 - round) || awayPens > homePens + (4 - round)) {
      return { homePens, awayPens };
    }
  }

  // Sudden death
  let safety = 0;
  while (homePens === awayPens && safety < 25) {
    if (rng() < hSkill) homePens += 1;
    if (rng() < aSkill) awayPens += 1;
    safety += 1;
  }
  if (homePens === awayPens) homePens += 1;
  return { homePens, awayPens };
}

export function finalizeLiveSimulation(
  session: LiveMatchSession,
  baseMatch: Match,
  rng: Rng = Math.random
): Match {
  let finalSession = session;

  // Check if Extra Time is needed (single-match Final tied at 90', or Leg 2 aggregate tied)
  const aggHome = session.priorLegHomeTeamAggBase + session.homeScore;
  const aggAway = session.priorLegAwayTeamAggBase + session.awayScore;
  const isTied =
    session.stage === 'FINAL'
      ? session.homeScore === session.awayScore
      : aggHome === aggAway;

  let extraTimeHome: number | undefined;
  let extraTimeAway: number | undefined;
  let penaltiesHome: number | undefined;
  let penaltiesAway: number | undefined;
  let winnerId: string | undefined;

  if (session.needKnockoutResolution && isTied) {
    const scoreBeforeETHome = finalSession.homeScore;
    const scoreBeforeETAway = finalSession.awayScore;
    for (let m = 91; m <= 120; m++) {
      finalSession = stepLiveSimulationMinute(finalSession, rng);
    }
    extraTimeHome = finalSession.homeScore - scoreBeforeETHome;
    extraTimeAway = finalSession.awayScore - scoreBeforeETAway;

    const postAggH = finalSession.priorLegHomeTeamAggBase + finalSession.homeScore;
    const postAggA = finalSession.priorLegAwayTeamAggBase + finalSession.awayScore;
    const stillTied =
      finalSession.stage === 'FINAL'
        ? finalSession.homeScore === finalSession.awayScore
        : postAggH === postAggA;

    if (stillTied) {
      const pens = simulatePenalties(finalSession.homeTeam, finalSession.awayTeam, rng);
      penaltiesHome = pens.homePens;
      penaltiesAway = pens.awayPens;
      winnerId = pens.homePens > pens.awayPens ? finalSession.homeTeam.id : finalSession.awayTeam.id;
    } else {
      winnerId =
        finalSession.stage === 'FINAL'
          ? finalSession.homeScore > finalSession.awayScore
            ? finalSession.homeTeam.id
            : finalSession.awayTeam.id
          : postAggH > postAggA
          ? finalSession.homeTeam.id
          : finalSession.awayTeam.id;
    }
  } else if (session.stage === 'FINAL') {
    winnerId =
      finalSession.homeScore > finalSession.awayScore
        ? finalSession.homeTeam.id
        : finalSession.awayTeam.id;
  } else if (session.needKnockoutResolution) {
    winnerId = aggHome > aggAway ? finalSession.homeTeam.id : finalSession.awayTeam.id;
  } else {
    if (finalSession.homeScore > finalSession.awayScore) winnerId = finalSession.homeTeam.id;
    else if (finalSession.awayScore > finalSession.homeScore) winnerId = finalSession.awayTeam.id;
  }

  // Pass accuracy calculation
  const hPassAcc = Math.min(
    94,
    Math.max(72, Math.round(76 + (finalSession.homeTeam.midfield - 72) * 0.65 + (rng() - 0.5) * 4))
  );
  const aPassAcc = Math.min(
    94,
    Math.max(72, Math.round(76 + (finalSession.awayTeam.midfield - 72) * 0.65 + (rng() - 0.5) * 4))
  );

  const homeStats: TeamMatchStats = {
    ...finalSession.homeStats,
    passAccuracy: hPassAcc,
  };
  const awayStats: TeamMatchStats = {
    ...finalSession.awayStats,
    passAccuracy: aPassAcc,
  };

  // Finalize player ratings (clean sheet & team result bonus)
  const homeWon = finalSession.homeScore > finalSession.awayScore;
  const awayWon = finalSession.awayScore > finalSession.homeScore;
  const perfList = Object.values(finalSession.performances)
    .filter((p) => p.minutesPlayed > 0)
    .map((p) => {
      let bonus = 0;
      const isHome = p.teamId === finalSession.homeTeam.id;
      const goalsConceded = isHome ? finalSession.awayScore : finalSession.homeScore;
      if ((isHome && homeWon) || (!isHome && awayWon)) bonus += 0.3;
      if ((p.position === 'GK' || p.position === 'DEF') && goalsConceded === 0) bonus += 0.5;
      if ((p.position === 'GK' || p.position === 'DEF') && goalsConceded >= 3) bonus -= 0.4;
      const finalRating = Math.min(10, Math.max(4.2, Number((p.rating + bonus).toFixed(1))));
      return { ...p, rating: finalRating };
    });

  let motmPlayerId = perfList[0]?.playerId ?? '';
  let maxRating = -1;
  for (const p of perfList) {
    if (p.rating > maxRating) {
      maxRating = p.rating;
      motmPlayerId = p.playerId;
    }
  }
  const finalPerformances = perfList.map((p) => ({
    ...p,
    isMotm: p.playerId === motmPlayerId,
  }));

  // Ensure 9 momentum slices exist
  const momentum = finalSession.momentumSlices.slice(0, 9);
  while (momentum.length < 9) {
    const idx = momentum.length;
    const startM = idx * 10 + (idx === 0 ? 0 : 1);
    const endM = (idx + 1) * 10;
    momentum.push({
      label: idx === 0 ? "0-10'" : `${startM}-${endM}'`,
      homePressure: 40,
      awayPressure: 40,
    });
  }

  const analytics: MatchAnalytics = {
    homeStats,
    awayStats,
    momentum,
    playerPerformances: finalPerformances,
    motmPlayerId,
  };

  return {
    ...baseMatch,
    played: true,
    homeScore: finalSession.homeScore,
    awayScore: finalSession.awayScore,
    extraTimeHome,
    extraTimeAway,
    penaltiesHome,
    penaltiesAway,
    winnerId,
    events: finalSession.events,
    analytics,
    homeFormation: finalSession.homeTactics.formation,
    awayFormation: finalSession.awayTactics.formation,
  };
}

export function simulateFullMatch(
  match: Match,
  options?: {
    homeTactics?: Tactics;
    awayTactics?: Tactics;
    needKnockoutResolution?: boolean;
    priorLegHomeTeamAggBase?: number;
    priorLegAwayTeamAggBase?: number;
    rng?: Rng;
  }
): Match {
  const rng = options?.rng ?? Math.random;
  let session = createLiveSimulation(match, options?.homeTactics, options?.awayTactics, options);
  for (let m = 1; m <= 90; m++) {
    session = stepLiveSimulationMinute(session, rng);
  }
  return finalizeLiveSimulation(session, match, rng);
}

export function resolveTieFromLegs(
  tie: KnockoutTie,
  leg1: Match,
  leg2?: Match
): KnockoutTie {
  if (!leg2) {
    // Single-match Final
    return {
      ...tie,
      aggregateTeam1: leg1.homeScore,
      aggregateTeam2: leg1.awayScore,
      winnerId: leg1.winnerId,
      decidedBy:
        leg1.penaltiesHome !== undefined
          ? 'PENALTIES'
          : leg1.extraTimeHome !== undefined
          ? 'EXTRA_TIME'
          : 'AGGREGATE',
    };
  }
  // In our draw convention: Leg 1 is team2 (Home) vs team1 (Away); Leg 2 is team1 (Home) vs team2 (Away)
  const team1Goals = leg1.awayScore + leg2.homeScore;
  const team2Goals = leg1.homeScore + leg2.awayScore;
  const decidedBy: KnockoutTie['decidedBy'] =
    leg2.penaltiesHome !== undefined
      ? 'PENALTIES'
      : leg2.extraTimeHome !== undefined
      ? 'EXTRA_TIME'
      : 'AGGREGATE';

  return {
    ...tie,
    aggregateTeam1: team1Goals,
    aggregateTeam2: team2Goals,
    winnerId: leg2.winnerId ?? (team1Goals >= team2Goals ? tie.team1Id : tie.team2Id),
    decidedBy,
  };
}
