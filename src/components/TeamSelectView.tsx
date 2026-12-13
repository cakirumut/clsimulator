import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, RefreshCw, Search, Shield, Users } from 'lucide-react';
import { TEAMS } from '../data/teams';
import { Team } from '../types/ucl';
import { playTap } from '../utils/soundFx';
import { ClubCrest, StarballEmblem } from './ClubCrest';

interface TeamSelectViewProps {
  teamsVersion: number;
  isSyncingTeams: boolean;
  onRefreshTeams: () => Promise<number>;
  onInspectTeam: (teamId: string) => Promise<void>;
  onSelectTeam: (teamId: string, startFromQualifiers: boolean) => void;
  onBackToTitle: () => void;
}

export function TeamSelectView({
  teamsVersion,
  isSyncingTeams,
  onRefreshTeams,
  onInspectTeam,
  onSelectTeam,
  onBackToTitle,
}: TeamSelectViewProps) {
  const [search, setSearch] = useState('');
  const [potFilter, setPotFilter] = useState<'ALL' | 1 | 2 | 3 | 4>('ALL');
  const [pathFilter, setPathFilter] = useState<'ALL' | 'PLAYOFF' | 'DIRECT'>('ALL');
  const [selectedId, setSelectedId] = useState<string>('galatasaray');
  const briefingRef = useRef<HTMLElement | null>(null);

  const selectedTeam = useMemo(
    () => TEAMS.find((t) => t.id === selectedId) ?? TEAMS[0],
    [selectedId, teamsVersion]
  );

  const [startFromQualifiers, setStartFromQualifiers] = useState<boolean>(
    selectedTeam.isPlayoffPath
  );

  useEffect(() => {
    void onInspectTeam(selectedId);
  }, [selectedId, onInspectTeam]);

  const handleChooseCard = (team: Team) => {
    playTap();
    setSelectedId(team.id);
    setStartFromQualifiers(team.isPlayoffPath);
  };

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...TEAMS]
      .filter((t) => {
        if (potFilter !== 'ALL' && t.pot !== potFilter) return false;
        if (pathFilter === 'PLAYOFF' && !t.isPlayoffPath) return false;
        if (pathFilter === 'DIRECT' && t.isPlayoffPath) return false;
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          t.country.toLowerCase().includes(q) ||
          t.shortName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.ovr - a.ovr);
  }, [search, potFilter, pathFilter, teamsVersion]);

  const topPlayers = useMemo(
    () => [...selectedTeam.players].sort((a, b) => b.ovr - a.ovr).slice(0, 6),
    [selectedTeam, teamsVersion]
  );

  return (
    <div className="min-h-[100dvh] bg-[#050A18] ucl-starball-bg text-slate-100 flex flex-col">
      {/* Compact sticky header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070E22]/95 backdrop-blur-md px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <StarballEmblem size={30} />
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap">
            Kulüp Seçimi
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap();
            onBackToTitle();
          }}
          className="text-xs sm:text-sm text-slate-300 hover:text-white px-3.5 py-2 min-h-[40px] rounded-xl border border-white/10 hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
        >
          Ana Menü
        </button>
      </header>

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-5 sm:py-6 pb-24 lg:pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Search, Filters & Club Grid */}
        <section className="lg:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <label htmlFor="team-search" className="sr-only">
                Takım veya ülke ara
              </label>
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="team-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Kulüp, kısaltma veya ülke ara..."
                className="w-full min-h-[44px] bg-[#0B142C] border border-white/10 focus:border-sky-400 focus:outline-none rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#0B142C] border border-white/10 rounded-xl overflow-x-auto">
              {(['ALL', 1, 2, 3, 4] as const).map((pot) => (
                <button
                  key={String(pot)}
                  type="button"
                  onClick={() => {
                    playTap();
                    setPotFilter(pot);
                  }}
                  className={`px-3 py-2 min-h-[38px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    potFilter === pot
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {pot === 'ALL' ? 'Tüm Torbalar' : `${pot}. Torba`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-400 hidden sm:inline">Katılım Yolu:</span>
              <div className="flex items-center gap-1 p-1 bg-[#0B142C] border border-white/10 rounded-xl">
                {(
                  [
                    ['ALL', 'Tümü'],
                    ['DIRECT', 'Doğrudan Lig'],
                    ['PLAYOFF', 'Eleme Play-Off'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      playTap();
                      setPathFilter(key);
                    }}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      pathFilter === key
                        ? 'bg-white/15 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={isSyncingTeams}
              onClick={() => {
                playTap();
                void onRefreshTeams().then(() => onInspectTeam(selectedId));
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-white/10 bg-[#0B142C] hover:border-sky-400/50 text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap active:scale-[0.97]"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${isSyncingTeams ? 'animate-spin' : ''}`} />
              <span>{isSyncingTeams ? 'Güncelleniyor...' : 'Kadroları Yenile'}</span>
            </button>
          </div>

          {filteredTeams.length === 0 ? (
            <div className="border border-white/10 bg-[#0B142C] rounded-2xl p-10 text-center">
              <p className="text-slate-300 text-sm">Aramanıza uygun kulüp bulunamadı.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPotFilter('ALL');
                  setPathFilter('ALL');
                }}
                className="mt-3 text-xs text-sky-400 hover:underline cursor-pointer"
              >
                Filtreleri Temizle
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredTeams.map((team) => {
                const isSelected = team.id === selectedId;
                return (
                  <motion.button
                    key={team.id}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleChooseCard(team)}
                    aria-pressed={isSelected}
                    className={`text-left p-3.5 min-h-[68px] rounded-2xl border transition-colors flex items-center gap-3.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 ${
                      isSelected
                        ? 'bg-[#122147] border-sky-400 shadow-lg shadow-sky-500/10'
                        : 'bg-[#0B142C] border-white/10 hover:border-white/25 hover:bg-[#0F1B3A]'
                    }`}
                  >
                    <ClubCrest team={team} size={42} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-white truncate">
                          {team.name}
                        </span>
                        <span className="font-mono-num text-xs font-bold text-sky-300 shrink-0">
                          {team.ovr}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400 truncate">
                        <span>{team.country}</span>
                        <span aria-hidden="true">·</span>
                        <span>{team.pot}. Torba</span>
                        <span aria-hidden="true">·</span>
                        <span className={team.isPlayoffPath ? 'text-amber-300' : 'text-emerald-400'}>
                          {team.isPlayoffPath ? 'Eleme' : 'Direkt'}
                        </span>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Selected Team Briefing & Start Controls */}
        <aside
          ref={briefingRef}
          className="lg:col-span-4 border border-white/10 bg-[#0B142C] rounded-2xl p-5 sm:p-6 lg:sticky lg:top-20 space-y-5"
        >
          <motion.div
            key={selectedTeam.id}
            initial={{ opacity: 0.6, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-4 pb-5 border-b border-white/10"
          >
            <ClubCrest team={selectedTeam} size={60} />
            <div className="min-w-0">
              <p className="text-xs text-sky-400 font-medium">
                {selectedTeam.country} · {selectedTeam.pot}. Torba
              </p>
              <h2 className="font-display text-2xl font-bold text-white truncate">
                {selectedTeam.name}
              </h2>
              <p className="text-xs text-slate-400 truncate">{selectedTeam.stadium}</p>
            </div>
          </motion.div>

          {/* Club Strength Breakdown */}
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { label: 'GEN', val: selectedTeam.ovr, accent: 'text-sky-300' },
              { label: 'HÜC', val: selectedTeam.attack, accent: 'text-emerald-300' },
              { label: 'ORT', val: selectedTeam.midfield, accent: 'text-slate-100' },
              { label: 'SAV', val: selectedTeam.defense, accent: 'text-amber-300' },
            ].map((stat) => (
              <div key={stat.label} className="bg-[#070E22] border border-white/10 rounded-xl py-2.5">
                <div className="text-[11px] text-slate-400">{stat.label}</div>
                <div className={`font-mono-num text-lg font-bold ${stat.accent}`}>{stat.val}</div>
              </div>
            ))}
          </div>

          {/* Key Players */}
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                Öne Çıkan Yıldızlar
              </span>
              <span>Diziliş: {selectedTeam.defaultFormation}</span>
            </div>
            <div className="divide-y divide-white/5 border border-white/10 rounded-xl bg-[#070E22]">
              {topPlayers.map((player) => (
                <div
                  key={player.id}
                  className="px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num text-slate-500 w-6">{player.position}</span>
                    <span className="text-slate-100 font-medium truncate">{player.name}</span>
                  </div>
                  <span className="font-mono-num font-semibold text-sky-300 ml-2">
                    {player.ovr}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Play-off Eleme Turu Option */}
          <div className="border border-white/10 rounded-xl p-3.5 bg-[#070E22] space-y-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={startFromQualifiers}
                onChange={(e) => setStartFromQualifiers(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-slate-900 text-sky-500 focus:ring-sky-400"
              />
              <span className="text-xs leading-relaxed text-slate-300">
                <strong className="text-white block">Play-Off Eleme Turundan Başla</strong>
                Lig etabı öncesi 2 maçlık eleme turunda mücadele et. İşaretlemezsen doğrudan Lig Etabı kura çekimine geçersin.
              </span>
            </label>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              playTap();
              onSelectTeam(selectedTeam.id, startFromQualifiers);
            }}
            className="w-full inline-flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-slate-950 font-semibold px-5 py-3.5 min-h-[48px] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>
              {startFromQualifiers
                ? `${selectedTeam.shortName} ile Eleme Turuna Başla`
                : `${selectedTeam.shortName} ile Kura Çekimine Geç`}
            </span>
          </motion.button>

          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Tüm ilerleme tarayıcında otomatik olarak kaydedilir.</span>
          </p>
        </aside>
      </main>

      {/* Mobile & Tablet Sticky Thumb Action Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 bg-[#070E22]/95 backdrop-blur-md px-4 py-2.5 pb-safe">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => briefingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <ClubCrest team={selectedTeam} size={36} />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{selectedTeam.name}</div>
              <div className="text-[11px] text-sky-400 font-mono-num">
                GEN {selectedTeam.ovr} · Kadro İncele
              </div>
            </div>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              playTap();
              onSelectTeam(selectedTeam.id, startFromQualifiers);
            }}
            className="inline-flex items-center gap-1.5 bg-sky-500 active:bg-sky-600 text-slate-950 font-semibold px-4 min-h-[44px] rounded-xl text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{startFromQualifiers ? 'Elemeye Başla' : 'Kuraya Geç'}</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
