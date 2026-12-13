import { BarChart3, Trophy } from 'lucide-react';
import { getTeamById } from '../data/teams';
import { KnockoutTie, Match, MatchStage } from '../types/ucl';
import { ClubCrest } from './ClubCrest';

interface KnockoutBracketViewProps {
  knockoutTies: Record<string, KnockoutTie>;
  matches: Record<string, Match>;
  userTeamId: string;
  onInspectMatch: (match: Match) => void;
}

const STAGE_ORDER: { stage: Exclude<MatchStage, 'LEAGUE'>; title: string }[] = [
  { stage: 'PLAYOFF_QUALIFIER', title: 'Ön Eleme Play-Off' },
  { stage: 'KNOCKOUT_PLAYOFF', title: 'Son 16 Play-Off' },
  { stage: 'ROUND_OF_16', title: 'Son 16 Turu' },
  { stage: 'QUARTER_FINALS', title: 'Çeyrek Final' },
  { stage: 'SEMI_FINALS', title: 'Yarı Final' },
  { stage: 'FINAL', title: 'Büyük Final (Münih)' },
];

export function KnockoutBracketView({
  knockoutTies,
  matches,
  userTeamId,
  onInspectMatch,
}: KnockoutBracketViewProps) {
  const tiesByStage = STAGE_ORDER.map(({ stage, title }) => ({
    stage,
    title,
    ties: Object.values(knockoutTies)
      .filter((t) => t.stage === stage)
      .sort((a, b) => a.roundIndex - b.roundIndex),
  })).filter((g) => g.ties.length > 0);

  if (tiesByStage.length === 0) {
    return (
      <div className="bg-[#0B142C] border border-white/10 rounded-xl p-10 text-center">
        <Trophy className="w-8 h-8 text-slate-500 mx-auto mb-3" />
        <h2 className="font-display text-2xl font-bold text-white">Eleme Ağacı Henüz Başlamadı</h2>
        <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
          Lig etabı tamamlandığında ilk 24 takım arasındaki eleme eşleşmeleri ve final yolu burada görüntülenecek.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {tiesByStage.map((group) => (
        <section
          key={group.stage}
          className="bg-[#0B142C] border border-white/10 rounded-xl overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3 bg-[#070E22] border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-white">{group.title}</h2>
            <span className="text-xs text-slate-400">{group.ties.length} Eşleşme</span>
          </div>

          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {group.ties.map((tie) => {
              const t1 = getTeamById(tie.team1Id);
              const t2 = getTeamById(tie.team2Id);
              const leg1 = matches[tie.leg1MatchId];
              const leg2 = tie.leg2MatchId ? matches[tie.leg2MatchId] : undefined;
              const isUserTie = t1.id === userTeamId || t2.id === userTeamId;

              return (
                <div
                  key={tie.id}
                  className={`border rounded-xl p-4 space-y-3 ${
                    isUserTie
                      ? 'bg-[#122147] border-sky-400/70'
                      : 'bg-[#070E22] border-white/10'
                  }`}
                >
                  {/* Teams & Aggregate */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <ClubCrest team={t2} size={28} />
                      <span
                        className={`text-sm truncate ${
                          tie.winnerId === t2.id
                            ? 'font-bold text-emerald-300'
                            : t2.id === userTeamId
                            ? 'font-semibold text-sky-300'
                            : 'text-slate-200'
                        }`}
                      >
                        {t2.name}
                      </span>
                    </div>

                    <div className="font-mono-num text-sm font-bold text-white px-2 shrink-0">
                      {tie.winnerId
                        ? `${tie.aggregateTeam2 ?? 0} - ${tie.aggregateTeam1 ?? 0}`
                        : 'vs'}
                    </div>

                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                      <span
                        className={`text-sm truncate text-right ${
                          tie.winnerId === t1.id
                            ? 'font-bold text-emerald-300'
                            : t1.id === userTeamId
                            ? 'font-semibold text-sky-300'
                            : 'text-slate-200'
                        }`}
                      >
                        {t1.name}
                      </span>
                      <ClubCrest team={t1} size={28} />
                    </div>
                  </div>

                  {/* Leg details & Analysis buttons */}
                  <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex flex-wrap items-center gap-3">
                      {leg1 && leg1.played && (
                        <button
                          type="button"
                          onClick={() => onInspectMatch(leg1)}
                          className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span className="font-mono-num">
                            {leg2 ? '1. Maç: ' : 'Skor: '}
                            {leg1.homeScore}-{leg1.awayScore}
                            {!leg2 && leg1.penaltiesHome !== undefined
                              ? ` (${leg1.penaltiesHome}-${leg1.penaltiesAway} P)`
                              : ''}
                          </span>
                        </button>
                      )}
                      {leg2 && leg2.played && (
                        <button
                          type="button"
                          onClick={() => onInspectMatch(leg2)}
                          className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span className="font-mono-num">
                            2. Maç: {leg2.homeScore}-{leg2.awayScore}
                            {leg2.penaltiesHome !== undefined
                              ? ` (${leg2.penaltiesHome}-${leg2.penaltiesAway} P)`
                              : ''}
                          </span>
                        </button>
                      )}
                      {(!leg1 || !leg1.played) && <span>Maç oynanmayı bekliyor</span>}
                    </div>

                    {tie.winnerId && (
                      <span className="text-emerald-400 font-medium">
                        Tur Atlayan: {getTeamById(tie.winnerId).shortName}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
