import React from 'react';

const EmptyState = ({ title, message, action }) => (
  <div className="empty">
    <h3>{title}</h3>
    {message && <p>{message}</p>}
    {action}
  </div>
);

export default EmptyState;
