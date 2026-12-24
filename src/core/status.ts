import { Piece, MoveRecord, Camp } from './types';
import { isInCheck, isCheckmate, hasLegalMove } from './rules';

export type GameResult = 'red_win' | 'black_win' | 'draw';

export interface GameStatus {
  result: GameResult | null;
  /** 终局原因，如「将死」「困毙」「和棋·无进攻子力」 */
  reason: string;
}

const ATTACKING_TYPES = ['车', '马', '炮', '卒', '兵'];

/** 局面唯一标识（含行棋方），用于重复局面检测 */
export function positionKey(pieces: Piece[], sideToMove: Camp): string {
  const board = pieces
    .map(p => `${p.camp === 'red' ? 'r' : 'b'}${p.type}${p.pos.x}${p.pos.y}`)
    .sort()
    .join('|');
  return `${sideToMove === 'red' ? 'R' : 'B'}:${board}`;
}

export function hasAttackingPiece(pieces: Piece[], camp: Camp): boolean {
  return pieces.some(p => p.camp === camp && ATTACKING_TYPES.includes(p.type));
}

/** 回放棋谱，得到每个局面的标识与最后一次吃子的手数 */
export function replayHistory(initial: Piece[], moves: MoveRecord[]) {
  let pieces = initial.map(p => ({ ...p, pos: { ...p.pos } }));
  const keys: string[] = [positionKey(pieces, 'red')];
  let lastCapturePly = -1;
  let side: Camp = 'red';

  moves.forEach((mv, i) => {
    const piece = pieces.find(p => p.pos.x === mv.from.x && p.pos.y === mv.from.y);
    if (!piece) return;
    const captured = pieces.find(p => p.pos.x === mv.to.x && p.pos.y === mv.to.y);
    if (captured) lastCapturePly = i;
    pieces = pieces.filter(p => p.id !== piece.id && !(p.pos.x === mv.to.x && p.pos.y === mv.to.y));
    pieces.push({ ...piece, pos: { ...mv.to } });
    side = side === 'red' ? 'black' : 'red';
    keys.push(positionKey(pieces, side));
  });

  return { keys, lastCapturePly };
}

/**
 * 终局判定
 * - 将死：被将死一方负
 * - 困毙：行棋方无合法着法且未被将军，按象棋规则判负
 * - 和棋：双方均无进攻子力 / 六十回合无吃子 / 同一局面重复三次
 */
export function evaluateStatus(
  pieces: Piece[],
  moves: MoveRecord[],
  initial: Piece[],
  sideToMove: Camp
): GameStatus {
  const checked = isInCheck(pieces, sideToMove);
  if (checked) {
    if (isCheckmate(pieces, sideToMove)) {
      return {
        result: sideToMove === 'red' ? 'black_win' : 'red_win',
        reason: '将死'
      };
    }
  } else if (!hasLegalMove(pieces, sideToMove)) {
    return {
      result: sideToMove === 'red' ? 'black_win' : 'red_win',
      reason: '困毙'
    };
  }

  if (!hasAttackingPiece(pieces, 'red') && !hasAttackingPiece(pieces, 'black')) {
    return { result: 'draw', reason: '和棋·双方均无进攻子力' };
  }

  const { keys, lastCapturePly } = replayHistory(initial, moves);
  if (moves.length - lastCapturePly >= 120) {
    return { result: 'draw', reason: '和棋·六十回合无吃子' };
  }

  const currentKey = keys[keys.length - 1];
  const occurrences = keys.filter(k => k === currentKey).length;
  if (occurrences >= 3) {
    return { result: 'draw', reason: '和棋·同一局面重复三次' };
  }

  return { result: null, reason: '' };
}
