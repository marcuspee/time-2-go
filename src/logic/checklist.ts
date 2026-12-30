import type { ChecklistItem } from '../types';

/** Group names, in the order their first item appears in the list. */
export function groupsOf(items: ChecklistItem[]): string[] {
  return [...new Set(items.map((i) => i.group))];
}

/** Move one item up (-1) or down (+1) among the items of its own group. */
export function moveItem(items: ChecklistItem[], id: string, dir: -1 | 1): ChecklistItem[] {
  const item = items.find((i) => i.id === id);
  if (!item) return items;

  // Positions, in list order, of every item sharing this group.
  const peers = items.reduce<number[]>((acc, x, at) => (x.group === item.group ? [...acc, at] : acc), []);
  const seat = peers.indexOf(items.indexOf(item));
  const target = seat + dir;
  if (target < 0 || target >= peers.length) return items;

  const next = [...items];
  [next[peers[seat]], next[peers[target]]] = [next[peers[target]], next[peers[seat]]];
  return next;
}

/** Move a whole group up (-1) or down (+1), keeping the order of its items. */
export function moveGroup(items: ChecklistItem[], group: string, dir: -1 | 1): ChecklistItem[] {
  const groups = groupsOf(items);
  const seat = groups.indexOf(group);
  const target = seat + dir;
  if (seat < 0 || target < 0 || target >= groups.length) return items;

  const order = [...groups];
  [order[seat], order[target]] = [order[target], order[seat]];
  return order.flatMap((g) => items.filter((i) => i.group === g));
}

/** Rename a group, carrying every item in it across. Blank names are ignored. */
export function renameGroup(items: ChecklistItem[], from: string, to: string): ChecklistItem[] {
  const name = to.trim();
  if (!name || name === from) return items;
  return items.map((i) => (i.group === from ? { ...i, group: name } : i));
}

/** Rename one item. Blank text is ignored, so a cleared field reverts on blur. */
export function renameItem(items: ChecklistItem[], id: string, text: string): ChecklistItem[] {
  if (!text.trim()) return items;
  return items.map((i) => (i.id === id ? { ...i, text } : i));
}

/** A name not already in use, e.g. "New group", then "New group 2". */
export function freeGroupName(items: ChecklistItem[], base = 'New group'): string {
  const taken = new Set(groupsOf(items));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base} ${n}`)) return `${base} ${n}`;
}
