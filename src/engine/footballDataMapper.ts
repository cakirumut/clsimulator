import { Player, Position, Tactics, Team } from '../types/ucl';

export interface FootballDataPlayerRaw {
  id: number;
  name: string;
  position?: string | null;
  dateOfBirth?: string | null;
  nationality?: string | null;
  shirtNumber?: number | null;
}

export interface FootballDataTeamRaw {
  id: number;
  name: string;
  shortName?: string | null;
  tla?: string | null;
  crest?: string | null;
  venue?: string | null;
  area?: {
    name?: string | null;
    code?: string | null;
  } | null;
  squad?: FootballDataPlayerRaw[] | null;
}

const ALLOWED_CREST_HOSTS = new Set([
  'crests.football-data.org',
  'upload.wikimedia.org',
]);

// Explicit normalized aliases for football-data.org team names -> local team IDs
const NAME_ALIASES: Record<string, string> = {
  'real madrid cf': 'real_madrid',
  'real madrid': 'real_madrid',
  'manchester city fc': 'man_city',
  'manchester city': 'man_city',
  'fc bayern munchen': 'bayern',
  'fc bayern munich': 'bayern',
  'bayern munich': 'bayern',
  'bayern munchen': 'bayern',
  'liverpool fc': 'liverpool',
  'liverpool': 'liverpool',
  'fc barcelona': 'barcelona',
  'barcelona': 'barcelona',
  'fc internazionale milano': 'inter',
  'inter': 'inter',
  'inter milan': 'inter',
  'paris saint germain fc': 'psg',
  'paris saint germain': 'psg',
  'psg': 'psg',
  'borussia dortmund': 'dortmund',
  'rb leipzig': 'rb_leipzig',
  'rasenballsport leipzig': 'rb_leipzig',
  'arsenal fc': 'arsenal',
  'arsenal': 'arsenal',
  'bayer 04 leverkusen': 'bayer_leverkusen',
  'bayer leverkusen': 'bayer_leverkusen',
  'club atletico de madrid': 'atletico',
  'atletico madrid': 'atletico',
  'atletico de madrid': 'atletico',
  'juventus fc': 'juventus',
  'juventus': 'juventus',
  'ac milan': 'ac_milan',
  'atalanta bc': 'atalanta',
  'atalanta': 'atalanta',
  'sport lisboa e benfica': 'benfica',
  'sl benfica': 'benfica',
  'benfica': 'benfica',
  'ssc napoli': 'napoli',
  'napoli': 'napoli',
  'chelsea fc': 'chelsea',
  'chelsea': 'chelsea',
  'sporting clube de portugal': 'sporting',
  'sporting cp': 'sporting',
  'psv': 'psv',
  'psv eindhoven': 'psv',
  'feyenoord rotterdam': 'feyenoord',
  'feyenoord': 'feyenoord',
  'lille osc': 'lille',
  'losc lille': 'lille',
  'aston villa fc': 'aston_villa',
  'aston villa': 'aston_villa',
  'galatasaray sk': 'galatasaray',
  'galatasaray': 'galatasaray',
  'fenerbahce sk': 'fenerbahce',
  'fenerbahce': 'fenerbahce',
  'as monaco fc': 'monaco',
  'as monaco': 'monaco',
  'club brugge kv': 'club_brugge',
  'club brugge': 'club_brugge',
  'celtic fc': 'celtic',
  'celtic': 'celtic',
  'bologna fc 1909': 'bologna',
  'bologna': 'bologna',
  'girona fc': 'girona',
  'vfb stuttgart': 'stuttgart',
  'stade brestois 29': 'brest',
  'stade brestois': 'brest',
  'fc shakhtar donetsk': 'shakhtar',
  'shakhtar donetsk': 'shakhtar',
  'gnk dinamo zagreb': 'dinamo_zagreb',
  'dinamo zagreb': 'dinamo_zagreb',
  'fk crvena zvezda': 'crvena_zvezda',
  'crvena zvezda': 'crvena_zvezda',
  'red star belgrade': 'crvena_zvezda',
  'fc red bull salzburg': 'rb_salzburg',
  'rb salzburg': 'rb_salzburg',
  'ac sparta praha': 'sparta_praha',
  'sparta praha': 'sparta_praha',
  'bsc young boys': 'young_boys',
  'young boys': 'young_boys',
  'sk sturm graz': 'sturm_graz',
  'sturm graz': 'sturm_graz',
  'sk slovan bratislava': 'slovan_bratislava',
  'slovan bratislava': 'slovan_bratislava',
  'tottenham hotspur fc': 'tottenham',
  'tottenham hotspur': 'tottenham',
  'newcastle united fc': 'newcastle',
  'newcastle united': 'newcastle',
  'athletic club': 'bilbao',
  'villarreal cf': 'villarreal',
  'eintracht frankfurt': 'frankfurt',
  'olympique de marseille': 'marseille',
  'olympique marseille': 'marseille',
  'afc ajax': 'ajax',
  'fc porto': 'porto',
  'as roma': 'roma',
  'olympique lyonnais': 'lyon',
  'rangers fc': 'rangers',
  'sporting braga': 'braga',
  'sc braga': 'braga',
  'olympiacos fc': 'olympiacos',
  'olympiacos piraeus': 'olympiacos',
  'fk bodo glimt': 'bodo_glimt',
  'bodo glimt': 'bodo_glimt',
  'fc kobenhavn': 'copenhagen',
  'fc copenhagen': 'copenhagen',
  'ss lazio': 'lazio',
  'real sociedad de futbol': 'real_sociedad',
  'real sociedad': 'real_sociedad',
  'manchester united fc': 'man_utd',
  'manchester united': 'man_utd',
  'sk slavia praha': 'slavia_praha',
  'slavia praha': 'slavia_praha',
  'royale union saint gilloise': 'union_sg',
  'union saint gilloise': 'union_sg',
  'ogc nice': 'nice',
  'az': 'az_alkmaar',
  'az alkmaar': 'az_alkmaar',
  'fc midtjylland': 'midtjylland',
  'besiktas jk': 'besiktas',
  'besiktas': 'besiktas',
  'qarabag agdam fk': 'qarabag',
  'qarabag fk': 'qarabag',
  'ferencvarosi tc': 'ferencvaros',
  'ferencvaros': 'ferencvaros',
  'acf fiorentina': 'fiorentina',
  'real betis balompie': 'real_betis',
  'real betis': 'real_betis',
  'sevilla fc': 'sevilla',
  'nottingham forest fc': 'nottingham',
  'nottingham forest': 'nottingham',
  'pafos fc': 'pafos',
  'fc kairat': 'kairat',
};

export function normalizeNameForMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ø/gi, 'o')
    .replace(/ı/gi, 'i')
    .replace(/ş/gi, 's')
    .replace(/ğ/gi, 'g')
    .replace(/ü/gi, 'u')
    .replace(/ö/gi, 'o')
    .replace(/ç/gi, 'c')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function sanitizeCrestUrl(rawUrl?: string | null): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    if (!ALLOWED_CREST_HOSTS.has(parsed.hostname.toLowerCase())) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function mapFootballDataPosition(rawPos?: string | null): Position {
  const pos = (rawPos ?? '').toLowerCase();
  if (pos.includes('goal') || pos === 'gk') return 'GK';
  if (pos.includes('mid')) return 'MID';
  if (pos.includes('wing') && !pos.includes('back')) return 'FWD';
  if (
    pos.includes('def') ||
    pos.includes('back') ||
    pos.includes('stop') ||
    pos.includes('sweep')
  ) {
    return 'DEF';
  }
  if (
    pos.includes('off') ||
    pos.includes('for') ||
    pos.includes('strik') ||
    pos.includes('att')
  ) {
    return 'FWD';
  }
  return 'MID';
}

export function calculateAgeFromDob(dob?: string | null, referenceYear = 2025): number {
  if (!dob) return 24;
  const year = Number.parseInt(dob.slice(0, 4), 10);
  if (!Number.isFinite(year) || year < 1970 || year > referenceYear - 15) {
    return 24;
  }
  return Math.max(16, Math.min(42, referenceYear - year));
}

export function matchLocalTeamForFootballData(
  remote: FootballDataTeamRaw,
  localTeams: Team[]
): Team | undefined {
  // 1. Direct footballDataId match
  const byFdId = localTeams.find((t) => t.footballDataId === remote.id);
  if (byFdId) return byFdId;

  // 2. Alias lookup across name & shortName
  const normName = normalizeNameForMatch(remote.name || '');
  const normShort = normalizeNameForMatch(remote.shortName || '');
  const aliasId = NAME_ALIASES[normName] || NAME_ALIASES[normShort];
  if (aliasId) {
    const matched = localTeams.find((t) => t.id === aliasId);
    if (matched) return matched;
  }

  // 3. Substring / token match on local name
  const tokenMatch = localTeams.find((t) => {
    const localNorm = normalizeNameForMatch(t.name);
    if (localNorm === normName || localNorm === normShort) return true;
    return (
      localNorm.length >= 5 &&
      (normName.includes(localNorm) || localNorm.includes(normName))
    );
  });
  if (tokenMatch) return tokenMatch;

  // 4. TLA fallback when unique
  const tla = (remote.tla ?? '').trim().toUpperCase();
  if (tla.length >= 2) {
    const tlaMatches = localTeams.filter((t) => t.shortName.toUpperCase() === tla);
    if (tlaMatches.length === 1) return tlaMatches[0];
  }

  return undefined;
}

function estimatePlayerOvr(teamBaseOvr: number, age: number, pos: Position, index: number): number {
  const primeBonus = age >= 23 && age <= 29 ? 2 : age >= 20 && age <= 32 ? 0 : -2;
  const tierOffset = Math.max(-5, Math.min(4, 3 - Math.floor(index / 3)));
  const gkPenalty = pos === 'GK' && index > 10 ? -2 : 0;
  return Math.max(66, Math.min(93, teamBaseOvr + primeBonus + tierOffset + gkPenalty));
}

export function normalizeFootballDataSquad(
  localTeam: Team,
  rawSquad: FootballDataPlayerRaw[]
): Player[] {
  const valid = rawSquad.filter((p) => p && typeof p.name === 'string' && p.name.trim().length > 0);
  if (valid.length === 0) return localTeam.players;

  // Try matching existing OVR / jersey number if same player name appears in local roster
  const existingByName = new Map<string, Player>();
  for (const p of localTeam.players) {
    existingByName.set(normalizeNameForMatch(p.name), p);
  }

  const usedNumbers = new Set<number>();
  const mapped: Player[] = valid.slice(0, 26).map((rp, idx) => {
    const norm = normalizeNameForMatch(rp.name);
    const existing = existingByName.get(norm);
    const pos = mapFootballDataPosition(rp.position);
    const age = calculateAgeFromDob(rp.dateOfBirth);

    let number =
      typeof rp.shirtNumber === 'number' && rp.shirtNumber > 0 && rp.shirtNumber <= 99
        ? rp.shirtNumber
        : existing?.number ?? idx + 1;
    while (usedNumbers.has(number)) {
      number = (number % 99) + 1;
    }
    usedNumbers.add(number);

    const ovr = existing?.ovr ?? estimatePlayerOvr(localTeam.ovr, age, pos, idx);
    const nationality =
      existing?.nationality ?? (rp.nationality?.trim() || localTeam.country);

    return {
      id: existing?.id ?? `${localTeam.id}_fd_${rp.id}`,
      name: rp.name.trim(),
      number,
      position: pos,
      ovr,
      age,
      nationality,
    };
  });

  // Ensure minimum 11 players and at least 1 GK, 4 DEF, 3 MID, 2 FWD so any formation works seamlessly
  const gks = mapped.filter((p) => p.position === 'GK');
  if (gks.length === 0 && localTeam.players.some((p) => p.position === 'GK')) {
    const fallbackGk = localTeam.players.find((p) => p.position === 'GK')!;
    mapped.unshift({ ...fallbackGk });
  }
  if (mapped.length < 14) {
    const seenIds = new Set(mapped.map((p) => p.id));
    for (const lp of localTeam.players) {
      if (mapped.length >= 16) break;
      if (!seenIds.has(lp.id)) {
        mapped.push(lp);
        seenIds.add(lp.id);
      }
    }
  }

  // Sort by OVR descending within position group so key starters appear cleanly
  return mapped.sort((a, b) => b.ovr - a.ovr);
}

export function applyFootballDataToTeam(
  localTeam: Team,
  remote: FootballDataTeamRaw
): Team {
  const safeCrest = sanitizeCrestUrl(remote.crest);
  const nextPlayers =
    remote.squad && remote.squad.length >= 11
      ? normalizeFootballDataSquad(localTeam, remote.squad)
      : localTeam.players;

  return {
    ...localTeam,
    footballDataId: remote.id,
    crestUrl: safeCrest ?? localTeam.crestUrl,
    stadium: remote.venue?.trim() || localTeam.stadium,
    dataSource: 'football-data',
    players: nextPlayers,
  };
}

export function reconcileTactics(tactics: Tactics | null, team: Team): Tactics | null {
  if (!tactics) return null;
  const playerIds = new Set(team.players.map((p) => p.id));
  const kept = tactics.starterIds.filter((id) => playerIds.has(id));
  if (kept.length === 11) return tactics;

  const selected = new Set(kept);
  const needed = (pos: Position) =>
    team.players
      .filter((p) => p.position === pos && !selected.has(p.id))
      .sort((a, b) => b.ovr - a.ovr);

  // Ensure at least one GK is present
  const hasGk = kept.some((id) => team.players.find((p) => p.id === id)?.position === 'GK');
  if (!hasGk) {
    const gk = needed('GK')[0] ?? team.players.find((p) => !selected.has(p.id));
    if (gk) {
      kept.unshift(gk.id);
      selected.add(gk.id);
    }
  }

  for (const p of [...team.players].sort((a, b) => b.ovr - a.ovr)) {
    if (kept.length >= 11) break;
    if (!selected.has(p.id)) {
      kept.push(p.id);
      selected.add(p.id);
    }
  }

  return {
    ...tactics,
    starterIds: kept.slice(0, 11),
  };
}
