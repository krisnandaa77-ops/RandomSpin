import React from 'react';
import logo from '../../assets/logo-cw-light.png';

// The page around everything that comes before the app itself: signing in, joining, loading.
const Standalone = ({ title, text, error, onSubmit, children }) => {
  const Box = onSubmit ? 'form' : 'div';
  return (
    <main className="standalone login-page">
      <Box className="login" onSubmit={onSubmit && ((e) => { e.preventDefault(); onSubmit(); })}>
        <img src={logo} alt="Cellular World" />
        <div className="login-head">
          <h1>{title}</h1>
          {text && <p className="muted">{text}</p>}
        </div>
        {children}
        {error && <p className="login-error" role="alert">{error}</p>}
      </Box>
    </main>
  );
};

export default Standalone;
