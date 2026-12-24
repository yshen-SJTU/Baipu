export type Camp = 'red' | 'black';
export type PieceType = '将'|'帅'|'士'|'仕'|'象'|'相'|'马'|'车'|'炮'|'卒'|'兵';

export interface Pos {
  x: number; // 0-8
  y: number; // 0-9
}

export interface Piece {
  id: string;
  type: PieceType;
  camp: Camp;
  pos: Pos;
}

export interface MoveRecord {
  step: number;
  player: Camp;
  pieceType: PieceType;
  from: Pos;
  to: Pos;
  notation: string;
  /** 该步是否构成将军 */
  check?: boolean;
  /** 树形结构中的父节点 id，null 表示起始局面 */
  parentId?: string | null;
  /** 唯一 id */
  uid?: string;
}

/** 着法树：一个节点代表一手棋，含多个分支 */
export interface MoveTree {
  nodes: Record<string, MoveRecord>;
  /** 当前主线（从起始到当前节点的节点 id 序列） */
  mainLine: string[];
  /** 当前所在节点 id */
  currentId: string | null;
}

export interface GameState {
  pieces: Piece[];
  moves: MoveRecord[];
  currentStep: number;
  currentPlayer: Camp;
}

/** 节点记忆：记录某一时刻的完整棋局状态，可随时恢复；记忆点之间以树形组织 */
export interface Checkpoint {
  id: string;
  /** 父记忆节点 id，null 表示根节点 */
  parentId?: string | null;
  /** 记录时的手数 */
  step: number;
  /** 记录时的回合数 */
  round: number;
  /** 备注 */
  label: string;
  /** 该点记谱 */
  notation: string;
  createdAt: string;
  /** 局面快照 */
  position: Piece[];
  /** 截至该点的着法 */
  moves: MoveRecord[];
  /** 对应的着法树节点 id */
  nodeId?: string | null;
  /** 是否为自动生成（分叉时保存旧分支） */
  auto?: boolean;
  /**
   * 自动生成的类型：
   * - save：离开未记录的局面时临时兜底，回到该局面即自动移除
   * - fork：分叉点本身
   * - line：被放弃的旧路线末端
   */
  autoKind?: 'save' | 'fork' | 'line';
}
