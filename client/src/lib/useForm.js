import { useState } from 'react';

// Holds form values and shows the server's message beside the field it is about.
export function useForm(initial, onSubmit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (patch) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in patch))));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    setMessage('');
    try {
      await onSubmit(values);
    } catch (error) {
      const fields = error.fields ?? {};
      setErrors(fields);
      // Errors on fields this form does not show still need to be seen.
      if (!Object.keys(fields).some((key) => key in values)) setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  const bind = (name) => ({ value: values[name] ?? '', onChange: (event) => set({ [name]: event.target.value }) });
  return { values, set, bind, errors, message, busy, submit };
}
