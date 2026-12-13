import { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { playTap } from '../utils/soundFx';
import { StarballEmblem } from './ClubCrest';

interface TitleScreenProps {
  hasSavedCareer: boolean;
  savedTeamName?: string;
  onStartNew: () => void;
  onResumeSaved: () => void;
}

export function TitleScreen({
  hasSavedCareer,
  savedTeamName,
  onStartNew,
  onResumeSaved,
}: TitleScreenProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        playTap();
        onStartNew();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStartNew]);

  return (
    <main className="relative min-h-[100dvh] w-full overflow-hidden bg-[#050A18] flex flex-col justify-between">
      {/* Full-bleed generated stadium night key-art with gentle atmospheric drift */}
      <motion.img
        initial={{ scale: 1.06, opacity: 0.55 }}
        animate={{ scale: 1, opacity: 0.78 }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        src="/src/assets/images/ucl_stadium_night_1796690337102.jpg"
        alt="Şampiyonlar Ligi gece stadyum atmosferi"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* Directional contrast scrim keeping negative space calm on the left */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#050A18] via-[#050A18]/85 to-[#050A18]/30"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#050A18] via-transparent to-[#050A18]/55"
      />

      {/* Top safe emblem bar */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 px-5 sm:px-12 pt-6 sm:pt-8 flex items-center gap-3"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 45, repeat: Infinity, ease: 'linear' }}
          className="shrink-0"
        >
          <StarballEmblem size={42} />
        </motion.div>
        <span className="font-display text-lg tracking-wider text-slate-200 uppercase">
          Avrupa Kulüpler Kupası
        </span>
      </motion.div>

      {/* Main Focal Title & CTA over 40% negative space */}
      <div className="relative z-10 px-5 sm:px-12 py-8 sm:py-12 max-w-3xl">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="text-xs sm:text-sm text-sky-300 font-medium tracking-wide mb-3"
        >
          Eleme Turları · Kura Çekimi · 36 Takımlı Lig · Büyük Final
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-5xl sm:text-7xl font-extrabold text-white tracking-tight leading-[0.96] [text-wrap:balance]"
        >
          Şampiyonlar Ligi Simülatörü
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="mt-4 sm:mt-5 text-sm sm:text-lg text-slate-300 max-w-xl leading-relaxed"
        >
          Güncel Avrupa kulüp kadrolarıyla takımını seç, eleme maçlarını ve canlı kura çekimini geç, otomatik güncellenen puan durumu ve detaylı xG maç analizleriyle kupayı kaldır.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="mt-7 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4"
        >
          <motion.button
            type="button"
            data-start="true"
            whileTap={{ scale: 0.97 }}
            onClick={(e) => {
              e.currentTarget.blur();
              playTap();
              onStartNew();
            }}
            className="inline-flex items-center justify-center gap-2.5 bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-slate-950 font-semibold px-7 py-3.5 min-h-[48px] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 shadow-lg shadow-sky-500/20"
          >
            <span>Kariyere Başla</span>
            <ArrowRight className="w-4 h-4" />
          </motion.button>

          {hasSavedCareer && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={(e) => {
                e.currentTarget.blur();
                playTap();
                onResumeSaved();
              }}
              className="inline-flex items-center justify-center gap-2 border border-white/20 bg-[#0B142C]/85 hover:bg-[#111E40] text-white font-medium px-6 py-3.5 min-h-[48px] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <RotateCcw className="w-4 h-4 text-sky-400" />
              <span>{savedTeamName ? `${savedTeamName} ile Devam Et` : 'Kayıtlı Kariyere Devam Et'}</span>
            </motion.button>
          )}
        </motion.div>
      </div>

      {/* Flat bottom safe hint line */}
      <div className="relative z-10 px-5 sm:px-12 pb-6 pb-safe text-xs text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>44 Avrupa Kulübü</span>
        <span aria-hidden="true">·</span>
        <span>Canlı 90 Dakika Simülasyon</span>
        <span aria-hidden="true">·</span>
        <span className="hidden sm:inline">Başlamak için Enter veya Boşluk</span>
        <span className="sm:hidden">Dokunmatik Mobil &amp; Tablet Uyumlu</span>
      </div>
    </main>
  );
}
