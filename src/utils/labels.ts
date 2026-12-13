import { Position } from '../types/ucl';

export function formatPositionTr(pos: Position): string {
  switch (pos) {
    case 'GK':
      return 'KL';
    case 'DEF':
      return 'DF';
    case 'MID':
      return 'OS';
    case 'FWD':
      return 'FV';
  }
}
