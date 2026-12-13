import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Calendar,
  FastForward,
  GitBranch,
  Home,
  Play,
  RotateCcw,
  Table2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getTeamById } from '../data/teams';
import {
  KnockoutTie,
  Match,
  MatchStage,
  PlayerSeasonStats,
  StandingRow,
  Tactics,
  Team,
  TournamentState,
} from '../types/ucl';
import { isSoundMuted, playTap, toggleSoundMuted } from '../utils/soundFx';
import { ClubCrest, StarballEmblem } from './ClubCrest';
import { KnockoutBracketView } from './KnockoutBracketView';
import { PlayerStatsView } from './PlayerStatsView';
import { SquadTacticsView } from './SquadTacticsView';
import { StandingsTable } from './StandingsTable';

type HubTab = 'OVERVIEW' | 'STANDINGS' | 'BRACKET' | 'STATS' | 'SQUAD';

interface TournamentDashboardProps {
  state: TournamentState;
  userTeam: Team;
  userTactics: Tactics;
  standings: StandingRow[];
  playerLeaderboard: PlayerSeasonStats[];
  userNextMatch: Match | null;
  userPriorLegMatch?: Match;
  onPlayMatchLive: (match: Match) => void;
  onQuickSimWeek: () => void;
  onUpdateTactics: (next: Tactics) => void;
  onInspectMatch: (match: Match) => void;
  onResetCareer: () => void;
  onOpenSeasonSummary: () => void;
}

function getStageTitle(stage: MatchStage, week: number): string {
  switch (stage) {
    case 'PLAYOFF_QUALIFIER':
      return `Play-Off Eleme · ${week}. Maç`;
    case 'LEAGUE':
      return `Lig Etabı · Hafta ${week} / 8`;
    case 'KNOCKOUT_PLAYOFF':
      return `Son 16 Play-Off · ${week}. Maç`;
    case 'ROUND_OF_16':
      return `Son 16 Turu · ${week}. Maç`;
    case 'QUARTER_FINALS':
      return `Çeyrek Final · ${week}. Maç`;
    case 'SEMI_FINALS':
      return `Yarı Final · ${week}. Maç`;
    case 'FINAL':
      return 'Büyük Final · Münih';
  }
}

export function TournamentDashboard({
  state,
  userTeam,
  userTactics,
  standings,
  playerLeaderboard,
  userNextMatch,
  userPriorLegMatch,
  onPlayMatchLive,
  onQuickSimWeek,
  onUpdateTactics,
  onInspectMatch,
  onResetCareer,
  onOpenSeasonSummary,
}: TournamentDashboardProps) {
  const [activeTab, setActiveTab] = useState<HubTab>('OVERVIEW');
  const [selectedWeekView, setSelectedWeekView] = useState<number>(state.currentMatchweek);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());

  const displayedWeek =
    state.phase === 'LEAGUE_PHASE' ? selectedWeekView : state.currentMatchweek;

  const userStanding = useMemo(
    () => standings.find((r) => r.teamId === userTeam.id),
    [standings, userTeam.id]
  );

  const weekMatches = useMemo(() => {
    if (
      state.phase === 'LEAGUE_PHASE' ||
      (state.phase === 'KNOCKOUT_PHASE' && state.currentKnockoutStage !== 'PLAYOFF_QUALIFIER')
    ) {
      const ids = state.leagueMatchIdsByWeek[displayedWeek] ?? [];
      return ids.map((id) => state.matches[id]).filter(Boolean);
    }
    return [];
  }, [state.phase, state.currentKnockoutStage, state.leagueMatchIdsByWeek, state.matches, displayedWeek]);

  const activeStageTies: KnockoutTie[] = useMemo(() => {
    if (!state.currentKnockoutStage) return [];
    return Object.values(state.knockoutTies)
      .filter((t) => t.stage === state.currentKnockoutStage)
      .sort((a, b) => a.roundIndex - b.roundIndex);
  }, [state.knockoutTies, state.currentKnockoutStage]);

  const userTopScorers = useMemo(
    () =>
      playerLeaderboard
        .filter((p) => p.teamId === userTeam.id)
        .sort((a, b) => b.goals - a.goals || b.avgRating - a.avgRating)
        .slice(0, 4),
    [playerLeaderboard, userTeam.id]
  );

  const navItems: { id: HubTab; label: string; mobileLabel: string; Icon: typeof Home }[] = [
    { id: 'OVERVIEW', label: 'Genel Bakış', mobileLabel: 'Özet', Icon: Home },
    { id: 'STANDINGS', label: 'Puan Durumu', mobileLabel: 'Puan', Icon: Table2 },
    { id: 'BRACKET', label: 'Eleme Ağacı', mobileLabel: 'Ağaç', Icon: GitBranch },
    { id: 'STATS', label: 'İstatistikler', mobileLabel: 'İstat.', Icon: BarChart3 },
    { id: 'SQUAD', label: 'Kadro & Taktik', mobileLabel: 'Kadro', Icon: Users },
  ];

  const currentStageLabel =
    state.phase === 'LEAGUE_PHASE'
      ? getStageTitle('LEAGUE', state.currentMatchweek)
      : state.currentKnockoutStage
      ? getStageTitle(state.currentKnockoutStage, state.currentKnockoutLeg)
      : 'Sezon Tamamlandı';

  const switchTab = (tab: HubTab) => {
    if (tab !== activeTab) {
      playTap();
      setActiveTab(tab);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#050A18] ucl-starball-bg text-slate-100 flex flex-col">
      {/* Compact 56px Top App Bar (3-zone on Desktop/Tablet; clean title + action on Mobile) */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070E22]/95 backdrop-blur-md px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Title */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <StarballEmblem size={28} />
          <span className="font-display text-lg sm:text-xl font-bold text-white whitespace-nowrap">
            Şampiyonlar Ligi
          </span>
        </div>

        {/* Zone 2: Desktop Navigation (>=1024px) */}
        <nav
          aria-label="Ana Turnuva Menüsü"
          className="hidden lg:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="desktop-nav-underline"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-400 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Sound Mute Toggle + Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMuted(toggleSoundMuted())}
            aria-label={muted ? 'Ses efektlerini aç' : 'Ses efektlerini kapat'}
            className="w-10 h-10 inline-flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
          </button>

          {state.phase === 'SEASON_OVER' ? (
            <button
              type="button"
              onClick={() => {
                playTap();
                onOpenSeasonSummary();
              }}
              className="px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
            >
              Sezon Özeti
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playTap();
                onResetCareer();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-slate-200 hover:text-white border border-white/15 hover:border-white/30 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Yeni Kariyer</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Viewport (with bottom-dock clearance on mobile & tablet) */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-5 sm:py-6 pb-24 lg:pb-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'OVERVIEW' && (
              <div className="space-y-6">
                {/* Hero Next Match / Career Status Banner */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Next Match Card */}
                  <div className="lg:col-span-8 bg-[#0B142C] border border-white/10 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
                        <div className="flex items-center gap-2 text-xs text-sky-400 font-medium">
                          <Calendar className="w-4 h-4" />
                          <span>{currentStageLabel}</span>
                        </div>
                        <span className="text-xs text-slate-400">
                          Diziliş: {userTactics.formation}
                        </span>
                      </div>

                      {userNextMatch ? (
                        <div className="py-5 sm:py-6 grid grid-cols-3 items-center gap-2 sm:gap-4">
                          {/* Home */}
                          <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 text-center sm:text-right">
                            <div className="order-2 sm:order-1 min-w-0">
                              <div
                                className={`font-display text-base sm:text-2xl font-bold truncate ${
                                  userNextMatch.homeTeamId === userTeam.id
                                    ? 'text-sky-300'
                                    : 'text-white'
                                }`}
                              >
                                {getTeamById(userNextMatch.homeTeamId).name}
                              </div>
                              <div className="text-[11px] sm:text-xs text-slate-400">
                                GEN {getTeamById(userNextMatch.homeTeamId).ovr} · Ev Sahibi
                              </div>
                            </div>
                            <div className="order-1 sm:order-2">
                              <ClubCrest team={getTeamById(userNextMatch.homeTeamId)} size={54} />
                            </div>
                          </div>

                          {/* VS */}
                          <div className="text-center">
                            <div className="font-display text-2xl sm:text-3xl font-extrabold text-slate-300">
                              VS
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1 truncate">
                              {userNextMatch.stage === 'FINAL'
                                ? 'Allianz Arena'
                                : getTeamById(userNextMatch.homeTeamId).stadium}
                            </div>
                            {userPriorLegMatch && (
                              <div className="mt-1 font-mono-num text-[11px] text-amber-300">
                                1. Maç: {userPriorLegMatch.awayScore} - {userPriorLegMatch.homeScore}
                              </div>
                            )}
                          </div>

                          {/* Away */}
                          <div className="flex flex-col sm:flex-row items-center justify-start gap-2.5 text-center sm:text-left">
                            <ClubCrest team={getTeamById(userNextMatch.awayTeamId)} size={54} />
                            <div className="min-w-0">
                              <div
                                className={`font-display text-base sm:text-2xl font-bold truncate ${
                                  userNextMatch.awayTeamId === userTeam.id
                                    ? 'text-sky-300'
                                    : 'text-white'
                                }`}
                              >
                                {getTeamById(userNextMatch.awayTeamId).name}
                              </div>
                              <div className="text-[11px] sm:text-xs text-slate-400">
                                GEN {getTeamById(userNextMatch.awayTeamId).ovr} · Deplasman
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="py-8 text-center">
                          <p className="text-sm text-slate-300">
                            {state.championTeamId
                              ? `Sezon tamamlandı! Şampiyon: ${getTeamById(state.championTeamId).name}`
                              : 'Aktif maç bulunmuyor.'}
                          </p>
                        </div>
                      )}
                    </div>

                    {userNextMatch && (
                      <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-xs text-slate-400">
                          Maç oynandığında haftanın diğer tüm maçları otomatik hesaplanır.
                        </p>
                        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => {
                              playTap();
                              onPlayMatchLive(userNextMatch);
                            }}
                            className="inline-flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-4 sm:px-5 min-h-[44px] rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-4 h-4" />
                            <span>Maça Başla</span>
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => {
                              playTap();
                              onQuickSimWeek();
                            }}
                            className="inline-flex items-center justify-center gap-1.5 border border-white/15 hover:border-white/30 bg-[#070E22] text-slate-200 px-3 sm:px-4 min-h-[44px] rounded-xl text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <FastForward className="w-4 h-4 text-sky-400 shrink-0" />
                            <span className="sm:hidden">Hızlı Simüle Et</span>
                            <span className="hidden sm:inline">Haftayı Hızlı Simüle Et</span>
                          </motion.button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Club Summary Card */}
                  <div className="lg:col-span-4 bg-[#0B142C] border border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-4">
                    <div className="flex items-center gap-3.5 pb-4 border-b border-white/10">
                      <ClubCrest team={userTeam} size={48} />
                      <div className="min-w-0">
                        <h1 className="font-display text-2xl font-bold text-white truncate">
                          {userTeam.name}
                        </h1>
                        <p className="text-xs text-slate-400">
                          {userTeam.country} · GEN {userTeam.ovr}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-[#060C1D] border border-white/10 rounded-xl py-2.5">
                        <div className="text-[11px] text-slate-400">Lig Sırası</div>
                        <div className="font-mono-num text-xl font-bold text-sky-300">
                          {userStanding ? `${userStanding.rank}.` : '-'}
                        </div>
                      </div>
                      <div className="bg-[#060C1D] border border-white/10 rounded-xl py-2.5">
                        <div className="text-[11px] text-slate-400">Puan</div>
                        <div className="font-mono-num text-xl font-bold text-white">
                          {userStanding ? userStanding.points : 0}
                        </div>
                      </div>
                      <div className="bg-[#060C1D] border border-white/10 rounded-xl py-2.5">
                        <div className="text-[11px] text-slate-400">Averaj</div>
                        <div className="font-mono-num text-xl font-bold text-emerald-300">
                          {userStanding
                            ? userStanding.goalDifference > 0
                              ? `+${userStanding.goalDifference}`
                              : userStanding.goalDifference
                            : 0}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                          <Users className="w-3.5 h-3.5 text-sky-400" />
                          Takımın Golcüleri
                        </span>
                        <button
                          type="button"
                          onClick={() => switchTab('STATS')}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Tüm İstatistikler
                        </button>
                      </div>
                      {userTopScorers.length === 0 ? (
                        <p className="text-xs text-slate-500 py-2">Henüz maç oynanmadı.</p>
                      ) : (
                        <div className="divide-y divide-white/5 border border-white/10 rounded-xl bg-[#060C1D]">
                          {userTopScorers.map((p) => (
                            <div
                              key={p.playerId}
                              className="px-3 py-2 flex items-center justify-between text-xs"
                            >
                              <span className="text-slate-200 truncate">{p.playerName}</span>
                              <span className="font-mono-num text-emerald-400 font-semibold ml-2 shrink-0">
                                {p.goals}G · {p.assists}A
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Current Knockout Stage Matches */}
                {state.phase === 'KNOCKOUT_PHASE' && activeStageTies.length > 0 && (
                  <section className="bg-[#0B142C] border border-white/10 rounded-2xl overflow-hidden">
                    <div className="px-4 sm:px-5 py-3.5 bg-[#070E22] border-b border-white/10 flex items-center justify-between">
                      <h2 className="font-display text-xl font-bold text-white">
                        {getStageTitle(state.currentKnockoutStage!, state.currentKnockoutLeg)} Eşleşmeleri
                      </h2>
                      <button
                        type="button"
                        onClick={() => switchTab('BRACKET')}
                        className="text-xs text-sky-400 hover:underline cursor-pointer"
                      >
                        Tam Ağacı Gör
                      </button>
                    </div>

                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                      {activeStageTies.map((tie) => {
                        const matchId =
                          state.currentKnockoutLeg === 1
                            ? tie.leg1MatchId
                            : tie.leg2MatchId ?? tie.leg1MatchId;
                        const m = state.matches[matchId];
                        if (!m) return null;
                        const home = getTeamById(m.homeTeamId);
                        const away = getTeamById(m.awayTeamId);
                        const isUserMatch = home.id === userTeam.id || away.id === userTeam.id;

                        return (
                          <motion.div
                            key={m.id}
                            whileTap={m.played ? { scale: 0.99 } : undefined}
                            className={`p-3.5 min-h-[54px] rounded-xl border flex items-center justify-between gap-2 ${
                              isUserMatch
                                ? 'bg-[#122147] border-sky-400/70'
                                : 'bg-[#060C1D] border-white/10'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <ClubCrest team={home} size={24} />
                              <span className="text-xs sm:text-sm font-medium text-white truncate">
                                {home.shortName}
                              </span>
                            </div>
                            <div className="font-mono-num text-sm font-bold text-white px-2 shrink-0">
                              {m.played ? `${m.homeScore} - ${m.awayScore}` : 'vs'}
                            </div>
                            <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                              <span className="text-xs sm:text-sm font-medium text-white truncate text-right">
                                {away.shortName}
                              </span>
                              <ClubCrest team={away} size={24} />
                            </div>
                            {m.played && (
                              <button
                                type="button"
                                onClick={() => {
                                  playTap();
                                  onInspectMatch(m);
                                }}
                                aria-label={`${home.name} - ${away.name} maç analizini aç`}
                                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-sky-400 hover:bg-white/10 shrink-0 cursor-pointer"
                              >
                                <BarChart3 className="w-4 h-4" />
                              </button>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Matchweek Fixtures & Auto-Calculated Results */}
                {weekMatches.length > 0 && (
                  <section className="bg-[#0B142C] border border-white/10 rounded-2xl overflow-hidden">
                    <div className="px-4 sm:px-5 py-3.5 bg-[#070E22] border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-xl font-bold text-white">
                          Lig Etabı Haftalık Fikstür ve Sonuçlar
                        </h2>
                        <p className="text-xs text-slate-400">
                          Oynanan herhangi bir maça tıklayarak detaylı xG ve oyuncu analizini inceleyin.
                        </p>
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-[#060C1D] border border-white/10 rounded-xl overflow-x-auto max-w-full">
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => {
                              playTap();
                              setSelectedWeekView(w);
                            }}
                            className={`px-3 py-1.5 min-h-[40px] text-xs font-mono-num rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              displayedWeek === w
                                ? 'bg-sky-500 text-slate-950 font-bold'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            H{w}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {weekMatches.map((m) => {
                        const home = getTeamById(m.homeTeamId);
                        const away = getTeamById(m.awayTeamId);
                        const isUser = home.id === userTeam.id || away.id === userTeam.id;

                        return (
                          <motion.button
                            key={m.id}
                            type="button"
                            disabled={!m.played}
                            whileTap={m.played ? { scale: 0.985 } : undefined}
                            onClick={() => {
                              if (m.played) {
                                playTap();
                                onInspectMatch(m);
                              }
                            }}
                            className={`w-full text-left p-3 min-h-[50px] rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                              isUser
                                ? 'bg-[#122147] border-sky-400/70'
                                : 'bg-[#060C1D] border-white/10'
                            } ${m.played ? 'hover:border-sky-400/60 cursor-pointer' : 'opacity-80 cursor-default'}`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <ClubCrest team={home} size={22} />
                              <span
                                className={`text-xs truncate ${
                                  home.id === userTeam.id ? 'font-bold text-sky-300' : 'text-slate-200'
                                }`}
                              >
                                {home.name}
                              </span>
                            </div>

                            <div className="font-mono-num text-xs font-bold px-2 shrink-0 text-white">
                              {m.played ? `${m.homeScore} - ${m.awayScore}` : 'vs'}
                            </div>

                            <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                              <span
                                className={`text-xs truncate text-right ${
                                  away.id === userTeam.id ? 'font-bold text-sky-300' : 'text-slate-200'
                                }`}
                              >
                                {away.name}
                              </span>
                              <ClubCrest team={away} size={22} />
                            </div>

                            {m.played && (
                              <BarChart3 className="w-3.5 h-3.5 text-sky-400 shrink-0 ml-1" />
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            )}

            {activeTab === 'STANDINGS' && (
              <StandingsTable standings={standings} userTeamId={userTeam.id} />
            )}

            {activeTab === 'BRACKET' && (
              <KnockoutBracketView
                knockoutTies={state.knockoutTies}
                matches={state.matches}
                userTeamId={userTeam.id}
                onInspectMatch={(m) => {
                  playTap();
                  onInspectMatch(m);
                }}
              />
            )}

            {activeTab === 'STATS' && (
              <PlayerStatsView leaderboard={playerLeaderboard} userTeamId={userTeam.id} />
            )}

            {activeTab === 'SQUAD' && (
              <SquadTacticsView
                team={userTeam}
                tactics={userTactics}
                playerStats={playerLeaderboard}
                onUpdateTactics={onUpdateTactics}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile & Tablet Fixed Bottom Thumb-Zone Game Tab Bar (5 tabs evenly spaced, 64px height) */}
      <nav
        aria-label="Mobil Turnuva Menüsü"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#070E22]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {navItems.map(({ id, mobileLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab-indicator"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute top-0 left-3 right-3 h-0.5 bg-sky-400 rounded-full"
                  />
                )}
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight leading-none">
                  {mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
