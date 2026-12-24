import { MoveRecord } from './types';

/** 由节点集合构建父子索引 */
export function buildChildIndex(nodes: Record<string, MoveRecord>): Record<string, string[]> {
  const children: Record<string, string[]> = {};
  for (const id of Object.keys(nodes)) {
    const parent = nodes[id].parentId ?? '__root__';
    if (!children[parent]) children[parent] = [];
    children[parent].push(id);
  }
  return children;
}

/** 从某节点回溯到根，返回主线节点 id 序列 */
export function buildPath(nodes: Record<string, MoveRecord>, id: string | null): string[] {
  const path: string[] = [];
  let cur = id;
  const guard = new Set<string>();
  while (cur && nodes[cur] && !guard.has(cur)) {
    guard.add(cur);
    path.unshift(cur);
    cur = nodes[cur].parentId ?? null;
  }
  return path;
}

/** 主线上的着法序列 */
export function pathMoves(nodes: Record<string, MoveRecord>, path: string[]): MoveRecord[] {
  return path.map(id => nodes[id]).filter(Boolean);
}

/** 某节点的所有子分支 */
export function branchesOf(children: Record<string, string[]>, id: string | null): string[] {
  return children[id ?? '__root__'] ?? [];
}

/**
 * 记忆树的一个分支：从分叉点出发的完整着法序列。
 * 分支一直延伸到叶子，或延伸到下一个分叉点（forkId）。
 */
export interface BranchLine {
  /** 该分支包含的着法节点 id（按顺序） */
  moves: string[];
  /** 分支末端的分叉节点；没有分叉则为 null */
  forkId: string | null;
}

/** 记忆树的一个节点：根节点或分叉点 */
export interface ForkNode {
  /** 对应的着法节点，null 表示初始局面 */
  id: string | null;
  lines: BranchLine[];
}

/** 沿单线向下收集着法，直到叶子或遇到下一个分叉点 */
function growLine(children: Record<string, string[]>, start: string): BranchLine {
  const moves = [start];
  let cur = start;
  for (;;) {
    const kids = children[cur] ?? [];
    if (kids.length === 0) return { moves, forkId: null };
    if (kids.length > 1) return { moves, forkId: cur };
    cur = kids[0];
    moves.push(cur);
  }
}

/**
 * 构建记忆树：只保留根节点与分叉节点。
 * 每个节点下挂若干分支，每个分支保存该路完整的着法序列。
 */
export function buildForkNode(
  children: Record<string, string[]>,
  nodeId: string | null
): ForkNode {
  const kids = children[nodeId ?? '__root__'] ?? [];
  return { id: nodeId, lines: kids.map(kid => growLine(children, kid)) };
}

/** 所有分叉点（含根节点的 id 表示法），用于折叠控制 */
export function forkIdsOf(children: Record<string, string[]>): string[] {
  return Object.keys(children).filter(id => (children[id] ?? []).length > 1);
}

/** 从某节点向下最深的后代 id */
export function deepestDescendant(children: Record<string, string[]>, id: string | null): string | null {
  let cur = id;
  const guard = new Set<string>();
  while (cur && !guard.has(cur)) {
    guard.add(cur);
    const next = branchesOf(children, cur);
    if (next.length === 0) break;
    cur = next[0];
  }
  return cur;
}

/** 从某节点向下最长的一条后代链（用于恢复记忆点后仍能看到后续着法） */
export function longestChain(children: Record<string, string[]>, id: string | null): string[] {
  let cur = id;
  const guard = new Set<string>();
  const chain: string[] = [];
  while (cur && !guard.has(cur)) {
    guard.add(cur);
    const next = branchesOf(children, cur);
    if (next.length === 0) break;
    let best = next[0];
    let bestLen = -1;
    for (const cand of next) {
      const len = longestChain(children, cand).length;
      if (len > bestLen) { bestLen = len; best = cand; }
    }
    chain.push(best);
    cur = best;
  }
  return chain;
}

/**
 * 从某节点向下、优先包含「最新节点」的那条后代链。
 * 分叉后走新的一路时，列表会继续展示新分支而不是旧分支。
 */
export function newestChain(
  nodes: Record<string, MoveRecord>,
  children: Record<string, string[]>,
  id: string | null
): string[] {
  if (!id) {
    const rootKids = children['__root__'] ?? [];
    if (rootKids.length === 0) return [];
    const newest = newestInSubtree(nodes, children, rootKids);
    return chainTo(nodes, children, newest);
  }
  const kids = children[id] ?? [];
  if (kids.length === 0) return [];
  const newest = newestInSubtree(nodes, children, kids);
  const full = chainTo(nodes, children, newest);
  const idx = full.indexOf(id);
  return idx === -1 ? [] : full.slice(idx + 1);
}

/** 子树中 uid 最大（最新创建）的节点 */
function newestInSubtree(
  nodes: Record<string, MoveRecord>,
  children: Record<string, string[]>,
  ids: string[]
): string {
  let best = ids[0];
  let bestUid = nodes[best]?.uid ?? '';
  const stack = [...ids];
  const guard = new Set<string>();
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (guard.has(cur)) continue;
    guard.add(cur);
    const uid = nodes[cur]?.uid ?? '';
    if (uid > bestUid) { bestUid = uid; best = cur; }
    for (const kid of children[cur] ?? []) stack.push(kid);
  }
  return best;
}

/** 从根到指定节点的链 */
function chainTo(
  nodes: Record<string, MoveRecord>,
  children: Record<string, string[]>,
  id: string
): string[] {
  return buildPath(nodes, id);
}

/** 统计树中节点总数 */
export function countNodes(nodes: Record<string, MoveRecord>): number {
  return Object.keys(nodes).length;
}

/**
 * 找出位于给定着法节点「严格祖先链」上最深的一个记忆节点 id。
 * 用于确定新记忆节点的父节点：回到某记忆点后继续走棋即形成分叉。
 */
export function ancestorCheckpointId(
  checkpoints: { id: string; nodeId?: string | null }[],
  nodes: Record<string, MoveRecord>,
  nodeId: string | null
): string | null {
  if (!nodeId) return null;
  const path = buildPath(nodes, nodeId);
  // 去掉自身，只保留严格祖先
  const ancestors = path.slice(0, -1);
  const indexOf = new Map(ancestors.map((id, i) => [id, i]));
  let best: string | null = null;
  let bestIndex = -1;
  for (const cp of checkpoints) {
    if (!cp.nodeId) continue;
    const idx = indexOf.get(cp.nodeId);
    if (idx === undefined) continue;
    if (idx > bestIndex) {
      bestIndex = idx;
      best = cp.id;
    }
  }
  return best;
}

/** 记忆点对应棋谱（从开局到该点的着法节点 id 序列）的键 */
function keyOfPath(path: string[]): string {
  return path.join('/');
}

/** 每个记忆点的棋谱路径 */
function pathsOf(
  checkpoints: { id: string; nodeId?: string | null }[],
  nodes: Record<string, MoveRecord>
): Map<string, string[]> {
  const paths = new Map<string, string[]>();
  for (const cp of checkpoints) {
    paths.set(cp.id, cp.nodeId && nodes[cp.nodeId] ? buildPath(nodes, cp.nodeId) : []);
  }
  return paths;
}

/** 同一棋谱只保留最早记录的一个 */
function uniqueByKey(
  checkpoints: { id: string; createdAt?: string }[],
  paths: Map<string, string[]>
): { byKey: Map<string, string>; active: string[] } {
  const byKey = new Map<string, string>();
  const sorted = [...checkpoints].sort((a, b) => {
    const d = paths.get(a.id)!.length - paths.get(b.id)!.length;
    if (d !== 0) return d;
    return (a.createdAt ?? '').localeCompare(b.createdAt ?? '');
  });
  const active: string[] = [];
  for (const cp of sorted) {
    const key = keyOfPath(paths.get(cp.id)!);
    if (byKey.has(key)) continue;
    byKey.set(key, cp.id);
    active.push(cp.id);
  }
  return { byKey, active };
}

/** 取「最长严格前缀」对应的记忆点，即上一层延续点 */
function prevOf(path: string[], selfId: string, byKey: Map<string, string>): string | null {
  for (let len = path.length - 1; len >= 0; len--) {
    const pid = byKey.get(keyOfPath(path.slice(0, len)));
    if (pid && pid !== selfId) return pid;
  }
  return null;
}

/**
 * 计算记忆节点的父子关系。
 *
 * 语义：每个记忆点保存「从开局到该点的完整棋谱」，父子关系表示后者是前者的延续，
 * 即父节点的棋谱必须是子节点棋谱的「严格前缀」。结果与记录先后顺序无关。
 */
export function computeCheckpointParents(
  checkpoints: { id: string; nodeId?: string | null; createdAt?: string }[],
  nodes: Record<string, MoveRecord>
): Record<string, string | null> {
  const paths = pathsOf(checkpoints, nodes);
  const { byKey } = uniqueByKey(checkpoints, paths);
  const parents: Record<string, string | null> = {};
  for (const cp of checkpoints) {
    parents[cp.id] = prevOf(paths.get(cp.id)!, cp.id, byKey);
  }
  return parents;
}
