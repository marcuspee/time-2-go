import { useState } from 'preact/hooks';
import {
  freeGroupName, groupsOf, moveGroup, moveItem, renameGroup, renameItem,
} from '../logic/checklist';
import { defaultChecklist, uid, update } from '../store';
import type { ChecklistItem } from '../types';
import { DraftInput } from './DraftInput';

const setList = (fn: (l: ChecklistItem[]) => ChecklistItem[]) =>
  update((s) => ({ ...s, checklist: fn(s.checklist) }));

function Chevron({ up }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d={up ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'}
        fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round"
      />
    </svg>
  );
}

function Move({ label, up, disabled, onClick }: { label: string; up?: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      class="iconbtn" type="button" aria-label={label} title={label} disabled={disabled}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
    >
      <Chevron up={up} />
    </button>
  );
}

/** Group heading. While editing it is a text field that saves when you leave it. */
function GroupName({ group, first, last }: { group: string; first: boolean; last: boolean }) {
  const [draft, setDraft] = useState(group);
  const save = () => setList((l) => renameGroup(l, group, draft));
  return (
    <div class="group-head">
      <input
        class="group-input"
        type="text"
        aria-label="Group name"
        value={draft}
        onInput={(e) => setDraft(e.currentTarget.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <Move label={`Move ${group} up`} up disabled={first} onClick={() => setList((l) => moveGroup(l, group, -1))} />
      <Move label={`Move ${group} down`} disabled={last} onClick={() => setList((l) => moveGroup(l, group, 1))} />
    </div>
  );
}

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
  const groups = groupsOf(items);
  const done = items.filter((i) => i.done).length;

  const addGroup = () => {
    const group = freeGroupName(items);
    setList((l) => [...l, { id: uid(), group, text: 'New item', done: false }]);
  };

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

      {editing && <p class="note">Rename anything by typing in it. Use the arrows to reorder.</p>}

      {groups.map((g, gi) => {
        const mine = items.filter((i) => i.group === g);
        return (
          <div class="group" key={g}>
            {editing ? <GroupName group={g} first={gi === 0} last={gi === groups.length - 1} /> : <h3>{g}</h3>}
            <div class="ilist">
              {mine.map((i, n) =>
                editing ? (
                  <div class="item editing" key={i.id}>
                    <Move label="Move up" up disabled={n === 0} onClick={() => setList((l) => moveItem(l, i.id, -1))} />
                    <Move label="Move down" disabled={n === mine.length - 1} onClick={() => setList((l) => moveItem(l, i.id, 1))} />
                    <DraftInput
                      type="text"
                      value={i.text}
                      onCommit={(text) => setList((l) => renameItem(l, i.id, text))}
                    />
                    <button
                      class="iconbtn danger" type="button" aria-label={`Remove ${i.text}`} title="Remove"
                      onClick={() => setList((l) => l.filter((x) => x.id !== i.id))}
                    >
                      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                        <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <label class={i.done ? 'item done' : 'item'} key={i.id}>
                    <input
                      type="checkbox"
                      checked={i.done}
                      onChange={() => setList((l) => l.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))}
                    />
                    <span>{i.text}</span>
                  </label>
                ),
              )}
            </div>
            <AddItem group={g} />
          </div>
        );
      })}

      {editing && (
        <>
          <button class="btn wide" onClick={addGroup}>+ Add group</button>
          <div class="btn-row">
            <button class="btn" onClick={() => setList((l) => l.map((x) => ({ ...x, done: false })))}>Untick all</button>
            <button
              class="btn"
              onClick={() => confirm('Replace the checklist with the default list?') && setList(() => defaultChecklist())}
            >
              Restore default list
            </button>
          </div>
        </>
      )}
    </section>
  );
}
