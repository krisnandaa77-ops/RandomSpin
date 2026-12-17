import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

// Leads to the next preparation step. Stands out only when this step is done and the next isn't.
const NextStep = ({ to, label, urgent }) => (
  <Link to={to} className={`btn ${urgent ? 'btn-primary' : ''}`}>Lanjut: {label} <ArrowRight size={16} /></Link>
);

export default NextStep;
