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

/** ICCS 记谱：起点 + 终点，如 H2E2（红大写、黑小写） */
const ICCS_TOKEN_RE = /^([a-iA-I])([0-9])-?([a-iA-I])([0-9])$/;

/** 英文记谱：棋子字母 + 起点 + 可选吃子标记 + 终点，如 CH3E3 / CH3xE3 / ch3xe3（黑方全小写） */
const WESTERN_TOKEN_RE = /^([KABNRCP])([A-I])(\d{1,2})(x?)-?([A-I])(\d{1,2})$/i;

/** 坐标记谱：棋子 + 起点 + 终点，如 炮2,3→5,3（支持 →、×、- 等连接符） */
const COORD_TOKEN_RE = /^([将帅士仕象相马车炮卒兵])(\d{1,2}),(\d{1,2})([→×-])(-?)(\d{1,2}),(\d{1,2})$/;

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

/** 归一化棋子类型，使红黑同名棋子可比较（帅/将、仕/士、相/象、兵/卒） */
function normalizeType(t: PieceType): string {
  switch (t) {
    case '帅': return '将';
    case '仕': return '士';
    case '相': return '象';
    case '兵': return '卒';
    default: return t;
  }
}

/** 英文记谱：字母 → 归一化棋子类型 */
const WESTERN_PIECE_BY_LETTER: Record<string, string> = {
  K: '将', A: '士', B: '象', N: '马', R: '车', C: '炮', P: '卒'
};

/** 坐标记谱：行列 → 棋盘坐标。坐标以行棋方视角给出 */
function coordToPos(col: number, row: number, camp: Camp): Pos {
  return camp === 'red'
    ? { x: 9 - col, y: 10 - row }
    : { x: col - 1, y: row - 1 };
}

/** 已确定起终点的着法 */
interface AbsoluteMove {
  from: Pos;
  to: Pos;
  /** 记法中给出的棋子类型（若有），用于校验 */
  expectType?: string;
  /** 是否吃子；undefined 表示该记法不携带吃子信息（如 ICCS） */
  capture?: boolean;
}

/**
 * 解析「坐标明确」的记法（ICCS / 英文 / 坐标）。
 * 这类记法直接给出起点与终点，无需枚举合法着法。
 */
function parseAbsoluteToken(token: string, camp: Camp): AbsoluteMove | null {
  const coord = token.match(COORD_TOKEN_RE);
  if (coord) {
    return {
      from: coordToPos(Number(coord[2]), Number(coord[3]), camp),
      to: coordToPos(Number(coord[6]), Number(coord[7]), camp),
      expectType: normalizeType(coord[1] as PieceType),
      capture: coord[4] === '×'
    };
  }

  const western = token.match(WESTERN_TOKEN_RE);
  if (western) {
    return {
      from: {
        x: western[2].toLowerCase().charCodeAt(0) - 97,
        y: 10 - Number(western[3])
      },
      to: {
        x: western[5].toLowerCase().charCodeAt(0) - 97,
        y: 10 - Number(western[6])
      },
      expectType: WESTERN_PIECE_BY_LETTER[western[1].toUpperCase()],
      capture: western[4].toLowerCase() === 'x'
    };
  }

  const iccs = token.match(ICCS_TOKEN_RE);
  if (iccs) {
    return {
      from: {
        x: iccs[1].toLowerCase().charCodeAt(0) - 97,
        y: 9 - Number(iccs[2])
      },
      to: {
        x: iccs[3].toLowerCase().charCodeAt(0) - 97,
        y: 9 - Number(iccs[4])
      }
      // ICCS 不含吃子标记，capture 留空表示不做吃子校验
    };
  }

  return null;
}

/**
 * 按记谱回放棋谱（自动识别中文 / ICCS / 英文 / 坐标四种风格）。
 *
 * - 中文记谱通过枚举合法着法反推目标坐标，可正确处理进/退/平、吃子、前后区分与歧义消解
 * - ICCS / 英文 / 坐标记谱直接给出起点与终点，按坐标还原并校验合法性
 *
 * skipped 为「无法识别或无法还原」的记法数量，用于向用户提示导入结果。
 */
export function parseNotation(
  text: string,
  initial: Piece[]
): { moves: MoveRecord[]; pieces: Piece[]; skipped: number } {
  const tokens = text
    .split(/\r?\n/)
    .filter(line => !/^\s*\[[^\]]*\]\s*$/.test(line)) // 去掉 PGN 标签行
    .join(' ')
    .split(/\s+/)
    .map(t => t.replace(/^\d+\.+/, '')) // 去掉 "1." / "1..." 着法序号
    .filter(t => t && !/^\[.*\]$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  let pieces = initial.map(p => ({ ...p, pos: { ...p.pos } }));
  const moves: MoveRecord[] = [];
  let camp: Camp = 'red';
  let skipped = 0;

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

    // 优先尝试坐标明确的记法（ICCS / 英文 / 坐标）
    const absolute = parseAbsoluteToken(token, camp);
    if (absolute) {
      const piece = pieces.find(p => p.pos.x === absolute.from.x && p.pos.y === absolute.from.y);
      const target = pieces.find(p => p.pos.x === absolute.to.x && p.pos.y === absolute.to.y);
      const typeOk = !absolute.expectType ||
        (piece ? normalizeType(piece.type) === absolute.expectType : false);
      const campOk = !!piece && piece.camp === camp;
      const legal = !!piece && isLegalMove(pieces, piece, absolute.to);
      const captureOk = absolute.capture === undefined
        ? true
        : absolute.capture ? !!target : !target;

      if (!piece || !typeOk || !campOk || !legal || !captureOk) {
        skipped++;
        continue;
      }

      pieces = pieces.filter(q => q.id !== piece.id && !(q.pos.x === absolute.to.x && q.pos.y === absolute.to.y));
      pieces.push({ ...piece, pos: { ...absolute.to } });
      moves.push({
        step: idx + 1,
        player: camp,
        pieceType: piece.type,
        from: absolute.from,
        to: absolute.to,
        notation: token
      });
      camp = camp === 'red' ? 'black' : 'red';
      continue;
    }

    // 中文记谱：枚举合法着法反推坐标
    const parsed = parseMoveToken(token);
    if (!parsed) { skipped++; continue; }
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
        step: idx + 1,
        player: camp,
        pieceType,
        from,
        to,
        notation: token
      });
    } else {
      skipped++;
    }
    camp = camp === 'red' ? 'black' : 'red';
  }

  return { moves, pieces, skipped };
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
