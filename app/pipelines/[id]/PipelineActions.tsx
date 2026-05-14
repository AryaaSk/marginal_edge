'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function DuplicateButton({ pipelineId }: { pipelineId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function duplicate() {
    setBusy(true);
    const r = await fetch(`/api/pipelines/${pipelineId}/duplicate`, { method: 'POST' });
    setBusy(false);
    if (!r.ok) return;
    const { pipeline } = await r.json();
    router.push(`/pipelines/${pipeline.id}/event`);
  }
  return (
    <button className="btn" onClick={duplicate} disabled={busy}>
      {busy ? 'Duplicating…' : 'Duplicate'}
    </button>
  );
}

export function DeleteButton({ pipelineId }: { pipelineId: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  async function del() {
    setBusy(true);
    await fetch(`/api/pipelines/${pipelineId}`, { method: 'DELETE' });
    router.push('/');
  }
  if (!confirm) {
    return (
      <button className="btn btn-danger" onClick={() => setConfirm(true)}>
        Delete
      </button>
    );
  }
  return (
    <span className="inline-flex gap-2">
      <button className="btn btn-danger" onClick={del} disabled={busy}>
        {busy ? 'Deleting…' : 'Confirm delete'}
      </button>
      <button className="btn" onClick={() => setConfirm(false)}>
        Cancel
      </button>
    </span>
  );
}
