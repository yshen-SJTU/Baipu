import { Piece, Pos, Camp, PieceType } from './types';

function inBounds(p: Pos) {
  return p.x >= 0 && p.x <= 8 && p.y >= 0 && p.y <= 9;
}

function sameCamp(a: Piece, b: Piece) {
  return a.camp === b.camp;
}

function sign(n: number) { return n > 0 ? 1 : n < 0 ? -1 : 0; }

export function isValidMove(piece: Piece, from: Pos, to: Pos, pieces: Piece[]): boolean {
  if (!inBounds(to)) return false;
  if (from.x === to.x && from.y === to.y) return false;
  const target = pieces.find(p => p.pos.x === to.x && p.pos.y === to.y);
  if (target && sameCamp(piece, target)) return false;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  const inPalace = (p: Pos, camp: Camp) => {
    if (camp === 'red') {
      return p.x >= 3 && p.x <= 5 && p.y >= 7 && p.y <= 9;
    } else {
      return p.x >= 3 && p.x <= 5 && p.y >= 0 && p.y <= 2;
    }
  };

  const isRed = piece.camp === 'red';
  const crossedRiver = isRed ? from.y <= 4 : from.y >= 5;

  switch (piece.type) {
    case '帅':
    case '将': {
      if (absDx + absDy !== 1) return false;
      if (dx !== 0 && dy !== 0) return false;
      return inPalace(to, piece.camp);
    }
    case '仕':
    case '士': {
      if (absDx !== 1 || absDy !== 1) return false;
      return inPalace(to, piece.camp);
    }
    case '相':
    case '象': {
      if (absDx !== 2 || absDy !== 2) return false;
      // cannot cross river
      if (isRed && to.y < 5) return false;
      if (!isRed && to.y > 4) return false;
      // eye cannot be blocked
      const mid = { x: from.x + dx/2, y: from.y + dy/2 };
      if (pieces.some(p => p.pos.x === mid.x && p.pos.y === mid.y)) return false;
      return true;
    }
    case '马': {
      if (!((absDx === 2 && absDy === 1) || (absDx === 1 && absDy === 2))) return false;
      const legX = from.x + sign(dx);
      const legY = from.y + sign(dy);
      const legPos = absDx === 2 ? { x: legX, y: from.y } : { x: from.x, y: legY };
      if (pieces.some(p => p.pos.x === legPos.x && p.pos.y === legPos.y)) return false;
      return true;
    }
    case '车': {
      if (dx !== 0 && dy !== 0) return false;
      const stepX = sign(dx);
      const stepY = sign(dy);
      let x = from.x + stepX;
      let y = from.y + stepY;
      while (x !== to.x || y !== to.y) {
        if (pieces.some(p => p.pos.x === x && p.pos.y === y)) return false;
        x += stepX;
        y += stepY;
      }
      return true;
    }
    case '炮': {
      if (dx !== 0 && dy !== 0) return false;
      const stepX = sign(dx);
      const stepY = sign(dy);
      let between = 0;
      let x = from.x + stepX;
      let y = from.y + stepY;
      while (x !== to.x || y !== to.y) {
        if (pieces.some(p => p.pos.x === x && p.pos.y === y)) between++;
        x += stepX;
        y += stepY;
      }
      const targetExists = pieces.some(p => p.pos.x === to.x && p.pos.y === to.y);
      if (targetExists) return between === 1;
      return between === 0;
    }
    case '兵':
    case '卒': {
      const forward = isRed ? -1 : 1;
      if (!crossedRiver) {
        return dx === 0 && dy === forward;
      } else {
        return (dx === 0 && dy === forward) || (dy === 0 && absDx === 1);
      }
    }
    default:
      return false;
  }
}

export function pieceLabel(pieceType: PieceType, camp: Camp): string {
  if (camp === 'red') {
    return pieceType.replace('将', '帅').replace('士', '仕').replace('象', '相').replace('卒', '兵');
  }
  return pieceType.replace('帅', '将').replace('仕', '士').replace('相', '象').replace('兵', '卒');
}

export function findKing(pieces: Piece[], camp: Camp): Piece | undefined {
  return pieces.find(p => p.camp === camp && (p.type === '帅' || p.type === '将'));
}

/** 双方将帅是否在同一直线上直接照面 */
function kingsFacingEachOther(pieces: Piece[]): boolean {
  const red = findKing(pieces, 'red');
  const black = findKing(pieces, 'black');
  if (!red || !black) return false;
  if (red.pos.x !== black.pos.x) return false;
  const dir = red.pos.y < black.pos.y ? 1 : -1;
  for (let y = red.pos.y + dir; y !== black.pos.y; y += dir) {
    if (pieces.some(p => p.pos.x === red.pos.x && p.pos.y === y)) return false;
  }
  return true;
}

/** 指定方是否被将军 */
export function isInCheck(pieces: Piece[], camp: Camp): boolean {
  const king = findKing(pieces, camp);
  if (!king) return false;
  if (kingsFacingEachOther(pieces)) return true;
  const enemyCamp: Camp = camp === 'red' ? 'black' : 'red';
  return pieces.some(p =>
    p.camp === enemyCamp &&
    p.type !== '帅' && p.type !== '将' &&
    isValidMove(p, p.pos, king.pos, pieces)
  );
}

/** 该方是否还有合法着法（找到即返回，用于快速判定） */
export function hasLegalMove(pieces: Piece[], camp: Camp): boolean {
  for (const p of pieces) {
    if (p.camp !== camp) continue;
    for (let y = 0; y <= 9; y++) {
      for (let x = 0; x <= 8; x++) {
        if (p.pos.x === x && p.pos.y === y) continue;
        if (!isValidMove(p, p.pos, { x, y }, pieces)) continue;
        const next = applyMove(pieces, p, { x, y });
        if (!kingsFacingEachOther(next) && !isInCheck(next, camp)) {
          return true;
        }
      }
    }
  }
  return false;
}

/** 执行一步棋：移除被吃子，移动己方棋子 */
export function applyMove(pieces: Piece[], piece: Piece, to: Pos): Piece[] {
  return pieces
    .filter(q => !(q.pos.x === to.x && q.pos.y === to.y))
    .map(q => q.id === piece.id ? { ...q, pos: to } : q);
}

/** 完整合法性：走法合法 + 不暴露己方将帅 + 不照面 + 不可吃对方将帅 */
export function isLegalMove(pieces: Piece[], piece: Piece, to: Pos): boolean {
  if (!isValidMove(piece, piece.pos, to, pieces)) return false;
  const target = pieces.find(p => p.pos.x === to.x && p.pos.y === to.y);
  if (target && (target.type === '将' || target.type === '帅')) return false;
  const next = applyMove(pieces, piece, to);
  if (kingsFacingEachOther(next)) return false;
  return !isInCheck(next, piece.camp);
}

/** 该棋子所有合法目标点（含吃子） */
export function legalTargets(pieces: Piece[], piece: Piece): Pos[] {
  const result: Pos[] = [];
  for (let y = 0; y <= 9; y++) {
    for (let x = 0; x <= 8; x++) {
      if (piece.pos.x === x && piece.pos.y === y) continue;
      if (isLegalMove(pieces, piece, { x, y })) result.push({ x, y });
    }
  }
  return result;
}

/** 是否将死 */
export function isCheckmate(pieces: Piece[], camp: Camp): boolean {
  if (!isInCheck(pieces, camp)) return false;
  return !hasLegalMove(pieces, camp);
}
