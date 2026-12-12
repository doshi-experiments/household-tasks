import React, {useState} from 'react';
import {Badge, Button, PageHeader, SelectField, toast} from '@doshi-experiments/design-system/ui';
import {Notice} from './ui';
import {patch, post} from './api';
import {useAction, useOnChange, useResource} from './hooks';
import {Pending} from './pending';
import {Board} from './board';
import {PRIORITY_TONE, dueText} from './tasks';
import {celebrate} from './celebrate';
import {addedToast, doneToast} from './undo';

export const STAGES = [['idea', 'Ideas'], ['next', 'Next up'], ['doing', 'Doing'], ['done', 'Done']];
const DONE_DAYS = 14;
const projectKey = 'tasks-project-homelab';
const readProject = () => {try {return localStorage.getItem(projectKey) || '';} catch {return '';}};

const stageOf = t => t.status === 'done' ? 'done' : t.stage || 'idea';
// Done: newest first. Otherwise priority first, then the order people dragged them into.
const order = (a, b) => a.status === 'done' && b.status === 'done'
  ? (b.last_done_at || '').localeCompare(a.last_done_at || '')
  : (a.priority - b.priority) || ((a.position ?? 0) - (b.position ?? 0));

function doneText(iso) {
  if (!iso) return 'Done';
  const days = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(`${iso.slice(0, 10)}T12:00:00`)) / 864e5);
  return days <= 0 ? 'Done today' : days === 1 ? 'Done yesterday' : `Done ${days} days ago`;
}

/** Software to build, update or host. Columns are progress, not priority, and
    nothing here ever reminds anyone. */
export function HomelabPage({boot, me}) {
  const list = useResource(`tasks?kind=homelab&done_days=${DONE_DAYS}`);
  const action = useAction();
  const [project, setProject] = useState(readProject);
  const chooseProject = v => {setProject(v); try {localStorage.setItem(projectKey, v);} catch {/* private window */}};
  const projects = boot.categories.filter(c => c.area === 'homelab');
  const tasks = list.data?.tasks || [];
  const shown = project ? tasks.filter(t => t.category === project) : tasks;
  const open = tasks.filter(t => t.status === 'open');
  const count = name => open.filter(t => t.category === name).length;
  useOnChange(list.reload);

  const ops = {
    done: (t, event) => action.run(async () => {
      try {
        const r = await post(`tasks/${t.id}/complete`, {done_by:me, source:'web'});
        celebrate(event);
        doneToast(t, r.task);
      } catch (e) {
        if (e.status !== 409) throw e;
        toast(`${t.title} was already done.`, undefined, {tone:'info'});
      }
      await list.reload();
    }, `done:${t.id}`),
    move: (t, stage, position) => action.run(async () => {
      if (stage === 'done') {
        if (t.status !== 'done') {
          const r = await post(`tasks/${t.id}/complete`, {done_by:me, source:'web'});
          celebrate();
          doneToast(t, r.task);
        }
      } else if (t.status === 'done') {
        await patch(`tasks/${t.id}`, {status:'open', stage, position});
        toast(`Reopened: ${t.title}`);
      } else {
        await patch(`tasks/${t.id}`, {stage, position});
      }
      await list.reload();
    }, `move:${t.id}`),
    // the plus at the top of a column: that stage, Low, in the project being shown
    add: async (stage, title, position) => {
      try {
        const r = await post('tasks', {title, category:project || 'New projects', priority:'low', stage, position, source:'web', added_by:me});
        addedToast(r.task, project ? undefined : `In ${r.task.category}.`);
      } catch (e) {
        toast('Couldn’t add that task', e.message, {tone:'error'});
        throw e;
      }
      await list.reload();
    },
  };

  return <div className="tasks-stack">
    <PageHeader title="Homelab"
      description="Software to build, update or host. Nothing here sends reminders. Drag a card to the next column as it moves along."
      actions={<a className="ds-button" data-variant="primary" data-size="small" href="#/task/new?from=homelab">New task</a>}/>
    <div className="tasks-toolbar">
      <SelectField label="Project" layout="inline" value={project} onValueChange={chooseProject} className="tasks-period"
        options={[['', `All projects (${open.length})`], ...projects.map(c => [c.name, `${c.name} (${count(c.name)})`])]}/>
      <span className="tasks-muted tasks-toolbar-count">{open.length} open · done in the last {DONE_DAYS} days shown</span>
    </div>
    {action.error && <Notice tone="error">{action.error}</Notice>}
    {list.error && <Notice tone="error">{list.error}</Notice>}
    {list.loading && !list.data && <Pending>Loading homelab tasks…</Pending>}
    {list.data && !tasks.length && <p className="tasks-muted tasks-board-note">Nothing here yet. Add one with a plus, or tell the Telegram bot something like “idea: a dashboard that shows the backups”.</p>}
    {list.data && <Board className="tasks-board-stages" tasks={shown} columns={STAGES}
      columnOf={stageOf} order={order} onMove={ops.move} onAdd={ops.add} canAdd={stage => stage !== 'done'} placeholder="New task"
      renderCard={(t, {handle, overlay}) => <LabCard task={t} handle={handle} overlay={overlay} ops={ops} action={action}/>}/>}
  </div>;
}

function LabCard({task:t, handle, overlay, ops, action}) {
  const done = t.status === 'done';
  const stage = stageOf(t);
  return <article className={`tasks-card${done ? ' tasks-card-done' : ''}${overlay ? ' is-overlay' : ''}`}>
    <div className="tasks-card-top">
      {handle}
      <div className="tasks-card-text">
        <a className="tasks-card-title" href={`#/task/${t.id}?from=homelab`}>{t.title}</a>
        <div className="tasks-card-meta">
          <span>{t.category}</span>
          {done ? <span>{doneText(t.last_done_at)}</span> : t.eff_due && dueText(t)}
        </div>
      </div>
      {!done && <Badge tone={PRIORITY_TONE[t.priority]}>{t.priority_label}</Badge>}
    </div>
    {!overlay && !done && stage !== 'idea' && <div className="tasks-card-actions">
      <Button size="small" variant="primary" loading={action.pending === `done:${t.id}`} disabled={action.busy}
        onClick={e => {const ev = {currentTarget:e.currentTarget}; ops.done(t, ev);}}>Done</Button>
    </div>}
  </article>;
}
