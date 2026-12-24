import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { Modal } from '../components/ui.jsx';

const FeedbackContext = createContext(null);
export const useFeedback = () => useContext(FeedbackContext);

// Short messages at the edge of the screen, and "are you sure?" questions.
export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [question, setQuestion] = useState(null);
  const nextId = useRef(0);
  const list = useRef(null);

  // A popover sits above open dialogs. Showing it again puts it on top of the newest one.
  useEffect(() => {
    if (!list.current?.showPopover) return;
    if (list.current.matches(':popover-open')) list.current.hidePopover();
    if (toasts.length) list.current.showPopover();
  }, [toasts]);

  const dismiss = useCallback((id) => setToasts((items) => items.filter((item) => item.id !== id)), []);
  const toast = useCallback(
    (text, { error = false, action } = {}) => {
      const id = (nextId.current += 1);
      setToasts((items) => [...items.slice(-2), { id, text, error, action }]);
      if (!action) setTimeout(() => dismiss(id), error ? 7000 : 4000);
    },
    [dismiss],
  );
  const confirm = useCallback((options) => new Promise((resolve) => setQuestion({ ...options, resolve })), []);
  const answer = (value) => {
    question.resolve(value);
    setQuestion(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);
  return (
    <FeedbackContext value={value}>
      {children}
      {question && (
        <Modal title={question.title} size="small" onClose={() => answer(false)}>
          <p className="muted">{question.text}</p>
          <div className="modal-actions">
            <button type="button" className="button" onClick={() => answer(false)}>Cancel</button>
            <button type="button" className="button danger" onClick={() => answer(true)}>{question.action}</button>
          </div>
        </Modal>
      )}
      <div ref={list} popover="manual" className="toasts" role="status" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className="toast">
            {item.error ? <CircleAlert className="toast-error" size={18} /> : <CircleCheck className="toast-ok" size={18} />}
            <span>{item.text}</span>
            {item.action && (
              <button type="button" className="toast-action" onClick={() => { dismiss(item.id); item.action.run(); }}>{item.action.label}</button>
            )}
            <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismiss(item.id)}><X size={16} /></button>
          </div>
        ))}
      </div>
    </FeedbackContext>
  );
}
