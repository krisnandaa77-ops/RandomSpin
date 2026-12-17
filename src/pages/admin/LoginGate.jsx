import React, { useState, useEffect, useRef } from 'react';
import logo from '../../assets/logo-cw-light.png';

const DEFAULT_PIN = '1234';
const PIN_KEY = 'spin_admin_pin';
const SESSION_KEY = 'spin_admin_auth';
const SESSION_DURATION = 60 * 60 * 1000; // 1 hour

const isAuthenticated = () => {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    return Boolean(session) && Date.now() - session.timestamp < SESSION_DURATION;
  } catch {
    return false;
  }
};

export const clearAuth = () => sessionStorage.removeItem(SESSION_KEY);

const LoginGate = ({ children }) => {
  const [authenticated, setAuthenticated] = useState(isAuthenticated);
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const inputs = useRef([]);

  useEffect(() => {
    if (!authenticated) inputs.current[0]?.focus();
  }, [authenticated]);

  const verify = (value) => {
    if (value === (localStorage.getItem(PIN_KEY) || DEFAULT_PIN)) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ timestamp: Date.now() }));
      setAuthenticated(true);
      return;
    }
    setError('PIN salah. Coba lagi.');
    setPin(['', '', '', '']);
    inputs.current[0]?.focus();
  };

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...pin];
    // Typing fills one box, pasting the whole PIN fills the rest.
    const digits = value.length > 1 ? value.slice(pin[index] && value.length === 2 ? 1 : 0).split('') : [value];
    digits.forEach((digit, i) => { if (index + i < 4) next[index + i] = digit; });
    setPin(next);
    setError('');
    if (value) inputs.current[Math.min(3, index + digits.length)]?.focus();
    if (next.every(Boolean)) verify(next.join(''));
  };

  if (authenticated) return children;

  return (
    <main className="standalone login-page">
      <form className="login" onSubmit={(e) => { e.preventDefault(); if (pin.every(Boolean)) verify(pin.join('')); }}>
        <img src={logo} alt="Cellular World" />
        <h1>Panel undian</h1>
        <fieldset aria-describedby="pin-note">
          <legend>Masukkan PIN 4 angka</legend>
          <div className="pin">
            {pin.map((digit, i) => (
              <input
                key={i}
                ref={(el) => { inputs.current[i] = el; }}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                aria-label={`Angka ke-${i + 1}`}
                aria-invalid={error ? true : undefined}
                value={digit}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Backspace' && !digit && i > 0) inputs.current[i - 1]?.focus(); }}
              />
            ))}
          </div>
          <p id="pin-note" className={error ? 'pin-error' : 'muted'} role={error ? 'alert' : undefined}>{error || `PIN bawaan: ${DEFAULT_PIN}`}</p>
        </fieldset>
      </form>
    </main>
  );
};

export default LoginGate;
