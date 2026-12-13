import { useEffect } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, Trophy } from 'lucide-react';
import { getTeamById } from '../data/teams';
import { Match, MatchStage, PlayerSeasonStats, Team } from '../types/ucl';
import { playTap, playVictoryFanfare } from '../utils/soundFx';
import { ClubCrest } from './ClubCrest';

interface SeasonOutcomeModalProps {
  userTeam: Team;
  championTeamId: string | null;
  eliminatedStage: MatchStage | null;
  userMatches: Match[];
  playerStats: PlayerSeasonStats[];
  onStartNewCareer: () => void;
  onInspectBracket: () => void;
}

function stageLabel(stage: MatchStage | null): string {
  switch (stage) {
    case 'PLAYOFF_QUALIFIER':
      return 'Play-Off Eleme Turu';
    case 'LEAGUE':
      return 'Lig Etabı';
    case 'KNOCKOUT_PLAYOFF':
      return 'Son 16 Play-Off Turu';
    case 'ROUND_OF_16':
      return 'Son 16 Turu';
    case 'QUARTER_FINALS':
      return 'Çeyrek Final';
    case 'SEMI_FINALS':
      return 'Yarı Final';
    case 'FINAL':
      return 'Büyük Final';
    default:
      return 'Turnuva';
  }
}

const CONFETTI_PIECES = [
  { left: '10%', delay: 0, color: 'bg-amber-400' },
  { left: '22%', delay: 0.15, color: 'bg-sky-400' },
  { left: '36%', delay: 0.08, color: 'bg-emerald-400' },
  { left: '52%', delay: 0.22, color: 'bg-amber-300' },
  { left: '68%', delay: 0.05, color: 'bg-sky-300' },
  { left: '82%', delay: 0.18, color: 'bg-white' },
  { left: '92%', delay: 0.12, color: 'bg-amber-400' },
];

export function SeasonOutcomeModal({
  userTeam,
  championTeamId,
  eliminatedStage,
  userMatches,
  playerStats,
  onStartNewCareer,
  onInspectBracket,
}: SeasonOutcomeModalProps) {
  const isChampion = championTeamId === userTeam.id;
  const championTeam = championTeamId ? getTeamById(championTeamId) : null;

  useEffect(() => {
    if (isChampion) {
      playVictoryFanfare();
    }
  }, [isChampion]);

  const played = userMatches.filter((m) => m.played);
  const wins = played.filter(
    (m) =>
      (m.homeTeamId === userTeam.id && m.homeScore > m.awayScore) ||
      (m.awayTeamId === userTeam.id && m.awayScore > m.homeScore)
  ).length;
  const goalsFor = played.reduce(
    (sum, m) => sum + (m.homeTeamId === userTeam.id ? m.homeScore : m.awayScore),
    0
  );

  const topScorer = [...playerStats]
    .filter((p) => p.teamId === userTeam.id)
    .sort((a, b) => b.goals - a.goals || b.avgRating - a.avgRating)[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040814]/92 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Sezon Özeti"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-2xl bg-[#0B142C] border border-white/15 rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl my-auto"
      >
        {isChampion ? (
          <div className="relative h-56 sm:h-64 overflow-hidden bg-[#050A18]">
            <img
              src="/src/assets/images/ucl_trophy_spotlight_1796690338023.jpg"
              alt="Şampiyonlar Ligi Kupası"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            {CONFETTI_PIECES.map((c, idx) => (
              <motion.span
                key={idx}
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 220, opacity: [0, 1, 1, 0], rotate: 180 }}
                transition={{ duration: 2.2, delay: c.delay, repeat: Infinity, ease: 'linear' }}
                style={{ left: c.left }}
                className={`absolute top-0 w-2 h-3 rounded-xs ${c.color}`}
                aria-hidden="true"
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B142C] via-[#0B142C]/35 to-transparent" />
            <div className="absolute bottom-4 left-6 right-6 flex items-center gap-3">
              <ClubCrest team={userTeam} size={52} />
              <div>
                <p className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
                  Avrupa Şampiyonu
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
                  {userTeam.name} Kupayı Kaldırdı!
                </h2>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-6 py-6 bg-[#070E22] border-b border-white/10 flex items-center gap-4">
            <ClubCrest team={userTeam} size={56} />
            <div>
              <p className="text-xs font-semibold text-rose-400 uppercase tracking-wider">
                Turnuva Sona Erdi · {stageLabel(eliminatedStage)}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {userTeam.name} Sezon Özeti
              </h2>
              {championTeam && (
                <p className="text-xs text-slate-400 mt-1">
                  Sezon Şampiyonu: <strong className="text-amber-300">{championTeam.name}</strong>
                </p>
              )}
            </div>
          </div>
        )}

        <div className="p-5 sm:p-6 pb-safe space-y-5 sm:space-y-6">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-[#060C1D] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs text-slate-400">Oynanan Maç</div>
              <div className="font-mono-num text-2xl font-bold text-white mt-0.5">
                {played.length}
              </div>
            </div>
            <div className="bg-[#060C1D] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs text-slate-400">Galibiyet</div>
              <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-0.5">
                {wins}
              </div>
            </div>
            <div className="bg-[#060C1D] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs text-slate-400">Atılan Gol</div>
              <div className="font-mono-num text-2xl font-bold text-sky-300 mt-0.5">
                {goalsFor}
              </div>
            </div>
          </div>

          {topScorer && (
            <div className="bg-[#060C1D] border border-white/10 rounded-xl px-4 py-3 flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-400 inline-flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>Takımın En Golcü Oyuncusu</span>
              </span>
              <span className="font-semibold text-white">
                {topScorer.playerName} ·{' '}
                <span className="font-mono-num text-emerald-400">{topScorer.goals} Gol</span>
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                playTap();
                onInspectBracket();
              }}
              className="px-4 min-h-[44px] text-sm text-slate-200 hover:text-white border border-white/15 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              Sonuçları İncele
            </button>
            <motion.button
              type="button"
              data-start="true"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                playTap();
                onStartNewCareer();
              }}
              className="inline-flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-5 sm:px-6 min-h-[44px] rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Yeni Kariyer Başlat</span>
            </motion.button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
