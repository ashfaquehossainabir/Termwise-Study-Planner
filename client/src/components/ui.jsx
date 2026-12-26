import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowLeft, Check, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react';

export const COLORS = ['blue', 'orange', 'aqua', 'yellow', 'magenta', 'green', 'violet', 'red'];
export const colorVar = (subject) => ({ '--subject': subject ? `var(--c-${subject.color})` : 'var(--c-none)' });

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 20 20" width="24" height="24" aria-hidden="true">
        <rect x="1" y="2" width="5" height="10" rx="1.5" fill="currentColor" />
        <rect x="7.5" y="7" width="5" height="11" rx="1.5" fill="var(--logo-accent, var(--primary))" />
        <rect x="14" y="2" width="5" height="7" rx="1.5" fill="currentColor" />
      </svg>
      <span className="logo-word">Termwise</span>
    </span>
  );
}

// The logo as a solid object: three study blocks drop into a glossy badge.
function Preloader({ still }) {
  return (
    <div className={`preloader ${still ? 'still' : ''}`} role="status" aria-label={still ? 'Termwise' : 'Loading Termwise'}>
      <div className="pre-stage" aria-hidden="true">
        <div className="pre-tile"><i /><i /><i /></div>
        <div className="pre-shadow" />
      </div>
      <span className="pre-word" aria-hidden="true">Termwise</span>
      <div className="pre-track" aria-hidden="true"><i /></div>
    </div>
  );
}

export function Splash({ failed, onRetry }) {
  return (
    <div className="splash">
      <Preloader still={failed} />
      {failed && (
        <>
          <p>The server is not responding. Make sure it is running, then try again.</p>
          <button type="button" className="button primary" onClick={() => onRetry()}>Try again</button>
        </>
      )}
    </div>
  );
}

export function Modal({ title, size = '', onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  // A layout effect closes the dialog while it is still on the page, so focus goes back
  // to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    // React's autoFocus runs before the dialog is open, so the first field is marked instead.
    dialog.querySelector('[data-autofocus]')?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={`modal ${size}`} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }} onClose={() => ref.current && !ref.current.open && onClose()}>
      <header className="modal-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </header>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}

// Labels one control and ties its hint or error to it.
export function Field({ label, hint, error, className = '', children }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className="field-note">{note}</p>}
    </div>
  );
}

export function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export function FormMessage({ children }) {
  return children ? <p className="form-message" role="alert">{children}</p> : null;
}

export function FormActions({ busy, label, cancel = 'Cancel', onCancel, onDelete }) {
  return (
    <div className="modal-actions">
      {onDelete && <button type="button" className="button quiet-danger push" onClick={onDelete}><Trash2 size={16} /> Delete</button>}
      <button type="button" className="button" onClick={onCancel}>{cancel}</button>
      <button type="submit" className="button primary" disabled={busy}>{busy ? 'Saving…' : label}</button>
    </div>
  );
}

export function SubjectSelect({ subjects, value, onChange, none = 'No subject', ...props }) {
  return (
    <select {...props} value={value ?? ''} onChange={(event) => onChange(event.target.value || null)}>
      {none && <option value="">{none}</option>}
      {!none && !value && <option value="" disabled>Choose a subject</option>}
      {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
    </select>
  );
}

export function SubjectTag({ subject }) {
  if (!subject) return null;
  return <span className="subject-tag" style={colorVar(subject)}><i />{subject.name}</span>;
}

export function Tick({ checked, onChange, label, size = '' }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} className={`tick ${size}`} onClick={(event) => { event.stopPropagation(); onChange(!checked); }}>
      <Check size={14} strokeWidth={3.5} />
    </button>
  );
}

export function Progress({ value, label, style }) {
  const percent = Math.round(Math.min(1, Math.max(0, value || 0)) * 100);
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} style={style}>
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}

// A circular progress meter with room for a number in the middle.
export function Ring({ value, label, size = 56, stroke = 6, children }) {
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const share = Math.min(1, Math.max(0, value || 0));
  return (
    <div className="ring" role="progressbar" aria-label={label} aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} className="ring-track" />
        {share > 0 && <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} className="ring-fill" strokeDasharray={length} strokeDashoffset={length * (1 - share)} />}
      </svg>
      <div>{children}</div>
    </div>
  );
}

export const NavItem = ({ to, label, icon: Icon, badge = 0, onClick }) => (
  <NavLink to={to} end={to === '/'} onClick={onClick} className="nav-item" title={label}><Icon size={20} /><span>{label}</span>{badge > 0 && <i className="badge">{badge > 99 ? '99+' : badge}</i>}</NavLink>
);

export const BackLink = ({ to, children }) => <Link to={to} className="back-link"><ArrowLeft size={17} /> {children}</Link>;

export function Countdown({ days, size = '' }) {
  return <span className={`countdown ${size}`}>{days === 0 ? 'Today' : <><b>{days}</b>{days === 1 ? 'day' : 'days'}</>}</span>;
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>{option.label}</button>
      ))}
    </div>
  );
}

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="empty">
      {Icon && <Icon size={26} strokeWidth={1.75} />}
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

// Shows a loading or failed state for a page's queries, then the content.
export function Ready({ queries, children }) {
  const failed = queries.find((query) => query.isError && !query.data);
  if (failed) {
    return (
      <Empty title="This page could not load" action={<button type="button" className="button" onClick={() => queries.forEach((query) => query.isError && query.refetch())}>Try again</button>}>
        {failed.error.message}
      </Empty>
    );
  }
  if (queries.some((query) => query.isPending)) {
    return <div className="skeletons" role="status" aria-label="Loading"><span /><span /><span /></div>;
  }
  return children();
}

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase();

export function Avatar({ user, size = '' }) {
  return <span className={`avatar ${size}`}>{user.avatar ? <img src={user.avatar} alt="" /> : initials(user.name)}</span>;
}

export function PageHead({ title, sub, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

// An editable list of small steps, used for subtasks and exam topics. The last row is always
// empty and becomes a real item with its first letter, so nothing typed is lost on save.
export function ChecklistEditor({ items, onChange, placeholder, label }) {
  const list = useRef(null);
  const edit = (index, patch) =>
    onChange(index === items.length ? [...items, { title: '', done: false, ...patch }] : items.map((item, at) => (at === index ? { ...item, ...patch } : item)));
  const next = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    [...list.current.querySelectorAll('input')].at(-1).focus();
  };
  return (
    <fieldset className="checklist-editor" ref={list}>
      <legend>{label}</legend>
      {[...items, null].map((item, index) => (
        <div key={item?.id ?? `row-${index}`} className="checklist-row">
          {item ? <Tick size="small" checked={item.done} label={`Done: ${item.title}`} onChange={(done) => edit(index, { done })} /> : <Plus size={20} className="muted" />}
          <input value={item?.title ?? ''} placeholder={item ? '' : placeholder} aria-label={item ? `Item ${index + 1}` : placeholder} maxLength={200} onKeyDown={next} onChange={(event) => edit(index, { title: event.target.value })} />
          {item && <button type="button" className="icon-button" aria-label={`Remove ${item.title}`} onClick={() => onChange(items.filter((_, at) => at !== index))}><X size={16} /></button>}
        </div>
      ))}
    </fieldset>
  );
}
