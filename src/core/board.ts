import { Piece, Pos, Camp } from './types';

const INITIAL_PIECES: Omit<Piece, 'id'>[] = [
  // 红方
  { type: '帅', camp: 'red', pos: {x:4,y:9} },
  { type: '仕', camp: 'red', pos: {x:3,y:9} },
  { type: '仕', camp: 'red', pos: {x:5,y:9} },
  { type: '相', camp: 'red', pos: {x:2,y:9} },
  { type: '相', camp: 'red', pos: {x:6,y:9} },
  { type: '马', camp: 'red', pos: {x:1,y:9} },
  { type: '马', camp: 'red', pos: {x:7,y:9} },
  { type: '车', camp: 'red', pos: {x:0,y:9} },
  { type: '车', camp: 'red', pos: {x:8,y:9} },
  { type: '炮', camp: 'red', pos: {x:1,y:7} },
  { type: '炮', camp: 'red', pos: {x:7,y:7} },
  { type: '兵', camp: 'red', pos: {x:0,y:6} },
  { type: '兵', camp: 'red', pos: {x:2,y:6} },
  { type: '兵', camp: 'red', pos: {x:4,y:6} },
  { type: '兵', camp: 'red', pos: {x:6,y:6} },
  { type: '兵', camp: 'red', pos: {x:8,y:6} },
  // 黑方
  { type: '将', camp: 'black', pos: {x:4,y:0} },
  { type: '士', camp: 'black', pos: {x:3,y:0} },
  { type: '士', camp: 'black', pos: {x:5,y:0} },
  { type: '象', camp: 'black', pos: {x:2,y:0} },
  { type: '象', camp: 'black', pos: {x:6,y:0} },
  { type: '马', camp: 'black', pos: {x:1,y:0} },
  { type: '马', camp: 'black', pos: {x:7,y:0} },
  { type: '车', camp: 'black', pos: {x:0,y:0} },
  { type: '车', camp: 'black', pos: {x:8,y:0} },
  { type: '炮', camp: 'black', pos: {x:1,y:2} },
  { type: '炮', camp: 'black', pos: {x:7,y:2} },
  { type: '卒', camp: 'black', pos: {x:0,y:3} },
  { type: '卒', camp: 'black', pos: {x:2,y:3} },
  { type: '卒', camp: 'black', pos: {x:4,y:3} },
  { type: '卒', camp: 'black', pos: {x:6,y:3} },
  { type: '卒', camp: 'black', pos: {x:8,y:3} },
];

export function createInitialPieces(): Piece[] {
  return INITIAL_PIECES.map((p, i) => ({ ...p, id: `${p.camp}-${p.type}-${i}` }));
}

export function getPieceAt(pieces: Piece[], pos: Pos) {
  return pieces.find(p => p.pos.x === pos.x && p.pos.y === pos.y);
}

export function movePiece(pieces: Piece[], from: Pos, to: Pos): Piece[] {
  const piece = getPieceAt(pieces, from);
  if (!piece) return pieces;
  const newPieces = pieces.filter(p => p !== piece);
  const captured = getPieceAt(newPieces, to);
  const updated = captured ? newPieces : [...newPieces, { ...piece, pos: to }];
  return updated;
}
