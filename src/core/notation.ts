import { Piece, Pos, Camp, PieceType, MoveRecord } from './types';
import { isInCheck, isCheckmate, isLegalMove } from './rules';

export type NotationStyle = 'chinese' | 'iccs' | 'western' | 'coord';

export const NOTATION_STYLE_LABELS: Record<NotationStyle, string> = {
  chinese: '中文记谱',
  iccs: 'ICCS 国际记谱',
  western: '英文记谱',
  coord: '坐标记谱',
};

/**
 * 回合与手数的换算。
 *
 * 约定（与象棋记谱惯例一致）：
 * - 手数（ply）为全局连续编号：红方第 1 手是全局第 1 手，黑方第 1 手是全局第 2 手，依此类推
 * - 一个回合 = 红方走 1 手 + 黑方走 1 手
 * 因此：第 1、2 手同属第 1 回合，第 3、4 手同属第 2 回合……
 */
export function roundOfHand(hand: number): number {
  if (hand <= 0) return 1;
  return Math.ceil(hand / 2);
}

const CN_FILE = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const CN_RANK = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

/** 红方用汉字数字，黑方用阿拉伯数字（象棋记谱惯例） */
function fileChar(camp: Camp, num: number) {
  return camp === 'red' ? CN_FILE[num - 1] : String(num);
}

function rankChar(camp: Camp, num: number) {
  return camp === 'red' ? CN_RANK[num - 1] : String(num);
}

const WESTERN_PIECE: Record<PieceType, string> = {
  '帅': 'K', '将': 'K',
  '仕': 'A', '士': 'A',
  '相': 'B', '象': 'B',
  '马': 'N',
  '车': 'R',
  '炮': 'C',
  '兵': 'P', '卒': 'P',
};

/** 文件号：红方自右向左 1-9，黑方自右向左 1-9 */
export function fileNumber(pos: Pos, camp: Camp) {
  return camp === 'red' ? 9 - pos.x : pos.x + 1;
}

/** 行号：红方自下向上 1-10，黑方自下向上 1-10 */
export function rankNumber(pos: Pos, camp: Camp) {
  return camp === 'red' ? 10 - pos.y : pos.y + 1;
}

export interface MoveContext {
  piece: Piece;
  captured?: Piece;
  from: Pos;
  to: Pos;
  piecesBefore: Piece[];
  /** 本手是否将军 */
  check?: boolean;
  /** 本手是否将死 */
  mate?: boolean;
}

function isFront(piece: Piece, sibling: Piece, camp: Camp) {
  return camp === 'red' ? piece.pos.y < sibling.pos.y : piece.pos.y > sibling.pos.y;
}

function formatChinese(ctx: MoveContext): string {
  const { piece, captured, from, to, piecesBefore } = ctx;
  const camp = piece.camp;
  const ch = piece.type;
  const dy = to.y - from.y;
  const horizontal = dy === 0;
  const steps = Math.abs(dy);
  // 红方向前为 y 减小，黑方向前为 y 增大
  const forward = camp === 'red' ? -1 : 1;
  const moveType = Math.sign(dy) === forward ? '进' : '退';

  const siblings = piecesBefore.filter(
    p => p.camp === camp && p.type === piece.type && p.pos.x === from.x && p.id !== piece.id
  );
  const ambiguous = siblings.length > 0;
  const prefix = ambiguous
    ? (isFront(piece, siblings[0], camp) ? '前' : '后')
    : '';

  let body: string;
  if (horizontal) {
    if (ambiguous) {
      body = `${prefix}${ch}平${rankChar(camp, rankNumber(to, camp))}`;
    } else {
      body = `${ch}${fileChar(camp, fileNumber(from, camp))}平${fileChar(camp, fileNumber(to, camp))}`;
    }
  } else if (ambiguous) {
    // 前/后 用步数表示
    body = `${prefix}${ch}${moveType}${rankChar(camp, steps)}`;
  } else if (['马', '相', '象', '士', '仕'].includes(ch)) {
    // 马相士仕 用目标纵线
    body = `${ch}${fileChar(camp, fileNumber(from, camp))}${moveType}${fileChar(camp, fileNumber(to, camp))}`;
  } else if (['兵', '卒'].includes(ch)) {
    // 兵卒 用步数表示
    body = `${ch}${fileChar(camp, fileNumber(from, camp))}${moveType}${rankChar(camp, steps)}`;
  } else {
    // 车炮将帅 用目标行数
    body = `${ch}${fileChar(camp, fileNumber(from, camp))}${moveType}${rankChar(camp, rankNumber(to, camp))}`;
  }

  if (captured) {
    body += ch === '炮' ? '提' : '吃';
  }
  return body;
}

function formatICCS(ctx: MoveContext): string {
  const { piece, captured, from, to } = ctx;
  const file = String.fromCharCode(97 + from.x);
  const rank = 9 - from.y;
  const toFile = String.fromCharCode(97 + to.x);
  const toRank = 9 - to.y;
  const text = `${file}${rank}${toFile}${toRank}`;
  return piece.camp === 'red' ? text.toUpperCase() : text;
}

function formatWestern(ctx: MoveContext): string {
  const { piece, captured, from, to } = ctx;
  const letter = WESTERN_PIECE[piece.type];
  const fromSq = `${String.fromCharCode(65 + from.x)}${10 - from.y}`;
  const toSq = `${String.fromCharCode(65 + to.x)}${10 - to.y}`;
  const body = `${letter}${fromSq}${captured ? 'x' : ''}${toSq}`;
  return piece.camp === 'red' ? body : body.toLowerCase();
}

function formatCoord(ctx: MoveContext): string {
  const { piece, captured, from, to } = ctx;
  // 红方：列自右向左 1-9，行自下向上 1-10；黑方视角相反
  const col = (p: Pos) => (piece.camp === 'red' ? 9 - p.x : p.x + 1);
  const row = (p: Pos) => (piece.camp === 'red' ? 10 - p.y : p.y + 1);
  const mark = captured ? '×' : '→';
  return `${piece.type}${col(from)},${row(from)}${mark}${col(to)},${row(to)}`;
}

export function formatMove(ctx: MoveContext, style: NotationStyle): string {
  switch (style) {
    case 'chinese': return formatChinese(ctx);
    case 'iccs': return formatICCS(ctx);
    case 'western': return formatWestern(ctx);
    case 'coord': return formatCoord(ctx);
  }
}

const CN_DIGITS: Record<string, number> = {
  '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
  '六': 6, '七': 7, '八': 8, '九': 9,
};

/** 解析数字：支持汉字数字与阿拉伯数字 */
export function parseNum(s: string): number {
  if (!s) return 0;
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  if (s === '十') return 10;
  if (s.length === 2 && s[0] === '十') return 10 + (CN_DIGITS[s[1]] ?? 0);
  if (s.length === 2 && s[1] === '十') return (CN_DIGITS[s[0]] ?? 0) * 10;
  return CN_DIGITS[s] ?? 0;
}

const MOVE_TOKEN_RE = /^(前|后)?([将帅士仕象相马车炮卒兵])([0-9]+|[一二三四五六七八九十]+)?(平|进|退|移)?([0-9]+|[一二三四五六七八九十]+)?/;

/** 中文记谱解析结果 */
export interface ParsedMove {
  prefix?: string;
  pieceType: PieceType;
  fromFile?: number;
  moveType: string;
  toNum?: number;
  capture: boolean;
  token: string;
}

export function parseMoveToken(token: string): ParsedMove | null {
  const capMatch = token.match(/[吃提]$/);
  const capture = !!capMatch;
  const core = capture ? token.slice(0, -1) : token;
  const m = core.match(MOVE_TOKEN_RE);
  if (!m) return null;
  return {
    prefix: m[1],
    pieceType: m[2] as PieceType,
    fromFile: m[3] ? parseNum(m[3]) : undefined,
    moveType: m[4] || '平',
    toNum: m[5] ? parseNum(m[5]) : undefined,
    capture,
    token
  };
}

/**
 * 按中文记谱回放棋谱。
 * 通过枚举合法着法反推目标坐标，可正确处理进/退/平、吃子、前后区分与歧义消解。
 */
export function parseChineseNotation(text: string, initial: Piece[]): { moves: MoveRecord[]; pieces: Piece[] } {
  const tokens = text.split(/\s+/).filter(t => t && !/^\d+\.$/.test(t) && !/^\[.*\]$/.test(t));
  let pieces = initial.map(p => ({ ...p, pos: { ...p.pos } }));
  const moves: MoveRecord[] = [];
  let camp: Camp = 'red';

  const frontMost = (list: Piece[]) =>
    camp === 'red'
      ? [...list].sort((a, b) => a.pos.y - b.pos.y)[0]
      : [...list].sort((a, b) => b.pos.y - a.pos.y)[0];
  const backMost = (list: Piece[]) =>
    camp === 'red'
      ? [...list].sort((a, b) => b.pos.y - a.pos.y)[0]
      : [...list].sort((a, b) => a.pos.y - b.pos.y)[0];

  for (let idx = 0; idx < tokens.length; idx++) {
    const token = tokens[idx];
    const parsed = parseMoveToken(token);
    if (!parsed) continue;
    const { prefix, pieceType, fromFile, moveType, toNum, capture } = parsed;

    let candidates = pieces.filter(p => p.camp === camp && p.type === pieceType);
    if (prefix) {
      const pick = prefix === '前' ? frontMost(candidates) : backMost(candidates);
      candidates = pick ? [pick] : [];
    } else if (fromFile !== undefined) {
      candidates = candidates.filter(p => fileNumber(p.pos, camp) === fromFile);
    }

    const forwardSign = camp === 'red' ? -1 : 1;
    const useSteps = !!prefix || ['兵', '卒'].includes(pieceType);
    const useFile = !useSteps && ['马', '相', '象', '士', '仕'].includes(pieceType);

    let applied: { from: Pos; to: Pos; piece: Piece } | null = null;

    for (const p of candidates) {
      for (let y = 0; y <= 9 && !applied; y++) {
        for (let x = 0; x <= 8 && !applied; x++) {
          const to = { x, y };
          if (p.pos.x === x && p.pos.y === y) continue;
          if (!isLegalMove(pieces, p, to)) continue;
          const horizontal = y === p.pos.y;
          const dy = y - p.pos.y;
          const isForward = Math.sign(dy) === forwardSign;
          const target = pieces.find(q => q.pos.x === x && q.pos.y === y);

          if (capture && !target) continue;
          if (!capture && target) continue;

          if (moveType === '平') {
            if (!horizontal) continue;
            if (toNum !== undefined) {
              const expect = prefix ? rankNumber(to, camp) : fileNumber(to, camp);
              if (expect !== toNum) continue;
            }
          } else if (moveType === '进' || moveType === '退') {
            if (horizontal) continue;
            if (moveType === '进' && !isForward) continue;
            if (moveType === '退' && isForward) continue;
            if (useSteps) {
              if (toNum !== undefined && Math.abs(dy) !== toNum) continue;
            } else if (useFile) {
              if (toNum !== undefined && fileNumber(to, camp) !== toNum) continue;
            } else {
              if (toNum !== undefined && rankNumber(to, camp) !== toNum) continue;
            }
          }
          applied = { from: { ...p.pos }, to, piece: p };
        }
      }
      if (applied) break;
    }

    if (applied) {
      const { from, to, piece } = applied;
      pieces = pieces.filter(q => q.id !== piece.id && !(q.pos.x === to.x && q.pos.y === to.y));
      pieces.push({ ...piece, pos: { ...to } });
      moves.push({
        step: Math.floor(idx / 2) + 1,
        player: camp,
        pieceType,
        from,
        to,
        notation: token
      });
    } else {
      moves.push({
        step: Math.floor(idx / 2) + 1,
        player: camp,
        pieceType,
        from: { x: 0, y: 0 },
        to: { x: 0, y: 0 },
        notation: token
      });
    }
    camp = camp === 'red' ? 'black' : 'red';
  }

  return { moves, pieces };
}

export interface NotationEntry {
  /** 该步记谱文本 */
  text: string;
  /** 该步是否构成将军 */
  check: boolean;
  /** 该步是否构成将死 */
  mate: boolean;
}

/** 计算树上每个节点自身的记谱与将军标记 */
export function buildNodeNotations(
  nodes: Record<string, MoveRecord>,
  initial: Piece[],
  style: NotationStyle
): Record<string, NotationEntry> {
  const cache: Record<string, { entry: NotationEntry; board: Piece[] }> = {};

  const solve = (id: string): { entry: NotationEntry; board: Piece[] } => {
    if (cache[id]) return cache[id];
    const node = nodes[id];
    const parent = node.parentId;
    const parentState = parent && nodes[parent] ? solve(parent) : { board: initial.map(p => ({ ...p, pos: { ...p.pos } })), entry: { text: '', check: false, mate: false } };
    const board = parentState.board;
    const piece = board.find(p => p.pos.x === node.from.x && p.pos.y === node.from.y && p.type === node.pieceType && p.camp === node.player);
    if (!piece) {
      const fallback = { entry: { text: node.notation, check: false, mate: false }, board };
      cache[id] = fallback;
      return fallback;
    }
    const captured = board.find(p => p.pos.x === node.to.x && p.pos.y === node.to.y);
    const piecesBefore = board;
    const next = board.filter(p => p.id !== piece.id && !(p.pos.x === node.to.x && p.pos.y === node.to.y));
    next.push({ ...piece, pos: { ...node.to } });
    const opponent: Camp = node.player === 'red' ? 'black' : 'red';
    const check = isInCheck(next, opponent);
    const mate = check && isCheckmate(next, opponent);
    const entry = {
      text: formatMove({ piece, captured, from: node.from, to: node.to, piecesBefore, check, mate }, style),
      check,
      mate
    };
    const result = { entry, board: next };
    cache[id] = result;
    return result;
  };

  const result: Record<string, NotationEntry> = {};
  for (const id of Object.keys(nodes)) result[id] = solve(id).entry;
  return result;
}

/** 回放棋谱，按指定风格生成每步记谱与将军标记 */
export function buildNotationEntries(
  moves: MoveRecord[],
  initial: Piece[],
  style: NotationStyle
): NotationEntry[] {
  let pieces = initial.map(p => ({ ...p, pos: { ...p.pos } }));
  const result: NotationEntry[] = [];
  for (const mv of moves) {
    const piece = pieces.find(p => p.pos.x === mv.from.x && p.pos.y === mv.from.y);
    if (!piece) {
      result.push({ text: mv.notation, check: false, mate: false });
      continue;
    }
    const captured = pieces.find(p => p.pos.x === mv.to.x && p.pos.y === mv.to.y);
    const piecesBefore = pieces;
    pieces = pieces.filter(p => p.id !== piece.id && !(p.pos.x === mv.to.x && p.pos.y === mv.to.y));
    pieces.push({ ...piece, pos: { ...mv.to } });
    const opponent: Camp = piece.camp === 'red' ? 'black' : 'red';
    const check = isInCheck(pieces, opponent);
    const mate = check && isCheckmate(pieces, opponent);
    result.push({
      text: formatMove({ piece, captured, from: mv.from, to: mv.to, piecesBefore, check, mate }, style),
      check,
      mate
    });
  }
  return result;
}

/** 回放棋谱，按指定风格生成每步记谱 */
export function buildNotations(
  moves: MoveRecord[],
  initial: Piece[],
  style: NotationStyle
): string[] {
  return buildNotationEntries(moves, initial, style).map(e => e.text);
}
