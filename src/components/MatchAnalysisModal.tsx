import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Award, BarChart3, Clock, Users, X } from 'lucide-react';
import { getTeamById } from '../data/teams';
import { Match, PlayerMatchPerformance } from '../types/ucl';
import { formatPositionTr } from '../utils/labels';
import { ClubCrest } from './ClubCrest';

interface MatchAnalysisModalProps {
  match: Match;
  onClose: () => void;
}

export function MatchAnalysisModal({ match, onClose }: MatchAnalysisModalProps) {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'LINEUPS'>('OVERVIEW');

  const homeTeam = getTeamById(match.homeTeamId);
  const awayTeam = getTeamById(match.awayTeamId);
  const analytics = match.analytics;

  const homeGoalEvents = useMemo(
    () => match.events.filter((e) => e.type === 'GOAL' && e.teamId === homeTeam.id),
    [match.events, homeTeam.id]
  );
  const awayGoalEvents = useMemo(
    () => match.events.filter((e) => e.type === 'GOAL' && e.teamId === awayTeam.id),
    [match.events, awayTeam.id]
  );

  const { homePerfs, awayPerfs, motm } = useMemo(() => {
    if (!analytics) {
      return {
        homePerfs: [] as PlayerMatchPerformance[],
        awayPerfs: [] as PlayerMatchPerformance[],
        motm: undefined as PlayerMatchPerformance | undefined,
      };
    }
    const h = analytics.playerPerformances
      .filter((p) => p.teamId === homeTeam.id)
      .sort((a, b) => Number(b.started) - Number(a.started) || b.rating - a.rating);
    const a = analytics.playerPerformances
      .filter((p) => p.teamId === awayTeam.id)
      .sort((a, b) => Number(b.started) - Number(a.started) || b.rating - a.rating);
    const best = analytics.playerPerformances.find((p) => p.isMotm);
    return { homePerfs: h, awayPerfs: a, motm: best };
  }, [analytics, homeTeam.id, awayTeam.id]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040814]/90 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Detaylı Maç Analizi"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-5xl bg-[#0B142C] border border-white/15 rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl my-auto max-h-[94dvh] flex flex-col"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#070E22] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-sky-300 font-medium">
            <BarChart3 className="w-4 h-4" />
            <span>Detaylı Maç Analizi · {homeTeam.stadium}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Maç analizini kapat"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scoreboard Summary */}
        <div className="px-4 sm:px-6 py-5 bg-[#060C1D] border-b border-white/10">
          <div className="grid grid-cols-3 items-start gap-2 sm:gap-3">
            <div className="text-center sm:text-right space-y-2 min-w-0">
              <div className="flex flex-col sm:flex-row items-center justify-end gap-1.5 sm:gap-2.5">
                <span className="order-2 sm:order-1 font-display text-base sm:text-2xl font-bold text-white truncate max-w-full">
                  {homeTeam.name}
                </span>
                <div className="order-1 sm:order-2">
                  <ClubCrest team={homeTeam} size={42} />
                </div>
              </div>
              <div className="text-[11px] text-slate-400 space-y-0.5">
                {homeGoalEvents.map((g) => (
                  <div key={g.id}>
                    {g.playerName} {g.minute}&apos;
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center">
              <div className="font-display text-3xl sm:text-5xl font-extrabold text-white font-mono-num">
                {match.homeScore} - {match.awayScore}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {match.penaltiesHome !== undefined
                  ? `Penaltılar: ${match.penaltiesHome} - ${match.penaltiesAway}`
                  : match.extraTimeHome !== undefined
                  ? 'Uzatmalar Sonucu'
                  : 'Maç Sonucu'}
              </div>
              {motm && (
                <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-amber-300 font-medium">
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Maçın Oyuncusu: {motm.name} ({motm.rating.toFixed(1)})
                  </span>
                </div>
              )}
            </div>

            <div className="text-center sm:text-left space-y-2 min-w-0">
              <div className="flex flex-col sm:flex-row items-center justify-start gap-1.5 sm:gap-2.5">
                <ClubCrest team={awayTeam} size={42} />
                <span className="font-display text-base sm:text-2xl font-bold text-white truncate max-w-full">
                  {awayTeam.name}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 space-y-0.5">
                {awayGoalEvents.map((g) => (
                  <div key={g.id}>
                    {g.playerName} {g.minute}&apos;
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sub-navigation Tabs */}
          <div className="mt-5 flex items-center justify-center gap-1 p-1 bg-[#0B142C] border border-white/10 rounded-lg max-w-sm mx-auto">
            <button
              type="button"
              onClick={() => setActiveTab('OVERVIEW')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'OVERVIEW'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>İstatistik &amp; Momentum</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('LINEUPS')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'LINEUPS'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Kadrolar &amp; Puanlar</span>
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!analytics ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              Bu maç henüz oynanmadı.
            </div>
          ) : activeTab === 'OVERVIEW' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Momentum Chart & Team Stats */}
              <div className="lg:col-span-7 space-y-5">
                {/* xG / Attack Momentum Graph */}
                <section className="bg-[#060C1D] border border-white/10 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      90 Dakika Baskı &amp; xG Momentum Grafiği
                    </h3>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="text-sky-400 font-medium">{homeTeam.shortName} (Üst)</span>
                      <span className="text-amber-400 font-medium">{awayTeam.shortName} (Alt)</span>
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox="0 0 540 150"
                      className="w-full h-32 sm:h-36"
                      role="img"
                      aria-label="Maç dakika momentum grafiği"
                    >
                      <line x1="0" y1="70" x2="540" y2="70" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
                      {analytics.momentum.map((slice, idx) => {
                        const x = idx * 60 + 10;
                        const hHeight = Math.min(62, Math.max(4, (slice.homePressure / 100) * 62));
                        const aHeight = Math.min(62, Math.max(4, (slice.awayPressure / 100) * 62));
                        return (
                          <g key={slice.label}>
                            <motion.rect
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              transition={{ duration: 0.35, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                              style={{ transformOrigin: `${x + 20}px 70px` }}
                              x={x}
                              y={70 - hHeight}
                              width="40"
                              height={hHeight}
                              rx="3"
                              fill="#0EA5E9"
                              fillOpacity="0.88"
                            />
                            <motion.rect
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              transition={{ duration: 0.35, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                              style={{ transformOrigin: `${x + 20}px 70px` }}
                              x={x}
                              y={70}
                              width="40"
                              height={aHeight}
                              rx="3"
                              fill="#F59E0B"
                              fillOpacity="0.88"
                            />
                            <text
                              x={x + 20}
                              y="145"
                              textAnchor="middle"
                              fill="#94A3B8"
                              fontSize="10"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {slice.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </section>

                {/* Detailed Comparative Metrics */}
                <section className="bg-[#060C1D] border border-white/10 rounded-xl p-4 space-y-3">
                  <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Detaylı Maç İstatistikleri
                  </h3>
                  {[
                    {
                      label: 'Beklenen Gol (xG)',
                      h: analytics.homeStats.xg.toFixed(2),
                      a: analytics.awayStats.xg.toFixed(2),
                      hn: analytics.homeStats.xg,
                      an: analytics.awayStats.xg,
                    },
                    {
                      label: 'Topa Sahip Olma',
                      h: `%${analytics.homeStats.possession}`,
                      a: `%${analytics.awayStats.possession}`,
                      hn: analytics.homeStats.possession,
                      an: analytics.awayStats.possession,
                    },
                    {
                      label: 'Toplam Şut',
                      h: `${analytics.homeStats.shots}`,
                      a: `${analytics.awayStats.shots}`,
                      hn: analytics.homeStats.shots,
                      an: analytics.awayStats.shots,
                    },
                    {
                      label: 'İsabetli Şut',
                      h: `${analytics.homeStats.shotsOnTarget}`,
                      a: `${analytics.awayStats.shotsOnTarget}`,
                      hn: analytics.homeStats.shotsOnTarget,
                      an: analytics.awayStats.shotsOnTarget,
                    },
                    {
                      label: 'Büyük Gol Şansı',
                      h: `${analytics.homeStats.bigChances}`,
                      a: `${analytics.awayStats.bigChances}`,
                      hn: analytics.homeStats.bigChances,
                      an: analytics.awayStats.bigChances,
                    },
                    {
                      label: 'Pas İsabeti / Tamamlanan Pas',
                      h: `%${analytics.homeStats.passAccuracy} (${analytics.homeStats.passesCompleted})`,
                      a: `%${analytics.awayStats.passAccuracy} (${analytics.awayStats.passesCompleted})`,
                      hn: analytics.homeStats.passAccuracy,
                      an: analytics.awayStats.passAccuracy,
                    },
                    {
                      label: 'Kornerler',
                      h: `${analytics.homeStats.corners}`,
                      a: `${analytics.awayStats.corners}`,
                      hn: analytics.homeStats.corners,
                      an: analytics.awayStats.corners,
                    },
                    {
                      label: 'Fauller / Sarı Kart',
                      h: `${analytics.homeStats.fouls} / ${analytics.homeStats.yellowCards}`,
                      a: `${analytics.awayStats.fouls} / ${analytics.awayStats.yellowCards}`,
                      hn: analytics.homeStats.fouls,
                      an: analytics.awayStats.fouls,
                    },
                  ].map((item) => {
                    const tot = item.hn + item.an || 1;
                    const pct = Math.round((item.hn / tot) * 100);
                    return (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono-num font-semibold text-white">{item.h}</span>
                          <span className="text-slate-400">{item.label}</span>
                          <span className="font-mono-num font-semibold text-white">{item.a}</span>
                        </div>
                        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                          <div className="bg-sky-500" style={{ width: `${pct}%` }} />
                          <div className="bg-amber-400" style={{ width: `${100 - pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </section>
              </div>

              {/* Right: Match Timeline */}
              <div className="lg:col-span-5 bg-[#060C1D] border border-white/10 rounded-xl p-4 flex flex-col max-h-[540px]">
                <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  <span>Maç Olayları Zaman Çizelgesi</span>
                </h3>
                {match.events.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Bu maçta önemli bir olay kaydedilmedi.
                  </p>
                ) : (
                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {match.events.map((ev) => {
                      const t = getTeamById(ev.teamId);
                      return (
                        <div
                          key={ev.id}
                          className={`p-2.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                            ev.type === 'GOAL'
                              ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-100'
                              : ev.type === 'RED_CARD'
                              ? 'bg-rose-950/35 border-rose-500/35 text-rose-100'
                              : 'bg-[#0B142C] border-white/5 text-slate-300'
                          }`}
                        >
                          <span className="font-mono-num font-bold text-sky-300 shrink-0 w-7">
                            {ev.minute}&apos;
                          </span>
                          <span className="font-semibold text-white shrink-0">{t.shortName}</span>
                          <span className="leading-relaxed">{ev.description}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* LINEUPS & PLAYER RATINGS */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[
                { team: homeTeam, perfs: homePerfs, formation: match.homeFormation ?? homeTeam.defaultFormation },
                { team: awayTeam, perfs: awayPerfs, formation: match.awayFormation ?? awayTeam.defaultFormation },
              ].map(({ team, perfs, formation }) => (
                <section
                  key={team.id}
                  className="bg-[#060C1D] border border-white/10 rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[#081026] border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <ClubCrest team={team} size={26} />
                      <span className="font-semibold text-sm text-white">{team.name}</span>
                    </div>
                    <span className="font-mono-num text-xs text-slate-400">{formation}</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-slate-400">
                          <th className="text-left py-2 px-3 font-medium">Oyuncu</th>
                          <th className="text-right py-2 px-2 font-medium">Dk</th>
                          <th className="text-right py-2 px-2 font-medium">G/A</th>
                          <th className="text-right py-2 px-2 font-medium">xG</th>
                          <th className="text-right py-2 px-3 font-medium">Puan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {perfs.map((p) => (
                          <tr key={p.playerId} className="hover:bg-white/[0.03]">
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-num text-[11px] text-slate-500 w-6">
                                  {formatPositionTr(p.position)}
                                </span>
                                <span className="text-slate-100 font-medium truncate max-w-[140px]">
                                  {p.name}
                                </span>
                                {!p.started && (
                                  <span className="text-[10px] text-sky-400">(Y)</span>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right font-mono-num text-slate-400">
                              {p.minutesPlayed}&apos;
                            </td>
                            <td className="py-2 px-2 text-right font-mono-num text-slate-200">
                              {p.goals}/{p.assists}
                            </td>
                            <td className="py-2 px-2 text-right font-mono-num text-slate-400">
                              {p.xg.toFixed(2)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono-num font-bold">
                              <span
                                className={
                                  p.isMotm
                                    ? 'text-amber-300'
                                    : p.rating >= 7.5
                                    ? 'text-emerald-400'
                                    : p.rating >= 6.5
                                    ? 'text-sky-300'
                                    : 'text-slate-400'
                                }
                              >
                                {p.rating.toFixed(1)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
