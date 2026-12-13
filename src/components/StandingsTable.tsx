import { getTeamById } from '../data/teams';
import { StandingRow } from '../types/ucl';
import { ClubCrest } from './ClubCrest';

interface StandingsTableProps {
  standings: StandingRow[];
  userTeamId: string;
}

export function StandingsTable({ standings, userTeamId }: StandingsTableProps) {
  return (
    <div className="bg-[#0B142C] border border-white/10 rounded-xl overflow-hidden">
      {/* Legend header */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#070E22] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-white">
          Lig Etabı Puan Durumu (36 Takım)
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
          <span className="text-emerald-400 font-medium">1–8 · Doğrudan Son 16</span>
          <span aria-hidden="true" className="text-slate-600">/</span>
          <span className="text-sky-400 font-medium">9–24 · Son 16 Play-Off</span>
          <span aria-hidden="true" className="text-slate-600">/</span>
          <span className="text-rose-400 font-medium">25–36 · Elendi</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-white/10 text-slate-400 bg-[#081026]">
              <th className="py-2.5 pl-4 pr-2 text-left font-medium w-10">#</th>
              <th className="py-2.5 px-2 text-left font-medium">Kulüp</th>
              <th className="py-2.5 px-2 text-right font-medium">O</th>
              <th className="py-2.5 px-2 text-right font-medium hidden sm:table-cell">G</th>
              <th className="py-2.5 px-2 text-right font-medium hidden sm:table-cell">B</th>
              <th className="py-2.5 px-2 text-right font-medium hidden sm:table-cell">M</th>
              <th className="py-2.5 px-2 text-right font-medium hidden md:table-cell">A:Y</th>
              <th className="py-2.5 px-2 text-right font-medium">AV</th>
              <th className="py-2.5 px-3 text-right font-semibold text-slate-200">P</th>
              <th className="py-2.5 pl-2 pr-4 text-right font-medium hidden lg:table-cell">Form</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {standings.map((row, idx) => {
              const team = getTeamById(row.teamId);
              const isUser = row.teamId === userTeamId;
              const isDividerAfter = row.rank === 8 || row.rank === 24;

              const rankColor =
                row.zone === 'DIRECT_R16'
                  ? 'text-emerald-400'
                  : row.zone === 'KNOCKOUT_PLAYOFF'
                  ? 'text-sky-400'
                  : 'text-rose-400';

              return (
                <tr
                  key={row.teamId}
                  className={`transition-colors ${
                    isUser
                      ? 'bg-sky-500/15 hover:bg-sky-500/20'
                      : idx % 2 === 0
                      ? 'bg-[#0B142C] hover:bg-white/[0.03]'
                      : 'bg-[#091126] hover:bg-white/[0.03]'
                  } ${isDividerAfter ? 'border-b-2 border-white/20' : ''}`}
                >
                  <td className={`py-2.5 pl-4 pr-2 font-mono-num font-bold ${rankColor}`}>
                    {row.rank}
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClubCrest team={team} size={24} />
                      <span
                        className={`truncate max-w-[140px] sm:max-w-none ${
                          isUser ? 'font-bold text-sky-300' : 'font-medium text-slate-100'
                        }`}
                      >
                        {team.name}
                      </span>
                      {isUser && (
                        <span className="text-[11px] text-sky-400 font-medium hidden sm:inline">
                          · Senin Takımın
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                    {row.played}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-slate-300 hidden sm:table-cell">
                    {row.won}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-slate-300 hidden sm:table-cell">
                    {row.drawn}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-slate-300 hidden sm:table-cell">
                    {row.lost}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-slate-400 hidden md:table-cell">
                    {row.goalsFor}:{row.goalsAgainst}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">
                    {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-bold text-white">
                    {row.points}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right hidden lg:table-cell">
                    <div className="inline-flex items-center gap-1 font-mono-num text-[11px]">
                      {row.form.length === 0 ? (
                        <span className="text-slate-600">-</span>
                      ) : (
                        row.form.map((f, fIdx) => (
                          <span
                            key={fIdx}
                            className={`w-4 h-4 inline-flex items-center justify-center rounded-sm font-bold ${
                              f === 'W'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : f === 'D'
                                ? 'bg-slate-600/30 text-slate-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {f === 'W' ? 'G' : f === 'D' ? 'B' : 'M'}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
