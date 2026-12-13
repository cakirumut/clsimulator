import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { getTeamById } from '../data/teams';
import { PlayerSeasonStats, Position } from '../types/ucl';
import { formatPositionTr } from '../utils/labels';
import { ClubCrest } from './ClubCrest';

interface PlayerStatsViewProps {
  leaderboard: PlayerSeasonStats[];
  userTeamId: string;
}

type StatTab = 'GOALS' | 'ASSISTS' | 'RATING' | 'XG' | 'SAVES' | 'CARDS';

export function PlayerStatsView({ leaderboard, userTeamId }: PlayerStatsViewProps) {
  const [tab, setTab] = useState<StatTab>('GOALS');
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [onlyMyTeam, setOnlyMyTeam] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = leaderboard.filter((p) => {
      if (onlyMyTeam && p.teamId !== userTeamId) return false;
      if (posFilter !== 'ALL' && p.position !== posFilter) return false;
      if (tab === 'SAVES' && p.position !== 'GK') return false;
      if (q) {
        const teamName = getTeamById(p.teamId).name.toLowerCase();
        if (!p.playerName.toLowerCase().includes(q) && !teamName.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (tab) {
        case 'GOALS':
          return b.goals - a.goals || b.assists - a.assists || b.avgRating - a.avgRating;
        case 'ASSISTS':
          return b.assists - a.assists || b.goals - a.goals || b.avgRating - a.avgRating;
        case 'RATING':
          return b.avgRating - a.avgRating || b.matchesPlayed - a.matchesPlayed;
        case 'XG':
          return b.totalXg - a.totalXg || b.goals - a.goals;
        case 'SAVES':
          return b.saves - a.saves || b.avgRating - a.avgRating;
        case 'CARDS':
          return (
            b.redCards * 3 + b.yellowCards - (a.redCards * 3 + a.yellowCards) ||
            b.matchesPlayed - a.matchesPlayed
          );
      }
    });

    return list.slice(0, 40);
  }, [leaderboard, tab, search, posFilter, onlyMyTeam, userTeamId]);

  return (
    <div className="space-y-4">
      <div className="bg-[#0B142C] border border-white/10 rounded-xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-white">
            Turnuva Oyuncu İstatistikleri
          </h2>

          <div className="flex items-center gap-1 p-1 bg-[#060C1D] border border-white/10 rounded-lg overflow-x-auto">
            {(
              [
                ['GOALS', 'Gol Krallığı'],
                ['ASSISTS', 'Asist Krallığı'],
                ['RATING', 'Maç Puanı'],
                ['XG', 'Beklenen Gol'],
                ['SAVES', 'Kurtarışlar'],
                ['CARDS', 'Kartlar'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === key
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <label htmlFor="player-stats-search" className="sr-only">
              Oyuncu veya kulüp ara
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="player-stats-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Oyuncu veya kulüp ara..."
              className="w-full bg-[#060C1D] border border-white/10 focus:border-sky-400 focus:outline-none rounded-lg pl-10 pr-4 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#060C1D] border border-white/10 rounded-lg">
              {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPosFilter(pos)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                    posFilter === pos
                      ? 'bg-white/15 text-white font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pos === 'ALL'
                    ? 'Tümü'
                    : pos === 'GK'
                    ? 'KL'
                    : pos === 'DEF'
                    ? 'DF'
                    : pos === 'MID'
                    ? 'OS'
                    : 'FV'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyMyTeam((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                onlyMyTeam
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                  : 'bg-[#060C1D] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              Sadece Benim Takımım
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#0B142C] border border-white/10 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Henüz istatistik kaydı bulunmuyor. İlk hafta maçları oynandığında oyuncu liderlik tablosu otomatik oluşur.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#070E22] text-slate-400">
                  <th className="py-2.5 pl-4 pr-2 text-left font-medium w-10">#</th>
                  <th className="py-2.5 px-2 text-left font-medium">Oyuncu</th>
                  <th className="py-2.5 px-2 text-left font-medium hidden sm:table-cell">Kulüp</th>
                  <th className="py-2.5 px-2 text-right font-medium">Maç</th>
                  <th className="py-2.5 px-2 text-right font-medium">Gol</th>
                  <th className="py-2.5 px-2 text-right font-medium">Asist</th>
                  <th className="py-2.5 px-2 text-right font-medium hidden md:table-cell">xG</th>
                  <th className="py-2.5 px-2 text-right font-medium hidden md:table-cell">Kurt.</th>
                  <th className="py-2.5 px-2 text-right font-medium hidden lg:table-cell">S/K</th>
                  <th className="py-2.5 pl-2 pr-4 text-right font-semibold text-slate-200">Ort.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((p, idx) => {
                  const team = getTeamById(p.teamId);
                  const isUser = p.teamId === userTeamId;
                  return (
                    <tr
                      key={p.playerId}
                      className={
                        isUser
                          ? 'bg-sky-500/10 hover:bg-sky-500/15'
                          : 'hover:bg-white/[0.03]'
                      }
                    >
                      <td className="py-2.5 pl-4 pr-2 font-mono-num text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-[11px] text-slate-500 w-7">
                            {formatPositionTr(p.position)}
                          </span>
                          <div>
                            <div
                              className={`font-medium ${
                                isUser ? 'text-sky-300' : 'text-white'
                              }`}
                            >
                              {p.playerName}
                            </div>
                            <div className="text-[11px] text-slate-400 sm:hidden">
                              {team.shortName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 hidden sm:table-cell">
                        <div className="flex items-center gap-2">
                          <ClubCrest team={team} size={20} />
                          <span className="text-slate-300 text-xs">{team.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                        {p.matchesPlayed}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num font-bold text-emerald-400">
                        {p.goals}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num font-semibold text-sky-300">
                        {p.assists}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300 hidden md:table-cell">
                        {p.totalXg.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300 hidden md:table-cell">
                        {p.saves}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-400 hidden lg:table-cell">
                        {p.yellowCards}/{p.redCards}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono-num font-bold text-amber-300">
                        {p.avgRating.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
