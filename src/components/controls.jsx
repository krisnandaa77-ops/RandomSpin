import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Label above, optional hint or error below. `children` receives the props that link them.
export const Field = ({ label, hint, error, className = '', children }) => {
  const id = useId();
  const note = error || hint;
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': note ? `${id}-note` : undefined, 'aria-invalid': error ? true : undefined })}
      {note && <small id={`${id}-note`} className="field-note">{note}</small>}
    </div>
  );
};

// A password that can be read back before it is sent.
export const PasswordInput = (props) => {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="password">
      <input {...props} type={visible ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      {/* Keeps the cursor, and the keyboard on a phone, in the field */}
      <button type="button" aria-label={visible ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'} onMouseDown={(e) => e.preventDefault()} onClick={() => setVisible(!visible)}>
        <Icon size={20} aria-hidden="true" />
      </button>
    </div>
  );
};

export const Switch = ({ checked, onChange, label, children }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
    <span className="switch-track"><span className="switch-knob" /></span>
    {children && <span className="switch-text">{children}</span>}
  </button>
);

// A setting with its explanation on the left and the switch on the right.
export const SwitchRow = ({ checked, onChange, title, hint }) => (
  <div className="switch-row">
    <div>
      <strong>{title}</strong>
      {hint && <small className="field-note">{hint}</small>}
    </div>
    <Switch checked={checked} onChange={onChange} label={title} />
  </div>
);

// Pick one of a few short options.
export const Segmented = ({ label, hideLabel, hint, options, value, onChange }) => {
  const id = useId();
  return (
    <div className="field">
      <span id={id} className={hideLabel ? 'sr-only' : 'field-label'}>{label}</span>
      <div className="segmented" role="group" aria-labelledby={id}>
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
      {hint && <small className="field-note">{hint}</small>}
    </div>
  );
};

// Pick one of a few options that need a sentence of explanation.
export const ChoiceList = ({ label, options, value, onChange }) => {
  const id = useId();
  return (
    <fieldset className="choices">
      <legend>{label}</legend>
      {options.map((option) => (
        <label key={String(option.value)} className="choice">
          <input type="radio" name={id} checked={value === option.value} onChange={() => onChange(option.value)} />
          <span><strong>{option.label}</strong><small>{option.hint}</small></span>
        </label>
      ))}
    </fieldset>
  );
};
