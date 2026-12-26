import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, LoaderCircle, NotebookPen, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAddNote, useNotes, useRemove, useSubjects } from '../lib/data.js';
import { dayOf, relativeDay, useNow } from '../lib/dates.js';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { colorVar, Empty, PageHead, Ready, SubjectSelect, SubjectTag } from '../components/ui.jsx';

const NOTES = ['data', 'notes', null];

export default function Notes() {
  const { today } = useNow();
  const notes = useNotes();
  const subjects = useSubjects();
  const addNote = useAddNote();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState(null);
  const chosen = notes.items.find((note) => note.id === params.get('note'));
  const words = search.trim().toLowerCase();
  const shown = notes.items
    .filter((note) => (!subject || note.subject === subject) && `${note.title} ${note.body}`.toLowerCase().includes(words))
    .sort((a, b) => b.pinned - a.pinned || b.updatedAt.localeCompare(a.updatedAt));
  const add = () => addNote({ subject });

  return (
    <div className={`notes-page ${chosen ? 'has-note' : ''}`}>
      <PageHead title="Notes" sub="Class notes and ideas, saved while you type">
        <button type="button" className="button primary in-new" onClick={add}><Plus size={18} /> New note</button>
      </PageHead>
      <Ready queries={[notes, subjects]}>
        {() => (notes.items.length ? (
          <div className="notes">
            <section className="note-list" aria-label="All notes">
              <label className="search"><Search size={17} /><input type="search" placeholder="Search notes" aria-label="Search notes" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
              <SubjectSelect aria-label="Filter by subject" none="All subjects" subjects={subjects.items} value={subject} onChange={setSubject} />
              <ul>
                {shown.map((note) => (
                  <li key={note.id}>
                    <button type="button" className={`note-item ${note === chosen ? 'chosen' : ''}`} aria-current={note === chosen ? 'true' : undefined} style={colorVar(subjects.byId.get(note.subject))} onClick={() => setParams({ note: note.id })}>
                      <strong>{note.title || 'Untitled note'}{note.pinned && <Pin size={14} aria-label="Pinned" />}</strong>
                      <span>{note.body.trim().slice(0, 140) || 'Nothing written yet'}</span>
                      <small><SubjectTag subject={subjects.byId.get(note.subject)} />{relativeDay(dayOf(new Date(note.updatedAt)), today)}</small>
                    </button>
                  </li>
                ))}
              </ul>
              {!shown.length && <Empty icon={Search} title="No notes match">Try another subject or search word.</Empty>}
            </section>
            {chosen ? <NoteEditor key={chosen.id} note={chosen} subjects={subjects.items} onClose={() => setParams({})} /> : (
              <section className="card note-none"><Empty icon={NotebookPen} title="Choose a note to read or edit it" /></section>
            )}
          </div>
        ) : (
          <section className="card">
            <Empty icon={NotebookPen} title="No notes yet" action={<button type="button" className="button primary" onClick={add}><Plus size={18} /> New note</button>}>Keep what you learn next to the subject it belongs to.</Empty>
          </section>
        ))}
      </Ready>
    </div>
  );
}

const STATUS = { saved: 'Saved', waiting: 'Saving…', failed: 'Not saved' };

function NoteEditor({ note, subjects, onClose }) {
  const client = useQueryClient();
  const remove = useRemove('notes');
  const { confirm, toast } = useFeedback();
  const [exporting, setExporting] = useState(false);
  const [values, setValues] = useState({ title: note.title, body: note.body, subject: note.subject, pinned: note.pinned });
  const [status, setStatus] = useState('saved');
  const unsaved = useRef(null); // The newest text that has not been sent yet.
  const sending = useRef(Promise.resolve());
  const timer = useRef(0);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const body = unsaved.current;
    if (!body) return;
    unsaved.current = null;
    // The list shows the change at once. Saves run one after another, so an older text
    // can never arrive last.
    client.setQueryData(NOTES, (items) => items?.map((item) => (item.id === note.id ? { ...item, ...body, updatedAt: new Date().toISOString() } : item)));
    sending.current = sending.current.then(() => api(`/notes/${note.id}`, { method: 'PUT', body, keepalive: true })).then(
      () => unsaved.current || setStatus('saved'),
      () => {
        unsaved.current ??= body;
        setStatus('failed');
      },
    );
  }, [client, note.id]);

  useEffect(() => {
    const leave = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', leave);
    return () => {
      document.removeEventListener('visibilitychange', leave);
      flush();
    };
  }, [flush]);

  const change = (patch) => {
    const next = { ...values, ...patch };
    setValues(next);
    unsaved.current = next;
    setStatus('waiting');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  };
  const download = async () => {
    setExporting(true);
    try {
      const { downloadNotePdf } = await import('../lib/notePdf.js');
      await downloadNotePdf({ ...values, subject: subjects.find((item) => item.id === values.subject), updatedAt: note.updatedAt });
      toast('PDF downloaded.');
    } catch (error) {
      toast(error.message || 'Could not create the PDF.', { error: true });
    } finally {
      setExporting(false);
    }
  };
  const erase = async () => {
    if (!(await confirm({ title: 'Delete this note?', text: 'It cannot be brought back.', action: 'Delete note' }))) return;
    clearTimeout(timer.current);
    unsaved.current = null;
    await sending.current;
    await remove.mutateAsync(note.id);
    onClose();
  };

  return (
    <section className="card note-editor" aria-label="Note">
      <div className="note-tools">
        <button type="button" className="icon-button note-back" aria-label="Back to all notes" onClick={onClose}><ArrowLeft size={20} /></button>
        <SubjectSelect aria-label="Subject" subjects={subjects} value={values.subject} onChange={(subject) => change({ subject })} />
        <span className={`note-status ${status}`} role="status">{STATUS[status]}{status === 'failed' && <button type="button" className="text-button" onClick={() => { setStatus('waiting'); flush(); }}>Try again</button>}</span>
        <button type="button" className="button small note-download" aria-label="Download PDF" disabled={exporting} onClick={download}>
          {exporting ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
          <span>{exporting ? 'Preparing…' : 'Download PDF'}</span>
        </button>
        <button type="button" className={`icon-button ${values.pinned ? 'on' : ''}`} aria-pressed={values.pinned} aria-label="Pin to the top" title="Pin to the top" onClick={() => change({ pinned: !values.pinned })}><Pin size={18} /></button>
        <button type="button" className="icon-button" aria-label="Delete note" title="Delete note" onClick={erase}><Trash2 size={18} /></button>
      </div>
      <input className="note-title" aria-label="Title" placeholder="Title" maxLength={160} value={values.title} autoFocus={!note.title && !note.body} onChange={(event) => change({ title: event.target.value })} />
      <textarea className="note-body" aria-label="Note text" placeholder="Start writing" maxLength={20000} value={values.body} onChange={(event) => change({ body: event.target.value })} />
    </section>
  );
}
