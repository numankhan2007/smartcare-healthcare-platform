import { useId, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';

interface CustomChipAdderProps {
  buttonLabel?: string;
  inputLabel?: string;
  placeholder?: string;
  existingValues?: string[];
  onAdd: (value: string) => void;
}

export function CustomChipAdder({
  buttonLabel = 'Add your own',
  inputLabel = 'Custom entry',
  placeholder = 'Type your own...',
  existingValues = [],
  onAdd,
}: CustomChipAdderProps) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleAdd() {
    const clean = value.trim();
    if (!clean) {
      setError('Please enter a value first.');
      return;
    }
    const duplicate = existingValues.some((item) => item.trim().toLowerCase() === clean.toLowerCase());
    if (duplicate) {
      setError('Already added.');
      return;
    }
    onAdd(clean);
    setValue('');
    setError(null);
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setError(null);
        }}
        className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-dashed border-[var(--color-primary)] bg-blue-50/70 px-3 py-1 text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {buttonLabel}
      </button>
    );
  }

  return (
    <div className="mt-1.5 flex w-full flex-col gap-1.5 rounded-xl border border-blue-200 bg-[var(--color-primary-soft)] p-2.5 sm:max-w-md">
      <label htmlFor={inputId} className="text-xs font-medium text-[var(--color-navy)]">
        {inputLabel}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              setOpen(false);
              setError(null);
            }
          }}
          placeholder={placeholder}
          autoFocus
          className="sc-input !min-h-[36px] flex-1 bg-white !py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="sc-btn-primary !min-h-[36px] !px-3 !py-1 text-xs"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Add
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          aria-label="Cancel custom entry"
          className="sc-btn-secondary !min-h-[36px] !px-2.5 !py-1 text-xs"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      {error && (
        <p className="text-xs font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
