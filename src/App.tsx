import { useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  getTeamById,
  getTeamsVersion,
  subscribeTeamsChange,
  syncFootballDataTeams,
  syncSingleFootballDataTeam,
} from './data/teams';
import { FootballDataTeamRaw, reconcileTactics } from './engine/footballDataMapper';
import {
  assignLeaguePots,
  buildInitialParticipantPools,
  generateKnockoutPlayoffTies,
  generateKnockoutRoundTies,
  generateLeagueDraw,
  generatePlayoffQualifierTies,
  generateRoundOf16Ties,
} from './engine/drawEngine';
import {
  getDefaultTactics,
  resolveTieFromLegs,
  simulateFullMatch,
} from './engine/matchSimulator';
import {
  calculatePlayerLeaderboard,
  calculateStandings,
  simulateRemainingWeekMatches,
} from './engine/standingsEngine';
import {
  KnockoutTie,
  Match,
  MatchStage,
  Tactics,
  TournamentState,
} from './types/ucl';
import { DrawCeremonyView } from './components/DrawCeremonyView';
import { MatchAnalysisModal } from './components/MatchAnalysisModal';
import { MatchDayLiveModal } from './components/MatchDayLiveModal';
import { SeasonOutcomeModal } from './components/SeasonOutcomeModal';
import { TeamSelectView } from './components/TeamSelectView';
import { TitleScreen } from './components/TitleScreen';
import { TournamentDashboard } from './components/TournamentDashboard';

const STORAGE_KEY = 'ucl_sim_career_v1';

function createEmptyState(phase: TournamentState['phase'] = 'TITLE'): TournamentState {
  return {
    phase,
    userTeamId: null,
    startFromQualifiers: false,
    qualifiedTeamIds: [],
    eliminatedInQualifiersIds: [],
    currentMatchweek: 1,
    currentKnockoutStage: null,
    currentKnockoutLeg: 1,
    matches: {},
    qualifierTieIds: [],
    leagueMatchIdsByWeek: {},
    knockoutTies: {},
    userTactics: null,
    championTeamId: null,
    userEliminatedStage: null,
    drawCompletedPots: 0,
  };
}

function loadSavedState(): TournamentState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TournamentState;
    if (parsed && parsed.userTeamId && parsed.phase !== 'TITLE') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [savedCareer, setSavedCareer] = useState<TournamentState | null>(() => loadSavedState());

  const [state, setState] = useState<TournamentState>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const existing = loadSavedState();
      return existing ?? createEmptyState('TEAM_SELECT');
    }
    return createEmptyState('TITLE');
  });

  const [liveMatch, setLiveMatch] = useState<Match | null>(null);
  const [inspectedMatch, setInspectedMatch] = useState<Match | null>(null);
  const [showOutcomeModal, setShowOutcomeModal] = useState<boolean>(false);
  const [teamsVersion, setTeamsVersion] = useState<number>(() => getTeamsVersion());
  const [isSyncingTeams, setIsSyncingTeams] = useState<boolean>(false);

  useEffect(() => {
    return subscribeTeamsChange(() => {
      setTeamsVersion(getTeamsVersion());
    });
  }, []);

  const syncFootballData = useCallback(async (forceRefresh = false) => {
    setIsSyncingTeams(true);
    try {
      const url = forceRefresh
        ? '/api/football-data/cl-teams?refresh=1'
        : '/api/football-data/cl-teams';
      const res = await fetch(url);
      if (!res.ok) return 0;
      const payload = (await res.json()) as {
        teams?: FootballDataTeamRaw[];
      };
      if (Array.isArray(payload.teams) && payload.teams.length > 0) {
        return syncFootballDataTeams(payload.teams);
      }
      return 0;
    } catch {
      return 0;
    } finally {
      setIsSyncingTeams(false);
    }
  }, []);

  useEffect(() => {
    void syncFootballData(false);
  }, [syncFootballData]);

  // Handle selecting a team -> also hydrate live squad if football-data ID exists
  const handleInspectTeamDetail = useCallback(async (teamId: string) => {
    const team = getTeamById(teamId);
    if (!team.footballDataId || team.dataSource === 'football-data') return;
    try {
      const res = await fetch(`/api/football-data/team/${team.footballDataId}`);
      if (!res.ok) return;
      const payload = (await res.json()) as { team?: FootballDataTeamRaw | null };
      if (payload.team) {
        syncSingleFootballDataTeam(team.id, payload.team);
      }
    } catch {
      // Ignore network errors, local roster stays active
    }
  }, []);

  // Keep userTactics valid if real football-data squad replaces initial roster IDs
  useEffect(() => {
    setState((prev) => {
      if (!prev.userTeamId || !prev.userTactics) return prev;
      const currentTeam = getTeamById(prev.userTeamId);
      const reconciled = reconcileTactics(prev.userTactics, currentTeam);
      if (
        reconciled &&
        reconciled.starterIds.join(',') !== prev.userTactics.starterIds.join(',')
      ) {
        return { ...prev, userTactics: reconciled };
      }
      return prev;
    });
  }, [teamsVersion]);

  // Keep document.body.dataset.state synced for game shell clarity
  useEffect(() => {
    if (state.phase === 'TITLE') {
      document.body.dataset.state = 'title';
    } else if (state.phase === 'SEASON_OVER') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [state.phase]);

  // Persist career in localStorage whenever user has an active team
  useEffect(() => {
    if (state.userTeamId && state.phase !== 'TITLE' && state.phase !== 'TEAM_SELECT') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        setSavedCareer(state);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [state]);

  const userTeam = useMemo(
    () => (state.userTeamId ? getTeamById(state.userTeamId) : null),
    [state.userTeamId, teamsVersion]
  );

  const standings = useMemo(() => {
    if (state.qualifiedTeamIds.length === 0) return [];
    return calculateStandings(state.qualifiedTeamIds, Object.values(state.matches));
  }, [state.qualifiedTeamIds, state.matches]);

  const playerLeaderboard = useMemo(
    () => calculatePlayerLeaderboard(Object.values(state.matches)),
    [state.matches]
  );

  // Handle Team Selection -> Play-Off Qualifiers or League Draw
  const handleSelectTeam = (teamId: string, startFromQualifiers: boolean) => {
    const team = getTeamById(teamId);
    const { automaticIds, playoffIds } = buildInitialParticipantPools(teamId, startFromQualifiers);
    const { ties, matches } = generatePlayoffQualifierTies(playoffIds, teamId);

    const matchMap: Record<string, Match> = {};
    matches.forEach((m) => (matchMap[m.id] = m));
    const tieMap: Record<string, KnockoutTie> = {};
    ties.forEach((t) => (tieMap[t.id] = t));

    if (startFromQualifiers) {
      setState({
        ...createEmptyState('KNOCKOUT_PHASE'),
        userTeamId: teamId,
        startFromQualifiers: true,
        qualifiedTeamIds: automaticIds, // 8 qualifier winners added after Play-Off Qualifiers
        currentKnockoutStage: 'PLAYOFF_QUALIFIER',
        currentKnockoutLeg: 1,
        matches: matchMap,
        qualifierTieIds: ties.map((t) => t.id),
        knockoutTies: tieMap,
        userTactics: getDefaultTactics(team),
      });
    } else {
      // Auto-simulate the 8 Play-Off Qualifier ties to complete the 36 teams
      const qualifierWinnerIds: string[] = [];
      const eliminatedIds: string[] = [];
      for (const tie of ties) {
        const leg1 = simulateFullMatch(matchMap[tie.leg1MatchId]);
        matchMap[leg1.id] = leg1;
        const leg2 = simulateFullMatch(matchMap[tie.leg2MatchId!], {
          needKnockoutResolution: true,
          priorLegHomeTeamAggBase: leg1.awayScore,
          priorLegAwayTeamAggBase: leg1.homeScore,
        });
        matchMap[leg2.id] = leg2;
        const resolved = resolveTieFromLegs(tie, leg1, leg2);
        tieMap[tie.id] = resolved;
        qualifierWinnerIds.push(resolved.winnerId!);
        eliminatedIds.push(resolved.winnerId === tie.team1Id ? tie.team2Id : tie.team1Id);
      }

      const qualified36 = [...automaticIds, ...qualifierWinnerIds];
      const { matches: lgMatches, matchIdsByWeek } = generateLeagueDraw(qualified36);
      lgMatches.forEach((m) => (matchMap[m.id] = m));

      setState({
        ...createEmptyState('LEAGUE_DRAW'),
        userTeamId: teamId,
        startFromQualifiers: false,
        qualifiedTeamIds: qualified36,
        eliminatedInQualifiersIds: eliminatedIds,
        currentMatchweek: 1,
        matches: matchMap,
        qualifierTieIds: ties.map((t) => t.id),
        leagueMatchIdsByWeek: matchIdsByWeek,
        knockoutTies: tieMap,
        userTactics: getDefaultTactics(team),
      });
    }
  };

  // Auto-simulate remaining knockout rounds to crown season champion if user is eliminated
  const finishRemainingTournamentForAI = (
    startingStage: Exclude<MatchStage, 'LEAGUE'>,
    advancingIds: string[],
    matchMap: Record<string, Match>,
    tieMap: Record<string, KnockoutTie>,
    leagueStandings: ReturnType<typeof calculateStandings>
  ): string => {
    let stage: Exclude<MatchStage, 'LEAGUE'> | null = startingStage;
    let currentTeams = advancingIds;

    while (stage) {
      let roundTies: KnockoutTie[] = [];
      let roundMatches: Match[] = [];

      if (stage === 'KNOCKOUT_PLAYOFF') {
        const res = generateKnockoutPlayoffTies(leagueStandings);
        roundTies = res.ties;
        roundMatches = res.matches;
      } else if (stage === 'ROUND_OF_16') {
        const top8 = leagueStandings.slice(0, 8).map((r) => r.teamId);
        const res = generateRoundOf16Ties(top8, currentTeams);
        roundTies = res.ties;
        roundMatches = res.matches;
      } else if (stage === 'QUARTER_FINALS' || stage === 'SEMI_FINALS' || stage === 'FINAL') {
        const res = generateKnockoutRoundTies(stage, currentTeams);
        roundTies = res.ties;
        roundMatches = res.matches;
      }

      roundMatches.forEach((m) => (matchMap[m.id] = m));
      roundTies.forEach((t) => (tieMap[t.id] = t));

      const winners: string[] = [];
      for (const tie of roundTies) {
        if (!tie.leg2MatchId) {
          const finalM = simulateFullMatch(matchMap[tie.leg1MatchId], {
            needKnockoutResolution: true,
          });
          matchMap[finalM.id] = finalM;
          const resolved = resolveTieFromLegs(tie, finalM);
          tieMap[tie.id] = resolved;
          winners.push(resolved.winnerId!);
        } else {
          const leg1 = simulateFullMatch(matchMap[tie.leg1MatchId]);
          matchMap[leg1.id] = leg1;
          const leg2 = simulateFullMatch(matchMap[tie.leg2MatchId], {
            needKnockoutResolution: true,
            priorLegHomeTeamAggBase: leg1.awayScore,
            priorLegAwayTeamAggBase: leg1.homeScore,
          });
          matchMap[leg2.id] = leg2;
          const resolved = resolveTieFromLegs(tie, leg1, leg2);
          tieMap[tie.id] = resolved;
          winners.push(resolved.winnerId!);
        }
      }

      currentTeams = winners;
      if (stage === 'KNOCKOUT_PLAYOFF') stage = 'ROUND_OF_16';
      else if (stage === 'ROUND_OF_16') stage = 'QUARTER_FINALS';
      else if (stage === 'QUARTER_FINALS') stage = 'SEMI_FINALS';
      else if (stage === 'SEMI_FINALS') stage = 'FINAL';
      else stage = null;
    }

    return currentTeams[0];
  };

  // Core progression after user finishes (or quick-sims) a match
  const handleMatchCompleted = (completedUserMatch: Match, updatedUserTactics?: Tactics) => {
    setLiveMatch(null);

    setState((prev) => {
      if (!prev.userTeamId) return prev;
      const nextMatches: Record<string, Match> = {
        ...prev.matches,
        [completedUserMatch.id]: completedUserMatch,
      };
      const nextTies: Record<string, KnockoutTie> = { ...prev.knockoutTies };
      const nextTactics = updatedUserTactics ?? prev.userTactics;

      // 1. LEAGUE PHASE PROGRESSION
      if (prev.phase === 'LEAGUE_PHASE') {
        const weekIds = prev.leagueMatchIdsByWeek[prev.currentMatchweek] ?? [];
        const updatedMap = simulateRemainingWeekMatches(
          weekIds,
          nextMatches,
          completedUserMatch.id
        );

        if (prev.currentMatchweek < 8) {
          return {
            ...prev,
            matches: updatedMap,
            userTactics: nextTactics,
            currentMatchweek: prev.currentMatchweek + 1,
          };
        }

        // End of Week 8 -> compute final 36-team League Standings
        const finalStandings = calculateStandings(prev.qualifiedTeamIds, Object.values(updatedMap));
        const userRow = finalStandings.find((r) => r.teamId === prev.userTeamId);
        const userRank = userRow?.rank ?? 36;

        if (userRank > 24) {
          // Eliminated in League Phase -> AI simulates Knockout to Final
          const championId = finishRemainingTournamentForAI(
            'KNOCKOUT_PLAYOFF',
            [],
            updatedMap,
            nextTies,
            finalStandings
          );
          setShowOutcomeModal(true);
          return {
            ...prev,
            phase: 'SEASON_OVER',
            matches: updatedMap,
            knockoutTies: nextTies,
            userTactics: nextTactics,
            userEliminatedStage: 'LEAGUE',
            championTeamId: championId,
          };
        }

        // Top 24: Generate KNOCKOUT_PLAYOFF ties (9th-24th)
        const koPlayoff = generateKnockoutPlayoffTies(finalStandings);
        koPlayoff.matches.forEach((m) => (updatedMap[m.id] = m));
        koPlayoff.ties.forEach((t) => (nextTies[t.id] = t));

        if (userRank <= 8) {
          // User earned a Bye directly to Round of 16 -> simulate Knockout Play-Off automatically
          const poWinners: string[] = [];
          for (const tie of koPlayoff.ties) {
            const leg1 = simulateFullMatch(updatedMap[tie.leg1MatchId]);
            updatedMap[leg1.id] = leg1;
            const leg2 = simulateFullMatch(updatedMap[tie.leg2MatchId!], {
              needKnockoutResolution: true,
              priorLegHomeTeamAggBase: leg1.awayScore,
              priorLegAwayTeamAggBase: leg1.homeScore,
            });
            updatedMap[leg2.id] = leg2;
            const resolved = resolveTieFromLegs(tie, leg1, leg2);
            nextTies[tie.id] = resolved;
            poWinners.push(resolved.winnerId!);
          }

          const top8Ids = finalStandings.slice(0, 8).map((r) => r.teamId);
          const r16 = generateRoundOf16Ties(top8Ids, poWinners);
          r16.matches.forEach((m) => (updatedMap[m.id] = m));
          r16.ties.forEach((t) => (nextTies[t.id] = t));

          return {
            ...prev,
            phase: 'KNOCKOUT_DRAW',
            currentKnockoutStage: 'ROUND_OF_16',
            currentKnockoutLeg: 1,
            matches: updatedMap,
            knockoutTies: nextTies,
            userTactics: nextTactics,
          };
        }

        // User finished 9-24 -> goes to Knockout Play-Off Draw
        return {
          ...prev,
          phase: 'KNOCKOUT_DRAW',
          currentKnockoutStage: 'KNOCKOUT_PLAYOFF',
          currentKnockoutLeg: 1,
          matches: updatedMap,
          knockoutTies: nextTies,
          userTactics: nextTactics,
        };
      }

      // 2. KNOCKOUT / PLAYOFF QUALIFIER PROGRESSION
      if (prev.phase === 'KNOCKOUT_PHASE' && prev.currentKnockoutStage) {
        const stage = prev.currentKnockoutStage;
        const leg = prev.currentKnockoutLeg;
        const stageTies = Object.values(nextTies)
          .filter((t) => t.stage === stage)
          .sort((a, b) => a.roundIndex - b.roundIndex);

        // Simulate all other ties in this leg
        for (const tie of stageTies) {
          const mId = leg === 1 ? tie.leg1MatchId : tie.leg2MatchId!;
          if (mId === completedUserMatch.id) continue;
          const m = nextMatches[mId];
          if (!m || m.played) continue;

          if (stage === 'FINAL') {
            nextMatches[mId] = simulateFullMatch(m, { needKnockoutResolution: true });
          } else if (leg === 2) {
            const leg1 = nextMatches[tie.leg1MatchId];
            nextMatches[mId] = simulateFullMatch(m, {
              needKnockoutResolution: true,
              priorLegHomeTeamAggBase: leg1.awayScore,
              priorLegAwayTeamAggBase: leg1.homeScore,
            });
          } else {
            nextMatches[mId] = simulateFullMatch(m);
          }
        }

        // If Leg 1 of a 2-legged tie, advance to Leg 2
        if (stage !== 'FINAL' && leg === 1) {
          return {
            ...prev,
            matches: nextMatches,
            userTactics: nextTactics,
            currentKnockoutLeg: 2,
          };
        }

        // Resolve all ties in this stage
        const winners: string[] = [];
        for (const tie of stageTies) {
          const leg1 = nextMatches[tie.leg1MatchId];
          const leg2 = tie.leg2MatchId ? nextMatches[tie.leg2MatchId] : undefined;
          const resolved = resolveTieFromLegs(tie, leg1, leg2);
          nextTies[tie.id] = resolved;
          winners.push(resolved.winnerId!);
        }

        // Special case: PLAYOFF_QUALIFIER -> advances to 36-team LEAGUE_DRAW
        if (stage === 'PLAYOFF_QUALIFIER') {
          const userWon = winners.includes(prev.userTeamId);
          if (!userWon) {
            // User eliminated in Playoff Qualifiers -> complete season in background
            const qualified36 = [...prev.qualifiedTeamIds, ...winners];
            const { matches: lgMatches, matchIdsByWeek } = generateLeagueDraw(qualified36);
            lgMatches.forEach((m) => (nextMatches[m.id] = simulateFullMatch(m)));
            const lgStandings = calculateStandings(qualified36, Object.values(nextMatches));
            const championId = finishRemainingTournamentForAI(
              'KNOCKOUT_PLAYOFF',
              [],
              nextMatches,
              nextTies,
              lgStandings
            );
            setShowOutcomeModal(true);
            return {
              ...prev,
              phase: 'SEASON_OVER',
              qualifiedTeamIds: qualified36,
              leagueMatchIdsByWeek: matchIdsByWeek,
              matches: nextMatches,
              knockoutTies: nextTies,
              userTactics: nextTactics,
              userEliminatedStage: 'PLAYOFF_QUALIFIER',
              championTeamId: championId,
            };
          }

          const qualified36 = [...prev.qualifiedTeamIds, ...winners];
          const { matches: lgMatches, matchIdsByWeek } = generateLeagueDraw(qualified36);
          lgMatches.forEach((m) => (nextMatches[m.id] = m));

          return {
            ...prev,
            phase: 'LEAGUE_DRAW',
            qualifiedTeamIds: qualified36,
            currentMatchweek: 1,
            currentKnockoutStage: null,
            currentKnockoutLeg: 1,
            matches: nextMatches,
            leagueMatchIdsByWeek: matchIdsByWeek,
            knockoutTies: nextTies,
            userTactics: nextTactics,
          };
        }

        // If FINAL completed
        if (stage === 'FINAL') {
          const champId = winners[0];
          setShowOutcomeModal(true);
          return {
            ...prev,
            phase: 'SEASON_OVER',
            matches: nextMatches,
            knockoutTies: nextTies,
            userTactics: nextTactics,
            championTeamId: champId,
            userEliminatedStage: champId === prev.userTeamId ? null : 'FINAL',
          };
        }

        // Check if user survived this knockout round
        const userSurvived = winners.includes(prev.userTeamId);
        const nextStageMap: Record<
          'KNOCKOUT_PLAYOFF' | 'ROUND_OF_16' | 'QUARTER_FINALS' | 'SEMI_FINALS',
          Exclude<MatchStage, 'LEAGUE'>
        > = {
          KNOCKOUT_PLAYOFF: 'ROUND_OF_16',
          ROUND_OF_16: 'QUARTER_FINALS',
          QUARTER_FINALS: 'SEMI_FINALS',
          SEMI_FINALS: 'FINAL',
        };
        const nextStage =
          nextStageMap[stage as 'KNOCKOUT_PLAYOFF' | 'ROUND_OF_16' | 'QUARTER_FINALS' | 'SEMI_FINALS'];

        if (!userSurvived) {
          const lgStandings = calculateStandings(prev.qualifiedTeamIds, Object.values(nextMatches));
          const championId = finishRemainingTournamentForAI(
            nextStage,
            winners,
            nextMatches,
            nextTies,
            lgStandings
          );
          setShowOutcomeModal(true);
          return {
            ...prev,
            phase: 'SEASON_OVER',
            matches: nextMatches,
            knockoutTies: nextTies,
            userTactics: nextTactics,
            userEliminatedStage: stage,
            championTeamId: championId,
          };
        }

        // User advances -> generate next knockout round ties & show draw ceremony
        if (nextStage === 'ROUND_OF_16') {
          const lgStandings = calculateStandings(prev.qualifiedTeamIds, Object.values(nextMatches));
          const top8Ids = lgStandings.slice(0, 8).map((r) => r.teamId);
          const r16 = generateRoundOf16Ties(top8Ids, winners);
          r16.matches.forEach((m) => (nextMatches[m.id] = m));
          r16.ties.forEach((t) => (nextTies[t.id] = t));
        } else if (
          nextStage === 'QUARTER_FINALS' ||
          nextStage === 'SEMI_FINALS' ||
          nextStage === 'FINAL'
        ) {
          const nxt = generateKnockoutRoundTies(nextStage, winners);
          nxt.matches.forEach((m) => (nextMatches[m.id] = m));
          nxt.ties.forEach((t) => (nextTies[t.id] = t));
        }

        return {
          ...prev,
          phase: 'KNOCKOUT_DRAW',
          currentKnockoutStage: nextStage,
          currentKnockoutLeg: 1,
          matches: nextMatches,
          knockoutTies: nextTies,
          userTactics: nextTactics,
        };
      }

      return prev;
    });
  };

  // Determine user's upcoming match & prior leg match (if Leg 2)
  const { userNextMatch, userPriorLegMatch } = useMemo(() => {
    if (!state.userTeamId) return { userNextMatch: null, userPriorLegMatch: undefined };

    if (state.phase === 'LEAGUE_PHASE') {
      const weekIds = state.leagueMatchIdsByWeek[state.currentMatchweek] ?? [];
      const m = weekIds
        .map((id) => state.matches[id])
        .find(
          (x) =>
            x &&
            !x.played &&
            (x.homeTeamId === state.userTeamId || x.awayTeamId === state.userTeamId)
        );
      return { userNextMatch: m ?? null, userPriorLegMatch: undefined };
    }

    if (state.phase === 'KNOCKOUT_PHASE' && state.currentKnockoutStage) {
      const userTie = Object.values(state.knockoutTies).find(
        (t) =>
          t.stage === state.currentKnockoutStage &&
          (t.team1Id === state.userTeamId || t.team2Id === state.userTeamId)
      );
      if (!userTie) return { userNextMatch: null, userPriorLegMatch: undefined };
      const legId =
        state.currentKnockoutLeg === 1
          ? userTie.leg1MatchId
          : userTie.leg2MatchId ?? userTie.leg1MatchId;
      const m = state.matches[legId];
      const prior =
        state.currentKnockoutLeg === 2 ? state.matches[userTie.leg1MatchId] : undefined;
      return { userNextMatch: m && !m.played ? m : null, userPriorLegMatch: prior };
    }

    return { userNextMatch: null, userPriorLegMatch: undefined };
  }, [state]);

  const handleQuickSimWeek = () => {
    if (!userNextMatch || !userTeam || !state.userTactics) return;
    const isHome = userNextMatch.homeTeamId === userTeam.id;
    const isLeg2 =
      userNextMatch.stage !== 'LEAGUE' &&
      userNextMatch.stage !== 'FINAL' &&
      userNextMatch.matchweek === 2;
    const needKnockoutResolution = userNextMatch.stage === 'FINAL' || isLeg2;

    const simResult = simulateFullMatch(userNextMatch, {
      homeTactics: isHome ? state.userTactics : undefined,
      awayTactics: !isHome ? state.userTactics : undefined,
      needKnockoutResolution,
      priorLegHomeTeamAggBase: userPriorLegMatch ? userPriorLegMatch.awayScore : 0,
      priorLegAwayTeamAggBase: userPriorLegMatch ? userPriorLegMatch.homeScore : 0,
    });
    handleMatchCompleted(simResult);
  };

  const handleResetCareer = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSavedCareer(null);
    setShowOutcomeModal(false);
    setLiveMatch(null);
    setInspectedMatch(null);
    setState(createEmptyState('TEAM_SELECT'));
  };

  const renderContent = () => {
    if (state.phase === 'TITLE') {
      return (
        <TitleScreen
          hasSavedCareer={Boolean(savedCareer)}
          savedTeamName={savedCareer?.userTeamId ? getTeamById(savedCareer.userTeamId).name : undefined}
          onStartNew={() => {
            setShowOutcomeModal(false);
            setState(createEmptyState('TEAM_SELECT'));
          }}
          onResumeSaved={() => {
            if (savedCareer) {
              setState(savedCareer);
            }
          }}
        />
      );
    }

    if (state.phase === 'TEAM_SELECT' || !userTeam || !state.userTactics) {
      return (
        <TeamSelectView
          teamsVersion={teamsVersion}
          isSyncingTeams={isSyncingTeams}
          onRefreshTeams={() => syncFootballData(true)}
          onInspectTeam={handleInspectTeamDetail}
          onSelectTeam={handleSelectTeam}
          onBackToTitle={() => setState(createEmptyState('TITLE'))}
        />
      );
    }

    if (state.phase === 'LEAGUE_DRAW') {
      const pots = assignLeaguePots(state.qualifiedTeamIds);
      const userMatches = Object.values(state.matches)
        .filter(
          (m) =>
            m.stage === 'LEAGUE' &&
            (m.homeTeamId === userTeam.id || m.awayTeamId === userTeam.id)
        )
        .sort((a, b) => a.matchweek - b.matchweek);

      return (
        <DrawCeremonyView
          mode="LEAGUE"
          userTeam={userTeam}
          pots={pots}
          userMatches={userMatches}
          onConfirmDraw={() => setState((prev) => ({ ...prev, phase: 'LEAGUE_PHASE' }))}
        />
      );
    }

    if (state.phase === 'KNOCKOUT_DRAW' && state.currentKnockoutStage) {
      const stageTies = Object.values(state.knockoutTies)
        .filter((t) => t.stage === state.currentKnockoutStage)
        .sort((a, b) => a.roundIndex - b.roundIndex);

      return (
        <DrawCeremonyView
          mode="KNOCKOUT"
          stage={state.currentKnockoutStage}
          userTeam={userTeam}
          ties={stageTies}
          onConfirmDraw={() => setState((prev) => ({ ...prev, phase: 'KNOCKOUT_PHASE' }))}
        />
      );
    }

    return (
      <>
        <TournamentDashboard
          state={state}
          userTeam={userTeam}
          userTactics={state.userTactics}
          standings={standings}
          playerLeaderboard={playerLeaderboard}
          userNextMatch={userNextMatch}
          userPriorLegMatch={userPriorLegMatch}
          onPlayMatchLive={(m) => setLiveMatch(m)}
          onQuickSimWeek={handleQuickSimWeek}
          onUpdateTactics={(next) => setState((prev) => ({ ...prev, userTactics: next }))}
          onInspectMatch={(m) => setInspectedMatch(m)}
          onResetCareer={handleResetCareer}
          onOpenSeasonSummary={() => setShowOutcomeModal(true)}
        />

        {liveMatch && (
          <MatchDayLiveModal
            match={liveMatch}
            userTeamId={userTeam.id}
            userDefaultTactics={state.userTactics}
            priorLegMatch={userPriorLegMatch}
            onCompleteMatch={handleMatchCompleted}
            onClose={() => setLiveMatch(null)}
          />
        )}

        {inspectedMatch && (
          <MatchAnalysisModal
            match={inspectedMatch}
            onClose={() => setInspectedMatch(null)}
          />
        )}

        {showOutcomeModal && state.phase === 'SEASON_OVER' && (
          <SeasonOutcomeModal
            userTeam={userTeam}
            championTeamId={state.championTeamId}
            eliminatedStage={state.userEliminatedStage}
            userMatches={Object.values(state.matches).filter(
              (m) => m.homeTeamId === userTeam.id || m.awayTeamId === userTeam.id
            )}
            playerStats={playerLeaderboard}
            onStartNewCareer={handleResetCareer}
            onInspectBracket={() => setShowOutcomeModal(false)}
          />
        )}
      </>
    );
  };

  return <MotionConfig reducedMotion="user">{renderContent()}</MotionConfig>;
}
