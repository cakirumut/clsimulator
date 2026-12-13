import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeftRight, FastForward, Pause, Play, Shield, Trophy, X } from 'lucide-react';
import { getTeamById } from '../data/teams';
import {
  applySubstitution,
  createLiveSimulation,
  finalizeLiveSimulation,
  getDefaultTactics,
  LiveMatchSession,
  stepLiveSimulationMinute,
} from '../engine/matchSimulator';
import { Formation, Match, Mentality, Tactics } from '../types/ucl';
import { formatPositionTr } from '../utils/labels';
import { playGoalChime, playTap, playWhistle } from '../utils/soundFx';
import { ClubCrest } from './ClubCrest';

interface MatchDayLiveModalProps {
  match: Match;
  userTeamId: string;
  userDefaultTactics: Tactics;
  priorLegMatch?: Match;
  onCompleteMatch: (completedMatch: Match, updatedUserTactics: Tactics) => void;
  onClose: () => void;
}

const MENTALITY_LABELS: { value: Mentality; label: string }[] = [
  { value: 'ATTACKING', label: 'Hücum' },
  { value: 'BALANCED', label: 'Dengeli' },
  { value: 'COUNTER', label: 'Kontra' },
  { value: 'DEFENSIVE', label: 'Savunma' },
];

const FORMATIONS: Formation[] = ['4-3-3', '4-2-3-1', '3-5-2', '4-4-2'];

export function MatchDayLiveModal({
  match,
  userTeamId,
  userDefaultTactics,
  priorLegMatch,
  onCompleteMatch,
  onClose,
}: MatchDayLiveModalProps) {
  const homeTeam = getTeamById(match.homeTeamId);
  const awayTeam = getTeamById(match.awayTeamId);
  const userSide: 'home' | 'away' = match.homeTeamId === userTeamId ? 'home' : 'away';
  const userTeam = userSide === 'home' ? homeTeam : awayTeam;

  const isLeg2 = match.stage !== 'LEAGUE' && match.stage !== 'FINAL' && match.matchweek === 2;
  const needKnockoutResolution = match.stage === 'FINAL' || isLeg2;

  // In Leg 1, current homeTeam was awayTeam!
  const priorLegHomeTeamAggBase = priorLegMatch ? priorLegMatch.awayScore : 0;
  const priorLegAwayTeamAggBase = priorLegMatch ? priorLegMatch.homeScore : 0;

  const [session, setSession] = useState<LiveMatchSession>(() => {
    const hTac = userSide === 'home' ? userDefaultTactics : getDefaultTactics(homeTeam);
    const aTac = userSide === 'away' ? userDefaultTactics : getDefaultTactics(awayTeam);
    return createLiveSimulation(match, hTac, aTac, {
      needKnockoutResolution,
      priorLegHomeTeamAggBase,
      priorLegAwayTeamAggBase,
    });
  });

  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(140);
  const [subOutId, setSubOutId] = useState<string>('');
  const [subInId, setSubInId] = useState<string>('');
  const [finishedMatch, setFinishedMatch] = useState<Match | null>(null);
  const [goalFlashTeam, setGoalFlashTeam] = useState<string | null>(null);
  const prevTotalGoalsRef = useRef<number>(0);

  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    const total = session.homeScore + session.awayScore;
    if (total > prevTotalGoalsRef.current && isRunning) {
      const latestGoal = [...session.events]
        .reverse()
        .find((e) => e.type === 'GOAL' || e.type === 'OWN_GOAL');
      if (latestGoal) {
        setGoalFlashTeam(getTeamById(latestGoal.teamId).name);
        playGoalChime();
        const t = window.setTimeout(() => setGoalFlashTeam(null), 1600);
        prevTotalGoalsRef.current = total;
        return () => window.clearTimeout(t);
      }
    }
    prevTotalGoalsRef.current = total;
  }, [session.homeScore, session.awayScore, session.events, isRunning]);

  useEffect(() => {
    if (!isRunning || finishedMatch) return;
    const timer = window.setInterval(() => {
      const current = sessionRef.current;
      if (current.minute >= 90) {
        window.clearInterval(timer);
        setIsRunning(false);
        playWhistle();
        const finalM = finalizeLiveSimulation(current, match);
        setFinishedMatch(finalM);
        return;
      }
      setSession((prev) => {
        if (prev.minute >= 90) return prev;
        return stepLiveSimulationMinute(prev);
      });
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [isRunning, speedMs, finishedMatch, match]);

  const handleInstantFinish = () => {
    setIsRunning(false);
    setHasStarted(true);
    playWhistle();
    let cur = sessionRef.current;
    while (cur.minute < 90) {
      cur = stepLiveSimulationMinute(cur);
    }
    setSession(cur);
    const finalM = finalizeLiveSimulation(cur, match);
    setFinishedMatch(finalM);
  };

  const userTac = userSide === 'home' ? session.homeTactics : session.awayTactics;
  const userSubsUsed = userSide === 'home' ? session.homeSubsUsed : session.awaySubsUsed;

  const updateUserFormation = (formation: Formation) => {
    setSession((prev) => ({
      ...prev,
      homeTactics:
        userSide === 'home' ? { ...prev.homeTactics, formation } : prev.homeTactics,
      awayTactics:
        userSide === 'away' ? { ...prev.awayTactics, formation } : prev.awayTactics,
    }));
  };

  const updateUserMentality = (mentality: Mentality) => {
    setSession((prev) => ({
      ...prev,
      homeTactics:
        userSide === 'home' ? { ...prev.homeTactics, mentality } : prev.homeTactics,
      awayTactics:
        userSide === 'away' ? { ...prev.awayTactics, mentality } : prev.awayTactics,
    }));
  };

  const handleMakeSub = () => {
    if (!subOutId || !subInId) return;
    setSession((prev) => applySubstitution(prev, userSide, subOutId, subInId));
    setSubOutId('');
    setSubInId('');
  };

  const starters = useMemo(
    () =>
      userTac.starterIds
        .map((id) => userTeam.players.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [userTac.starterIds, userTeam.players]
  );

  const userSubbedOutIds =
    userSide === 'home' ? session.homeSubbedOutIds : session.awaySubbedOutIds;

  const bench = useMemo(
    () =>
      userTeam.players.filter(
        (p) => !userTac.starterIds.includes(p.id) && !userSubbedOutIds.includes(p.id)
      ),
    [userTac.starterIds, userSubbedOutIds, userTeam.players]
  );

  const displayHomeScore = finishedMatch ? finishedMatch.homeScore : session.homeScore;
  const displayAwayScore = finishedMatch ? finishedMatch.awayScore : session.awayScore;
  const displayEvents = finishedMatch ? finishedMatch.events : session.events;
  const displayHStats = finishedMatch?.analytics?.homeStats ?? session.homeStats;
  const displayAStats = finishedMatch?.analytics?.awayStats ?? session.awayStats;

  const aggHome = priorLegHomeTeamAggBase + displayHomeScore;
  const aggAway = priorLegAwayTeamAggBase + displayAwayScore;

  const progressPct = finishedMatch ? 100 : Math.min(100, Math.round((session.minute / 90) * 100));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040814]/90 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Canlı Maç Merkezi"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-5xl bg-[#0B142C] border border-white/15 rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl my-auto max-h-[94dvh] flex flex-col"
      >
        {/* Top broadcast bar */}
        <div className="px-4 sm:px-6 py-3 bg-[#070E22] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-sky-300 font-medium">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>
              {match.stage === 'LEAGUE'
                ? `Lig Etabı · Hafta ${match.matchweek}`
                : match.stage === 'FINAL'
                ? 'Büyük Final · Allianz Arena'
                : `${
                    match.stage === 'PLAYOFF_QUALIFIER'
                      ? 'Play-Off Eleme'
                      : match.stage === 'KNOCKOUT_PLAYOFF'
                      ? 'Son 16 Play-Off'
                      : match.stage === 'ROUND_OF_16'
                      ? 'Son 16 Turu'
                      : match.stage === 'QUARTER_FINALS'
                      ? 'Çeyrek Final'
                      : 'Yarı Final'
                  } · ${match.matchweek}. Maç`}
            </span>
          </div>

          {!hasStarted && !finishedMatch && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Maç ekranını kapat"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Scoreboard Banner */}
          <div className="bg-[#060C1D] border border-white/10 rounded-xl p-4 sm:p-6">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-5">
              {/* Home */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-2 sm:gap-3 text-center sm:text-right min-w-0">
                <div className="order-2 sm:order-1 min-w-0 w-full sm:w-auto">
                  <div className="font-display text-sm sm:text-2xl font-bold text-white truncate">
                    {homeTeam.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {session.homeTactics.formation} · Ev Sahibi
                  </div>
                </div>
                <div className="order-1 sm:order-2">
                  <ClubCrest team={homeTeam} size={48} />
                </div>
              </div>

              {/* Center Clock & Score */}
              <div className="text-center">
                <div className="font-mono-num text-xs text-sky-400 font-semibold mb-1">
                  {finishedMatch
                    ? finishedMatch.penaltiesHome !== undefined
                      ? 'MS (PEN)'
                      : finishedMatch.extraTimeHome !== undefined
                      ? 'MS (UZT)'
                      : 'MAÇ SONU'
                    : hasStarted
                    ? `${session.minute}'`
                    : 'BAŞLAMA ÖNCESİ'}
                </div>
                <motion.div
                  key={`${displayHomeScore}-${displayAwayScore}`}
                  initial={{ scale: 1.18 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  className="font-display text-3xl sm:text-5xl font-extrabold text-white font-mono-num tracking-tight whitespace-nowrap"
                >
                  {displayHomeScore} - {displayAwayScore}
                </motion.div>
                {isLeg2 && (
                  <div className="mt-1 text-[11px] font-mono-num text-amber-300">
                    Toplam Skor: {aggHome} - {aggAway}
                  </div>
                )}
                {finishedMatch?.penaltiesHome !== undefined && (
                  <div className="mt-1 text-xs font-mono-num text-emerald-400 font-semibold">
                    Penaltılar: {finishedMatch.penaltiesHome} - {finishedMatch.penaltiesAway}
                  </div>
                )}
              </div>

              {/* Away */}
              <div className="flex flex-col sm:flex-row items-center justify-start gap-2 sm:gap-3 text-center sm:text-left min-w-0">
                <ClubCrest team={awayTeam} size={48} />
                <div className="min-w-0 w-full sm:w-auto">
                  <div className="font-display text-sm sm:text-2xl font-bold text-white truncate">
                    {awayTeam.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {session.awayTactics.formation} · Deplasman
                  </div>
                </div>
              </div>
            </div>

            {/* Live Goal Flash Banner */}
            <AnimatePresence>
              {goalFlashTeam && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="mt-3 py-1.5 px-4 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-center text-xs sm:text-sm font-display font-bold tracking-wider text-emerald-300 uppercase"
                >
                  GOL! {goalFlashTeam} ağları havalandırdı!
                </motion.div>
              )}
            </AnimatePresence>

            {/* 0'-90' Match Progress Timeline */}
            <div className="mt-4">
              <div className="relative h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
                {displayEvents
                  .filter((e) => e.type === 'GOAL')
                  .map((g) => (
                    <span
                      key={g.id}
                      title={`${g.playerName} ${g.minute}'`}
                      style={{ left: `${Math.min(98, Math.max(2, (g.minute / 90) * 100))}%` }}
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-amber-300 ring-2 ring-[#060C1D]"
                    />
                  ))}
              </div>
            </div>

            {/* Playback Controls */}
            <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-center gap-2.5">
              {!finishedMatch ? (
                <>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      if (!hasStarted) playWhistle();
                      else playTap();
                      setHasStarted(true);
                      setIsRunning((r) => !r);
                    }}
                    className="inline-flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-5 min-h-[44px] rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>
                      {isRunning ? 'Duraklat' : hasStarted ? 'Devam Et' : 'Maçı Başlat'}
                    </span>
                  </motion.button>

                  <div className="flex items-center gap-1 p-1 bg-[#0B142C] border border-white/10 rounded-xl">
                    {[
                      { label: '1x', ms: 220 },
                      { label: '2x', ms: 120 },
                      { label: '4x', ms: 45 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          playTap();
                          setSpeedMs(opt.ms);
                        }}
                        className={`px-3 min-h-[36px] text-xs font-mono-num rounded-lg transition-colors cursor-pointer ${
                          speedMs === opt.ms
                            ? 'bg-sky-500 text-slate-950 font-bold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={handleInstantFinish}
                    className="inline-flex items-center justify-center gap-1.5 border border-white/15 hover:border-white/30 bg-[#0B142C] text-slate-200 px-4 min-h-[44px] rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FastForward className="w-4 h-4 text-sky-400" />
                    <span>Maçı Tamamla</span>
                  </motion.button>
                </>
              ) : (
                <motion.button
                  type="button"
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    playTap();
                    onCompleteMatch(finishedMatch, {
                      ...userTac,
                      starterIds: userDefaultTactics.starterIds,
                    });
                  }}
                  className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-6 min-h-[48px] rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Sonuçları Kaydet ve Tabloyu Güncelle</span>
                </motion.button>
              )}
            </div>
          </div>

          {/* 2-Column Live Grid: Left = Tactics & Stats, Right = Live Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Live Stats + Tactical Bench */}
            <div className="lg:col-span-6 space-y-4">
              {/* Live Stats */}
              <div className="bg-[#060C1D] border border-white/10 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Anlık Maç Verileri
                </h3>
                {[
                  {
                    label: 'Beklenen Gol (xG)',
                    h: displayHStats.xg.toFixed(2),
                    a: displayAStats.xg.toFixed(2),
                    hNum: displayHStats.xg,
                    aNum: displayAStats.xg,
                  },
                  {
                    label: 'Topa Sahip Olma',
                    h: `%${displayHStats.possession}`,
                    a: `%${displayAStats.possession}`,
                    hNum: displayHStats.possession,
                    aNum: displayAStats.possession,
                  },
                  {
                    label: 'Toplam Şut (İsabet)',
                    h: `${displayHStats.shots} (${displayHStats.shotsOnTarget})`,
                    a: `${displayAStats.shots} (${displayAStats.shotsOnTarget})`,
                    hNum: displayHStats.shots,
                    aNum: displayAStats.shots,
                  },
                  {
                    label: 'Kornerler',
                    h: `${displayHStats.corners}`,
                    a: `${displayAStats.corners}`,
                    hNum: displayHStats.corners,
                    aNum: displayAStats.corners,
                  },
                ].map((row) => {
                  const total = row.hNum + row.aNum || 1;
                  const hPct = Math.round((row.hNum / total) * 100);
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-num font-semibold text-white">{row.h}</span>
                        <span className="text-slate-400">{row.label}</span>
                        <span className="font-mono-num font-semibold text-white">{row.a}</span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                        <div
                          className="bg-sky-500 transition-all duration-200"
                          style={{ width: `${hPct}%` }}
                        />
                        <div
                          className="bg-amber-400 transition-all duration-200"
                          style={{ width: `${100 - hPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tactical Controls */}
              {!finishedMatch && (
                <div className="bg-[#060C1D] border border-white/10 rounded-xl p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-sky-400" />
                      <span>{userTeam.shortName} Taktik ve Değişiklik</span>
                    </h3>
                    <span className="text-[11px] font-mono-num text-slate-400">
                      Değişiklik: {userSubsUsed}/5
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="live-formation" className="block text-[11px] text-slate-400 mb-1">
                        Diziliş
                      </label>
                      <select
                        id="live-formation"
                        value={userTac.formation}
                        onChange={(e) => updateUserFormation(e.target.value as Formation)}
                        className="w-full bg-[#0B142C] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white"
                      >
                        {FORMATIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="live-mentality" className="block text-[11px] text-slate-400 mb-1">
                        Oyun Anlayışı
                      </label>
                      <select
                        id="live-mentality"
                        value={userTac.mentality}
                        onChange={(e) => updateUserMentality(e.target.value as Mentality)}
                        className="w-full bg-[#0B142C] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white"
                      >
                        {MENTALITY_LABELS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Quick Substitution */}
                  <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div className="sm:col-span-5">
                      <label htmlFor="sub-out" className="block text-[11px] text-slate-400 mb-1">
                        Çıkan Oyuncu
                      </label>
                      <select
                        id="sub-out"
                        value={subOutId}
                        onChange={(e) => setSubOutId(e.target.value)}
                        disabled={userSubsUsed >= 5}
                        className="w-full bg-[#0B142C] border border-white/15 rounded-lg px-2 py-2 text-xs text-white"
                      >
                        <option value="">Seçiniz...</option>
                        {starters.map((p) => (
                          <option key={p.id} value={p.id}>
                            {formatPositionTr(p.position)} · {p.name} ({p.ovr})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-5">
                      <label htmlFor="sub-in" className="block text-[11px] text-slate-400 mb-1">
                        Giren Oyuncu
                      </label>
                      <select
                        id="sub-in"
                        value={subInId}
                        onChange={(e) => setSubInId(e.target.value)}
                        disabled={userSubsUsed >= 5}
                        className="w-full bg-[#0B142C] border border-white/15 rounded-lg px-2 py-2 text-xs text-white"
                      >
                        <option value="">Seçiniz...</option>
                        {bench.map((p) => (
                          <option key={p.id} value={p.id}>
                            {formatPositionTr(p.position)} · {p.name} ({p.ovr})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={handleMakeSub}
                        disabled={!subOutId || !subInId || userSubsUsed >= 5}
                        aria-label="Oyuncu değişikliğini uygula"
                        className="w-full inline-flex items-center justify-center bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white py-2 rounded-lg text-xs cursor-pointer"
                      >
                        <ArrowLeftRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Live Event Commentary Feed */}
            <div className="lg:col-span-6 bg-[#060C1D] border border-white/10 rounded-xl p-4 flex flex-col max-h-[360px]">
              <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">
                Canlı Maç Anlatımı
              </h3>
              {displayEvents.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-10">
                  {hasStarted
                    ? 'İki takım da orta sahada üstünlük kurmaya çalışıyor...'
                    : 'Maçı başlatmak için taktiğinizi kontrol edip "Maçı Başlat" butonuna basın.'}
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {[...displayEvents].reverse().map((ev) => {
                    const evTeam = getTeamById(ev.teamId);
                    const isGoal = ev.type === 'GOAL';
                    const isRed = ev.type === 'RED_CARD';
                    return (
                      <motion.div
                        key={ev.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.18 }}
                        className={`p-2.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                          isGoal
                            ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100'
                            : isRed
                            ? 'bg-rose-950/40 border-rose-500/40 text-rose-100'
                            : 'bg-[#0B142C] border-white/5 text-slate-300'
                        }`}
                      >
                        <span className="font-mono-num font-bold text-sky-300 shrink-0 w-7">
                          {ev.minute}&apos;
                        </span>
                        <span className="font-semibold text-white shrink-0">{evTeam.shortName}</span>
                        <span className="leading-relaxed">{ev.description}</span>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
