import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../services/api.js';
import { ACCEPT, fileProblem, formatSize, prepareForUpload } from '../../utils/files.js';
import { recordingToWav } from '../../utils/wav.js';
import { Alert, Button, Card, EmptyState, Loading } from '../../components/ui.jsx';

const badge = { processing: 'bg-amber-400/15 text-amber-200', processed: 'bg-emerald-400/15 text-emerald-200', failed: 'bg-red-400/15 text-red-200' };

export default function Library() {
  const { memorial } = useOutletContext();
  const owner = memorial.role === 'owner';
  const [sources, setSources] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [progress, setProgress] = useState(null);

  const load = useCallback(
    () => api.get(`/memorials/${memorial.id}/sources`).then((d) => setSources(d.sources)).catch((e) => setError(e.message)),
    [memorial.id],
  );
  useEffect(() => { load(); }, [load]);

  // Ask for the status again while anything is still processing.
  const processing = sources?.some((s) => s.status === 'processing');
  useEffect(() => {
    if (!processing) return undefined;
    const timer = setInterval(load, 1500);
    return () => clearInterval(timer);
  }, [processing, load]);

  async function run(action) {
    setError('');
    setNotice('');
    try {
      await action();
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function upload(event) {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    const problem = fileProblem(file);
    if (problem) setError(problem);
    else {
      await run(async () => {
        setProgress(0);
        const ready = await prepareForUpload(file, recordingToWav);
        await api.upload(memorial.id, ready, setProgress);
        setNotice(`${file.name} uploaded.`);
      });
      setProgress(null);
    }
    input.value = '';
  }

  return (
    <div className="space-y-4">
      {owner && (
        <Card>
          <label className="block font-medium text-violet-50">
            Upload a memory
            <input type="file" accept={ACCEPT} onChange={upload} disabled={progress !== null || !memorial.permissions.data}
              className="mt-2 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-violet-600 file:px-4 file:py-2 file:text-white" />
          </label>
          <p className="mt-2 text-xs text-violet-200/60">
            TXT up to 1 MB, PDF up to 5 MB. Recordings (WAV, MP3, M4A, AAC and similar) are converted in your browser; up to about 5 minutes each. Audio needs the voice permission and an AI key to transcribe.
          </p>
          {!memorial.permissions.data && <p className="mt-2 text-sm text-red-300">Data permission is revoked. Grant it in Settings.</p>}
          {progress !== null && <progress className="mt-3 w-full" max="100" value={progress}>{progress}%</progress>}
        </Card>
      )}
      <Alert>{error}</Alert>
      <Alert tone="success">{notice}</Alert>
      {!sources && !error && <Loading />}
      {sources?.length === 0 && <EmptyState title="No memory files yet">Uploaded stories will appear here.</EmptyState>}
      {sources?.map((s) => (
        <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 !p-4">
          <div className="min-w-0">
            <p className="break-all font-medium">{s.name}</p>
            <p className="text-xs text-violet-200/60">{formatSize(s.size)}{s.status === 'processed' ? ` · ${s.chunkCount} passage(s)` : ''}</p>
            {s.error && <p className="text-xs text-red-300">{s.error}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs ${badge[s.status]}`}>{s.status}</span>
            {owner && (
              <>
                {s.status !== 'processing' && (
                  <Button variant="secondary" onClick={() => run(() => api.post(`/sources/${s.id}/process`))}>
                    {s.status === 'failed' ? 'Retry' : 'Reprocess'}
                  </Button>
                )}
                <Button variant="secondary" onClick={() => run(() => api.download(`/sources/${s.id}/file`, s.name))}>Download</Button>
                <Button variant="danger" onClick={() => window.confirm(`Delete ${s.name}? Answers that used it are removed too.`) && run(() => api.del(`/sources/${s.id}`))}>
                  Delete
                </Button>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}