import { useId, useState } from 'react';
import { Team } from '../types/ucl';

interface ClubCrestProps {
  team: Team;
  size?: number;
  className?: string;
}

export function ClubCrest({ team, size = 36, className = '' }: ClubCrestProps) {
  const uid = useId().replace(/:/g, '');
  const clipId = `crest_clip_${team.id}_${uid}`;
  const [failedCrestUrl, setFailedCrestUrl] = useState<string | null>(null);

  if (team.crestUrl && failedCrestUrl !== team.crestUrl) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`inline-flex items-center justify-center shrink-0 rounded-lg bg-slate-100/95 ring-1 ring-white/25 p-[3px] shadow-sm ${className}`}
        aria-hidden="true"
      >
        <img
          src={team.crestUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedCrestUrl(team.crestUrl ?? null)}
          className="w-full h-full object-contain select-none"
        />
      </span>
    );
  }

  const renderPattern = () => {
    switch (team.crestPattern) {
      case 'STRIPES':
        return (
          <>
            <rect x="0" y="0" width="64" height="72" fill={team.secondaryColor} />
            <rect x="8" y="0" width="12" height="72" fill={team.primaryColor} />
            <rect x="26" y="0" width="12" height="72" fill={team.primaryColor} />
            <rect x="44" y="0" width="12" height="72" fill={team.primaryColor} />
          </>
        );
      case 'HALVES':
        return (
          <>
            <rect x="0" y="0" width="32" height="72" fill={team.primaryColor} />
            <rect x="32" y="0" width="32" height="72" fill={team.secondaryColor} />
          </>
        );
      case 'HOOPS':
        return (
          <>
            <rect x="0" y="0" width="64" height="72" fill={team.secondaryColor} />
            <rect x="0" y="10" width="64" height="12" fill={team.primaryColor} />
            <rect x="0" y="34" width="64" height="12" fill={team.primaryColor} />
            <rect x="0" y="56" width="64" height="12" fill={team.primaryColor} />
          </>
        );
      case 'SASH':
        return (
          <>
            <rect x="0" y="0" width="64" height="72" fill={team.primaryColor} />
            <polygon points="-8,56 56,-8 72,8 8,72" fill={team.secondaryColor} />
          </>
        );
      case 'CHEVRON':
        return (
          <>
            <rect x="0" y="0" width="64" height="72" fill={team.primaryColor} />
            <polygon points="0,18 32,42 64,18 64,34 32,58 0,34" fill={team.secondaryColor} />
          </>
        );
      case 'CROSS':
        return (
          <>
            <rect x="0" y="0" width="64" height="72" fill={team.primaryColor} />
            <rect x="25" y="0" width="14" height="72" fill={team.secondaryColor} />
            <rect x="0" y="26" width="64" height="14" fill={team.secondaryColor} />
          </>
        );
      case 'DIAMOND':
        return (
          <>
            <rect x="0" y="0" width="64" height="72" fill={team.primaryColor} />
            <polygon points="32,8 56,36 32,64 8,36" fill={team.secondaryColor} />
          </>
        );
      case 'SOLID_STAR':
      default:
        return (
          <>
            <rect x="0" y="0" width="64" height="72" fill={team.primaryColor} />
            <circle cx="32" cy="34" r="18" fill={team.secondaryColor} opacity="0.22" />
          </>
        );
    }
  };

  const starCount = Math.min(4, team.stars ?? 0);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 72"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M8 10 C8 10, 20 6, 32 6 C44 6, 56 10, 56 10 L56 36 C56 52, 42 62, 32 67 C22 62, 8 52, 8 36 Z" />
        </clipPath>
      </defs>

      {/* Stars above crest */}
      {starCount > 0 && (
        <g fill="#F59E0B">
          {Array.from({ length: starCount }).map((_, idx) => {
            const spacing = 10;
            const startX = 32 - ((starCount - 1) * spacing) / 2;
            const cx = startX + idx * spacing;
            return (
              <polygon
                key={idx}
                points={`${cx},0 ${cx + 1.3},3 ${cx + 4.3},3 ${cx + 1.9},4.8 ${cx + 2.8},7.6 ${cx},5.9 ${cx - 2.8},7.6 ${cx - 1.9},4.8 ${cx - 4.3},3 ${cx - 1.3},3`}
              />
            );
          })}
        </g>
      )}

      {/* Shield body */}
      <g clipPath={`url(#${clipId})`}>
        {renderPattern()}
        {/* Subtle gloss highlight */}
        <linearGradient id={`${clipId}_gloss`} x1="0" y1="0" x2="64" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
        </linearGradient>
        <rect x="0" y="0" width="64" height="72" fill={`url(#${clipId}_gloss)`} />
      </g>

      {/* Outer shield border */}
      <path
        d="M8 10 C8 10, 20 6, 32 6 C44 6, 56 10, 56 10 L56 36 C56 52, 42 62, 32 67 C22 62, 8 52, 8 36 Z"
        stroke={team.accentColor}
        strokeWidth="2.5"
      />

      {/* Center club monogram badge */}
      <rect
        x="15"
        y="25"
        width="34"
        height="17"
        rx="4"
        fill="#050A18"
        fillOpacity="0.86"
        stroke={team.accentColor}
        strokeWidth="1.4"
      />
      <text
        x="32"
        y="37"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="10.5"
        fontWeight="800"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="0.8"
      >
        {team.shortName}
      </text>
    </svg>
  );
}

export function StarballEmblem({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="32" cy="32" r="29" stroke="url(#ucl_ring)" strokeWidth="2.2" fill="#09132E" />
      <circle cx="32" cy="32" r="24" stroke="#38BDF8" strokeOpacity="0.25" strokeWidth="1" />
      {/* 8-point UCL star ring */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const cx = 32 + Math.cos(rad) * 16;
        const cy = 32 + Math.sin(rad) * 16;
        return (
          <polygon
            key={deg}
            points={`${cx},${cy - 4.5} ${cx + 1.4},${cy - 1.4} ${cx + 4.5},${cy} ${cx + 1.4},${cy + 1.4} ${cx},${cy + 4.5} ${cx - 1.4},${cy + 1.4} ${cx - 4.5},${cy} ${cx - 1.4},${cy - 1.4}`}
            fill="#E2E8F0"
          />
        );
      })}
      <circle cx="32" cy="32" r="5" fill="#0EA5E9" />
      <defs>
        <linearGradient id="ucl_ring" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
    </svg>
  );
}
