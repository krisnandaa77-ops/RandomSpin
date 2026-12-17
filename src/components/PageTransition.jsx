import React from 'react';
import { useLocation } from 'react-router-dom';

// A short fade whenever the page changes. The new page shows up right away.
const PageTransition = ({ children }) => {
  const { pathname } = useLocation();
  return <div key={pathname} className="page">{children}</div>;
};

export default PageTransition;
