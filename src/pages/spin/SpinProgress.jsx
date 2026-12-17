import React from 'react';

// Spin progress bar. variant 'runner' adds a runner going from the start flag to the finish flag.
const SpinProgress = ({ progress, variant }) => {
  const percent = Math.min(100, Math.max(0, progress * 100));
  return (
    <div className={`spin-progress ${variant === 'runner' ? 'has-runner' : ''}`}>
      {variant === 'runner' && <div className="spin-progress-track">
        <svg className="spin-flag spin-flag-start" viewBox="0 0 20 26">
          <line x1="2" y1="2" x2="2" y2="25" stroke="currentColor" strokeWidth="1.6" />
          <path d="M2 2 L17 6 L2 11 Z" fill="#ef4444" />
        </svg>
        <div className="spin-progress-line">
          <div
            className="spin-progress-runner"
            style={{ left: `${percent}%` }}
          >
            <svg className="runner-figure" viewBox="0 0 40 58">
              {/* Back leg (thigh + shin + shoe) */}
              <g className="runner-leg-back-g">
                <rect x="18" y="31" width="4.2" height="11" rx="2.1" fill="#111827" />
                <rect x="17.8" y="41" width="3.8" height="9.5" rx="1.9" fill="#1f2937" />
                <ellipse cx="19.7" cy="52" rx="4.4" ry="2.3" fill="#f8fafc" />
                <rect x="15.6" y="52.4" width="8.6" height="1.3" rx="0.65" fill="#cbd5e1" />
              </g>
              {/* Back arm (sleeve + forearm + hand) */}
              <g className="runner-arm-back-g">
                <rect x="19.6" y="17" width="3.4" height="8.5" rx="1.7" fill="#b91c1c" />
                <rect x="19.6" y="24.7" width="3" height="7.5" rx="1.5" fill="#e3ac81" />
                <circle cx="21.1" cy="32.6" r="1.7" fill="#e3ac81" />
              </g>
              {/* Torso (red shirt) leaning slightly forward */}
              <rect x="16.6" y="14.5" width="11" height="16.5" rx="5" fill="#dc2626" transform="rotate(9 22.1 22.75)" />
              {/* Shorts connecting torso to hips */}
              <rect x="16.2" y="26.5" width="11.8" height="7" rx="3.5" fill="#111827" transform="rotate(9 22.1 30)" />
              {/* Front arm (sleeve + forearm + hand) */}
              <g className="runner-arm-front-g">
                <rect x="19.6" y="17" width="3.4" height="8.5" rx="1.7" fill="#ef4444" />
                <rect x="19.6" y="24.7" width="3" height="7.5" rx="1.5" fill="#f3c9a4" />
                <circle cx="21.1" cy="32.6" r="1.7" fill="#f3c9a4" />
              </g>
              {/* Front leg (thigh + shin + shoe) */}
              <g className="runner-leg-front-g">
                <rect x="18" y="31" width="4.2" height="11" rx="2.1" fill="#1f2937" />
                <rect x="17.8" y="41" width="3.8" height="9.5" rx="1.9" fill="#111827" />
                <ellipse cx="19.7" cy="52" rx="4.4" ry="2.3" fill="#ffffff" />
                <rect x="15.6" y="52.4" width="8.6" height="1.3" rx="0.65" fill="#e2e8f0" />
              </g>
              {/* Head */}
              <circle className="runner-head" cx="22" cy="8.4" r="5.3" fill="#f3c9a4" />
              <path d="M16.9 6.6 Q22 2 27.1 6.6 Q27.1 3.4 22 3 Q16.9 3.4 16.9 6.6 Z" fill="#1f2937" />
            </svg>
          </div>
        </div>
        <svg className="spin-flag spin-flag-finish" viewBox="0 0 20 26">
          <line x1="2" y1="2" x2="2" y2="25" stroke="currentColor" strokeWidth="1.6" />
          <clipPath id="spinFinishFlagClip"><path d="M2 2 L17 6 L2 11 Z" /></clipPath>
          <g clipPath="url(#spinFinishFlagClip)">
            <rect x="2" y="2" width="15" height="9" fill="#f8fafc" />
            <rect x="2" y="2" width="3.75" height="3" fill="#111827" />
            <rect x="9.5" y="2" width="3.75" height="3" fill="#111827" />
            <rect x="5.75" y="5" width="3.75" height="3" fill="#111827" />
            <rect x="13.25" y="5" width="3.75" height="3" fill="#111827" />
            <rect x="2" y="8" width="3.75" height="3" fill="#111827" />
            <rect x="9.5" y="8" width="3.75" height="3" fill="#111827" />
          </g>
        </svg>
      </div>}
      <div className="spin-progress-row">
        <div className="spin-progress-bar">
          <div className="spin-progress-bar-fill" style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
        <span className="spin-progress-percent">{Math.round(percent)}%</span>
      </div>
    </div>
  );
};

export default SpinProgress;
