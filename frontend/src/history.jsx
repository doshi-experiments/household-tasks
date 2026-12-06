import React from 'react';
import {PageHeader, Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@doshi-experiments/design-system/ui';
import {EmptyState, Notice} from './ui';
import {useResource} from './hooks';
import {Pending} from './pending';

export function History() {
  const h = useResource('history?limit=200');
  return <div className="tasks-stack">
    <PageHeader title="History" description="What was done or skipped, by whom and from where."/>
    {h.error && <Notice tone="error">{h.error}</Notice>}
    {h.loading && !h.data && <Pending>Loading…</Pending>}
    {h.data && (!h.data.completions.length ? <EmptyState title="Nothing done yet"/> : <Table aria-label="History">
      <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Task</TableHead><TableHead>What</TableHead><TableHead>Who</TableHead><TableHead>Via</TableHead></TableRow></TableHeader>
      <TableBody>{h.data.completions.map(c => <TableRow key={c.id}>
        <TableCell className="tasks-nowrap">{c.done_at.slice(0, 16).replace('T', ' ')}</TableCell>
        <TableCell><a href={`#/task/${c.task_id}`}>{c.title}</a></TableCell>
        <TableCell>{c.kind === 'done' ? 'Done' : 'Skipped'}{c.nominal_due ? ` (due ${c.nominal_due})` : ''}</TableCell>
        <TableCell>{c.done_by || '—'}</TableCell><TableCell>{c.source}</TableCell></TableRow>)}</TableBody>
    </Table>)}
  </div>;
}
