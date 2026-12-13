import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Shuffle, Sparkles } from 'lucide-react';
import { getTeamById } from '../data/teams';
import { KnockoutTie, Match, MatchStage, Team } from '../types/ucl';
import { playDrawBall, playTap } from '../utils/soundFx';
import { ClubCrest, StarballEmblem } from './ClubCrest';

interface LeagueDrawProps {
  mode: 'LEAGUE';
  userTeam: Team;
  pots: [Team[], Team[], Team[], Team[]];
  userMatches: Match[];
  onConfirmDraw: () => void;
}

interface KnockoutDrawProps {
  mode: 'KNOCKOUT';
  stage: Exclude<MatchStage, 'LEAGUE'>;
  userTeam: Team;
  ties: KnockoutTie[];
  onConfirmDraw: () => void;
}

type DrawCeremonyViewProps = LeagueDrawProps | KnockoutDrawProps;

function getStageTitle(stage: Exclude<MatchStage, 'LEAGUE'>): string {
  switch (stage) {
    case 'PLAYOFF_QUALIFIER':
      return 'Play-Off Eleme Turu Kurası';
    case 'KNOCKOUT_PLAYOFF':
      return 'Son 16 Play-Off Kurası';
    case 'ROUND_OF_16':
      return 'Son 16 Turu Kurası';
    case 'QUARTER_FINALS':
      return 'Çeyrek Final Kurası';
    case 'SEMI_FINALS':
      return 'Yarı Final Kurası';
    case 'FINAL':
      return 'Büyük Final Eşleşmesi';
  }
}

export function DrawCeremonyView(props: DrawCeremonyViewProps) {
  const [revealedSteps, setRevealedSteps] = useState<number>(0);
  const [drawingPot, setDrawingPot] = useState<number | null>(null);
  const [isDrawingKnockout, setIsDrawingKnockout] = useState<boolean>(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (props.mode === 'LEAGUE') {
    const { userTeam, pots, userMatches, onConfirmDraw } = props;
    const allRevealed = revealedSteps >= 4 && drawingPot === null;

    const handleDrawNextPot = () => {
      if (drawingPot !== null || revealedSteps >= 4) return;
      const targetPot = revealedSteps + 1;
      playDrawBall();
      setDrawingPot(targetPot);
      timerRef.current = window.setTimeout(() => {
        setRevealedSteps(targetPot);
        setDrawingPot(null);
      }, 480);
    };

    const handleDrawAll = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      playDrawBall();
      setDrawingPot(null);
      setRevealedSteps(4);
    };

    // Group user's 8 opponents by opponent's pot
    const potIndexByTeamId: Record<string, number> = {};
    pots.forEach((pot, idx) => {
      pot.forEach((t) => (potIndexByTeamId[t.id] = idx + 1));
    });

    const opponentsByPot: Record<number, { opponent: Team; isHome: boolean; week: number }[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
    };

    for (const m of userMatches) {
      const isHome = m.homeTeamId === userTeam.id;
      const oppId = isHome ? m.awayTeamId : m.homeTeamId;
      const oppPot = potIndexByTeamId[oppId] ?? 1;
      opponentsByPot[oppPot].push({
        opponent: getTeamById(oppId),
        isHome,
        week: m.matchweek,
      });
    }

    return (
      <div className="min-h-[100dvh] bg-[#050A18] ucl-starball-bg text-slate-100 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070E22]/95 backdrop-blur-md px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <motion.div
              animate={drawingPot !== null ? { rotate: 360 } : { rotate: 0 }}
              transition={{ duration: 0.6, ease: 'easeInOut' }}
              className="shrink-0"
            >
              <StarballEmblem size={30} />
            </motion.div>
            <span className="font-display text-lg sm:text-xl font-bold text-white whitespace-nowrap truncate">
              Lig Etabı Kura Çekimi
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-300 shrink-0">
            <ClubCrest team={userTeam} size={28} />
            <span className="font-medium hidden sm:inline">{userTeam.name}</span>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-5 sm:py-8 pb-24 lg:pb-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-sky-400 font-medium mb-1">
                36 Takımlı İsviçre Sistemi · 4 Torba · 8 Maç
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-white">
                {userTeam.name} Kura Masası
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Her torbadan 1 iç saha ve 1 deplasman olmak üzere toplam 8 rakip belirlenir.
              </p>
            </div>

            {/* Desktop Primary Controls */}
            <div className="hidden lg:flex items-center gap-3">
              {!allRevealed ? (
                <>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={drawingPot !== null}
                    onClick={handleDrawNextPot}
                    className="inline-flex items-center gap-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-70 text-slate-950 font-semibold px-5 py-3 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className={`w-4 h-4 ${drawingPot !== null ? 'animate-spin' : ''}`} />
                    <span>
                      {drawingPot !== null
                        ? `${drawingPot}. Torba Çekiliyor...`
                        : `${revealedSteps + 1}. Torba Kurasını Çek`}
                    </span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={handleDrawAll}
                    className="px-4 py-3 text-sm text-slate-300 hover:text-white border border-white/15 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Tümünü Çek
                  </motion.button>
                </>
              ) : (
                <motion.button
                  type="button"
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    playTap();
                    onConfirmDraw();
                  }}
                  className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-6 py-3 rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-lg shadow-emerald-500/20"
                >
                  <span>Lig Etabına Başla</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              )}
            </div>
          </div>

          {/* Interactive Pot Ball Progress Bar */}
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {[1, 2, 3, 4].map((pNum) => {
              const drawn = revealedSteps >= pNum;
              const active = drawingPot === pNum;
              return (
                <div
                  key={pNum}
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between text-xs transition-colors ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : drawn
                      ? 'bg-[#0B142C] border-emerald-500/40 text-emerald-300'
                      : 'bg-[#070E22] border-white/10 text-slate-400'
                  }`}
                >
                  <span className="font-semibold">{pNum}. Torba</span>
                  <span className="font-mono-num text-[11px]">
                    {active ? 'Kura...' : drawn ? 'Tamam' : 'Hazır'}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 4 Pots Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((potNum) => {
              const isDrawingThis = drawingPot === potNum;
              const isDrawn = revealedSteps >= potNum;
              const pairs = opponentsByPot[potNum] ?? [];
              const potTeams = pots[potNum - 1] ?? [];

              return (
                <motion.section
                  key={potNum}
                  layout
                  animate={
                    isDrawingThis
                      ? { scale: [1, 1.015, 1] }
                      : { scale: 1 }
                  }
                  transition={{ duration: 0.35 }}
                  className={`relative overflow-hidden border rounded-2xl p-4 sm:p-5 transition-colors ${
                    isDrawingThis
                      ? 'bg-[#102046] border-sky-400'
                      : isDrawn
                      ? 'bg-[#0B142C] border-sky-500/40'
                      : 'bg-[#080F22] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                      {potNum}. Torba Rakipleri
                    </h2>
                    <span
                      className={`text-xs font-medium ${
                        isDrawingThis
                          ? 'text-sky-300'
                          : isDrawn
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {isDrawingThis ? 'Küreler Karıştırılıyor...' : isDrawn ? 'Çekildi' : 'Bekleniyor'}
                    </span>
                  </div>

                  <AnimatePresence mode="wait">
                    {isDrawingThis ? (
                      <motion.div
                        key="drawing"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="py-6 flex flex-col items-center justify-center gap-3"
                      >
                        <div className="flex items-center gap-3">
                          {potTeams.slice(0, 4).map((t, i) => (
                            <motion.div
                              key={t.id}
                              animate={{
                                y: [0, -10, 0],
                                rotate: [0, i % 2 === 0 ? 8 : -8, 0],
                              }}
                              transition={{
                                duration: 0.38,
                                repeat: Infinity,
                                delay: i * 0.07,
                              }}
                              className="p-1.5 rounded-full bg-[#060C1D] border border-sky-400/40"
                            >
                              <ClubCrest team={t} size={28} />
                            </motion.div>
                          ))}
                        </div>
                        <span className="text-xs text-sky-300 font-medium">
                          {potNum}. Torba topları çekiliyor...
                        </span>
                      </motion.div>
                    ) : isDrawn ? (
                      <motion.div
                        key="drawn"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="space-y-3"
                      >
                        {pairs.map(({ opponent, isHome, week }, idx) => (
                          <motion.div
                            key={opponent.id}
                            initial={{ opacity: 0, y: 14, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{
                              duration: 0.28,
                              delay: idx * 0.1,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#060C1D] border border-white/10"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <ClubCrest team={opponent} size={38} />
                              <div className="min-w-0">
                                <div className="font-semibold text-sm text-white truncate">
                                  {opponent.name}
                                </div>
                                <div className="text-xs text-slate-400">
                                  {opponent.country} · GEN {opponent.ovr}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div
                                className={`text-xs font-semibold ${
                                  isHome ? 'text-emerald-400' : 'text-sky-400'
                                }`}
                              >
                                {isHome ? 'İç Saha' : 'Deplasman'}
                              </div>
                              <div className="font-mono-num text-[11px] text-slate-400">
                                Hafta {week}
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </motion.div>
                    ) : (
                      <motion.div
                        key="waiting"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="grid grid-cols-3 gap-2"
                      >
                        {potTeams.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center gap-2 p-2 rounded-lg bg-[#050A18] border border-white/5 opacity-75"
                          >
                            <ClubCrest team={t} size={22} />
                            <span className="text-xs text-slate-300 truncate">{t.shortName}</span>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.section>
              );
            })}
          </div>
        </main>

        {/* Mobile / Tablet Sticky Thumb-Zone Action Bar */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 bg-[#070E22]/95 backdrop-blur-md px-4 py-2.5 pb-safe">
          {!allRevealed ? (
            <div className="flex items-center gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={drawingPot !== null}
                onClick={handleDrawNextPot}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-sky-500 active:bg-sky-600 disabled:opacity-70 text-slate-950 font-semibold px-4 min-h-[44px] rounded-xl text-sm whitespace-nowrap cursor-pointer"
              >
                <Shuffle className={`w-4 h-4 ${drawingPot !== null ? 'animate-spin' : ''}`} />
                <span>
                  {drawingPot !== null
                    ? `${drawingPot}. Torba Çekiliyor...`
                    : `${revealedSteps + 1}. Torba Kurasını Çek`}
                </span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleDrawAll}
                className="px-4 min-h-[44px] text-xs font-medium text-slate-200 border border-white/15 bg-[#0B142C] rounded-xl whitespace-nowrap cursor-pointer"
              >
                Tümünü Çek
              </motion.button>
            </div>
          ) : (
            <motion.button
              type="button"
              initial={{ scale: 0.97, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                playTap();
                onConfirmDraw();
              }}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-500 active:bg-emerald-600 text-slate-950 font-semibold px-5 min-h-[44px] rounded-xl text-sm whitespace-nowrap cursor-pointer"
            >
              <span>Lig Etabına Başla</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          )}
        </div>
      </div>
    );
  }

  // KNOCKOUT DRAW
  const { stage, userTeam, ties, onConfirmDraw } = props;
  const allRevealed = revealedSteps >= 1 && !isDrawingKnockout;

  const handleDrawKnockout = () => {
    if (isDrawingKnockout || allRevealed) return;
    playDrawBall();
    setIsDrawingKnockout(true);
    timerRef.current = window.setTimeout(() => {
      setIsDrawingKnockout(false);
      setRevealedSteps(1);
    }, 520);
  };

  return (
    <div className="min-h-[100dvh] bg-[#050A18] ucl-starball-bg text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070E22]/95 backdrop-blur-md px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <motion.div
            animate={isDrawingKnockout ? { rotate: 360 } : { rotate: 0 }}
            transition={{ duration: 0.6 }}
            className="shrink-0"
          >
            <StarballEmblem size={30} />
          </motion.div>
          <span className="font-display text-lg sm:text-xl font-bold text-white whitespace-nowrap truncate">
            {getStageTitle(stage)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-300 shrink-0">
          <ClubCrest team={userTeam} size={28} />
          <span className="font-medium hidden sm:inline">{userTeam.name}</span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-6 pb-24 sm:pb-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-sky-400 font-medium mb-1">Nyon Kura Merkezi</p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-white">
              {getStageTitle(stage)}
            </h1>
          </div>

          <div className="hidden sm:block">
            {!allRevealed ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={isDrawingKnockout}
                onClick={handleDrawKnockout}
                className="inline-flex items-center gap-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-70 text-slate-950 font-semibold px-6 py-3 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <Shuffle className={`w-4 h-4 ${isDrawingKnockout ? 'animate-spin' : ''}`} />
                <span>{isDrawingKnockout ? 'Kura Çekiliyor...' : 'Eşleşmeleri Çek'}</span>
              </motion.button>
            ) : (
              <motion.button
                type="button"
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  playTap();
                  onConfirmDraw();
                }}
                className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-6 py-3 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Tura Devam Et</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {isDrawingKnockout && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-sky-400/50 bg-[#102046] p-5 flex items-center justify-center gap-3 text-sm text-sky-200 font-medium"
            >
              <Sparkles className="w-4 h-4 text-sky-400 animate-spin" />
              <span>Kura küreleri çekiliyor, eşleşmeler hazırlanıyor...</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ties.map((tie, idx) => {
            const t1 = getTeamById(tie.team1Id);
            const t2 = getTeamById(tie.team2Id);
            const isUserTie = t1.id === userTeam.id || t2.id === userTeam.id;

            return (
              <motion.div
                key={tie.id}
                layout
                initial={false}
                animate={
                  allRevealed
                    ? { opacity: 1, scale: isUserTie ? [0.96, 1.02, 1] : 1, y: 0 }
                    : { opacity: 1, scale: 1, y: 0 }
                }
                transition={{
                  duration: 0.3,
                  delay: allRevealed ? idx * 0.07 : 0,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`border rounded-2xl p-4 flex items-center justify-between gap-3 ${
                  allRevealed && isUserTie
                    ? 'bg-[#122147] border-sky-400 shadow-lg shadow-sky-500/10'
                    : 'bg-[#0B142C] border-white/10'
                }`}
              >
                {!allRevealed ? (
                  <div className="w-full py-3 text-center text-sm text-slate-400">
                    {isDrawingKnockout
                      ? `Eşleşme #${idx + 1} belirleniyor...`
                      : `Eşleşme #${idx + 1} · Kura bekleniyor`}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <ClubCrest team={t2} size={34} />
                      <span
                        className={`text-sm font-semibold truncate ${
                          t2.id === userTeam.id ? 'text-sky-300' : 'text-white'
                        }`}
                      >
                        {t2.name}
                      </span>
                    </div>
                    <span className="text-xs font-mono-num text-slate-400 shrink-0">vs</span>
                    <div className="flex items-center justify-end gap-2.5 min-w-0 flex-1">
                      <span
                        className={`text-sm font-semibold truncate text-right ${
                          t1.id === userTeam.id ? 'text-sky-300' : 'text-white'
                        }`}
                      >
                        {t1.name}
                      </span>
                      <ClubCrest team={t1} size={34} />
                    </div>
                  </>
                )}
              </motion.div>
            );
          })}
        </div>
      </main>

      {/* Mobile Bottom Thumb-Zone Bar */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 bg-[#070E22]/95 backdrop-blur-md px-4 py-2.5 pb-safe">
        {!allRevealed ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={isDrawingKnockout}
            onClick={handleDrawKnockout}
            className="w-full inline-flex items-center justify-center gap-2 bg-sky-500 active:bg-sky-600 disabled:opacity-70 text-slate-950 font-semibold px-5 min-h-[44px] rounded-xl text-sm whitespace-nowrap cursor-pointer"
          >
            <Shuffle className={`w-4 h-4 ${isDrawingKnockout ? 'animate-spin' : ''}`} />
            <span>{isDrawingKnockout ? 'Kura Çekiliyor...' : 'Eşleşmeleri Çek'}</span>
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              playTap();
              onConfirmDraw();
            }}
            className="w-full inline-flex items-center justify-center gap-2 bg-emerald-500 active:bg-emerald-600 text-slate-950 font-semibold px-5 min-h-[44px] rounded-xl text-sm whitespace-nowrap cursor-pointer"
          >
            <span>Tura Devam Et</span>
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        )}
      </div>
    </div>
  );
}
