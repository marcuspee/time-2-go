import { useState } from 'preact/hooks';
import { defaultChecklist, uid, update } from '../store';
import type { ChecklistItem } from '../types';

const setList = (fn: (l: ChecklistItem[]) => ChecklistItem[]) =>
  update((s) => ({ ...s, checklist: fn(s.checklist) }));

function AddItem({ group }: { group: string }) {
  const [text, setText] = useState('');
  const add = (e: Event) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setList((l) => [...l, { id: uid(), group, text: t, done: false }]);
    setText('');
  };
  return (
    <form class="add" onSubmit={add}>
      <input placeholder="Add item…" value={text} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="btn" type="submit" disabled={!text.trim()}>Add</button>
    </form>
  );
}

export function Checklist({ items }: { items: ChecklistItem[] }) {
  const [editing, setEditing] = useState(false);
  const groups = [...new Set(items.map((i) => i.group))];
  const done = items.filter((i) => i.done).length;

  return (
    <section class="checklist settings">
      <div class="row-head">
        <h2>Checklist</h2>
        <div class="progress-ring">
          <div class="mini-track">
            <div class="mini-fill" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
          </div>
          <span>
            {done}/{items.length}
          </span>
          <button class="link" onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit'}</button>
        </div>
      </div>
      {groups.map((g) => (
        <div class="group" key={g}>
          <h3>{g}</h3>
          <div class="ilist">
            {items.filter((i) => i.group === g).map((i) => (
              <label class={i.done ? 'item done' : 'item'} key={i.id}>
                <input
                  type="checkbox"
                  checked={i.done}
                  onChange={() => setList((l) => l.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))}
                />
                <span>{i.text}</span>
                {editing && (
                  <button
                    class="chip danger"
                    onClick={(e) => {
                      e.preventDefault();
                      setList((l) => l.filter((x) => x.id !== i.id));
                    }}
                  >
                    Remove
                  </button>
                )}
              </label>
            ))}
          </div>
          <AddItem group={g} />
        </div>
      ))}
      {editing && (
        <div class="btn-row">
          <button class="btn" onClick={() => setList((l) => l.map((x) => ({ ...x, done: false })))}>Untick all</button>
          <button
            class="btn"
            onClick={() => confirm('Replace the checklist with the default list?') && setList(() => defaultChecklist())}
          >
            Restore default list
          </button>
        </div>
      )}
    </section>
  );
}
