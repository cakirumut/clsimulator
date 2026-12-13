import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeftRight, Check } from 'lucide-react';
import { getDefaultStarters } from '../engine/matchSimulator';
import { Formation, Mentality, PlayerSeasonStats, Tactics, Team } from '../types/ucl';
import { formatPositionTr } from '../utils/labels';
import { playTap } from '../utils/soundFx';
import { ClubCrest } from './ClubCrest';

interface SquadTacticsViewProps {
  team: Team;
  tactics: Tactics;
  playerStats: PlayerSeasonStats[];
  onUpdateTactics: (next: Tactics) => void;
}

const FORMATIONS: Formation[] = ['4-3-3', '4-2-3-1', '3-5-2', '4-4-2'];
const MENTALITIES: { value: Mentality; label: string; desc: string }[] = [
  { value: 'ATTACKING', label: 'Hücum Futbolu', desc: 'Yüksek baskı ve daha fazla şut fırsatı' },
  { value: 'BALANCED', label: 'Dengeli Oyun', desc: 'Hücum ve savunma arasında dengeli yapı' },
  { value: 'COUNTER', label: 'Kontra Atak', desc: 'Hızlı geçiş hücumları ve disiplinli blok' },
  { value: 'DEFENSIVE', label: 'Katı Savunma', desc: 'Rakip xG üretimini azaltan kompakt hat' },
];

export function SquadTacticsView({
  team,
  tactics,
  playerStats,
  onUpdateTactics,
}: SquadTacticsViewProps) {
  const [swapCandidateId, setSwapCandidateId] = useState<string | null>(null);

  const statsMap = new Map(playerStats.map((s) => [s.playerId, s]));
  const starterSet = new Set(tactics.starterIds);
  const starters = tactics.starterIds
    .map((id) => team.players.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const bench = team.players.filter((p) => !starterSet.has(p.id));

  const handlePlayerClick = (playerId: string) => {
    if (!swapCandidateId) {
      setSwapCandidateId(playerId);
      return;
    }
    if (swapCandidateId === playerId) {
      setSwapCandidateId(null);
      return;
    }
    const aIsStarter = starterSet.has(swapCandidateId);
    const bIsStarter = starterSet.has(playerId);
    if (aIsStarter === bIsStarter) {
      // Same group -> just select new candidate
      setSwapCandidateId(playerId);
      return;
    }
    const starterId = aIsStarter ? swapCandidateId : playerId;
    const benchId = aIsStarter ? playerId : swapCandidateId;
    const nextStarterIds = tactics.starterIds.map((id) => (id === starterId ? benchId : id));
    onUpdateTactics({ ...tactics, starterIds: nextStarterIds });
    setSwapCandidateId(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Tactics Panel */}
      <section className="lg:col-span-4 bg-[#0B142C] border border-white/10 rounded-xl p-5 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-white/10">
          <ClubCrest team={team} size={46} />
          <div>
            <h2 className="font-display text-2xl font-bold text-white">{team.name}</h2>
            <p className="text-xs text-slate-400">
              GEN {team.ovr} · HÜC {team.attack} · ORT {team.midfield} · SAV {team.defense}
            </p>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-300 mb-2">
            Saha Dizilişi
          </span>
          <div className="grid grid-cols-2 gap-2">
            {FORMATIONS.map((f) => (
              <motion.button
                key={f}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  playTap();
                  onUpdateTactics({
                    ...tactics,
                    formation: f,
                    starterIds: getDefaultStarters(team, f),
                  });
                }}
                className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                  tactics.formation === f
                    ? 'bg-sky-500 border-sky-400 text-slate-950'
                    : 'bg-[#060C1D] border-white/10 text-slate-200 hover:border-white/25'
                }`}
              >
                {f}
              </motion.button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-300 mb-2">
            Oyun Anlayışı
          </span>
          <div className="space-y-2">
            {MENTALITIES.map((m) => {
              const active = tactics.mentality === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => onUpdateTactics({ ...tactics, mentality: m.value })}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#122147] border-sky-400'
                      : 'bg-[#060C1D] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-white">
                    <span>{m.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-sky-400" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{m.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right: Starters & Bench Swap */}
      <section className="lg:col-span-8 bg-[#0B142C] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 bg-[#070E22] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              İlk 11 ve Yedek Kulübesi
            </h2>
            <p className="text-xs text-slate-400">
              {swapCandidateId
                ? 'Değiştirmek için diğer gruptan bir oyuncu seçin.'
                : 'Yer değiştirmek için bir oyuncuya tıklayın.'}
            </p>
          </div>
          {swapCandidateId && (
            <button
              type="button"
              onClick={() => setSwapCandidateId(null)}
              className="text-xs text-sky-400 hover:underline cursor-pointer"
            >
              Seçimi İptal Et
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-6">
          {/* Starters */}
          <div>
            <h3 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2.5">
              İlk 11 ({tactics.formation})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {starters.map((p) => {
                const st = statsMap.get(p.id);
                const selected = swapCandidateId === p.id;
                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      playTap();
                      handlePlayerClick(p.id);
                    }}
                    className={`p-3 min-h-[52px] rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-sky-500/20 border-sky-400'
                        : 'bg-[#060C1D] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num text-[11px] font-bold text-sky-400 w-7">
                        {formatPositionTr(p.position)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-white truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          #{p.number} · {p.nationality}
                          {st ? ` · ${st.goals}G ${st.assists}A` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-sm font-bold text-emerald-300">
                        {p.ovr}
                      </span>
                      <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Bench */}
          <div>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
              Yedek Kulübesi
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {bench.map((p) => {
                const st = statsMap.get(p.id);
                const selected = swapCandidateId === p.id;
                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      playTap();
                      handlePlayerClick(p.id);
                    }}
                    className={`p-3 min-h-[52px] rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-sky-500/20 border-sky-400'
                        : 'bg-[#070E22] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num text-[11px] font-semibold text-slate-500 w-7">
                        {formatPositionTr(p.position)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-slate-200 truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          #{p.number} · {p.nationality}
                          {st ? ` · ${st.goals}G ${st.assists}A` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-sm font-bold text-slate-300">
                        {p.ovr}
                      </span>
                      <ArrowLeftRight className="w-3.5 h-3.5 text-slate-600" />
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
