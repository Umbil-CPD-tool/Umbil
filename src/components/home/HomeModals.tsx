// src/components/home/HomeModals.tsx
import React from "react";

export function TourWelcomeModal({ onAsk, onStart }: { onAsk: () => void; onStart: () => void }) {
  return (
    <div className="modal-overlay">
      <div className="modal-content" role="dialog" aria-labelledby="welcome-title" style={{ maxWidth: '400px', textAlign: 'center', padding: '32px' }}>
        <div style={{ fontSize: '40px', marginBottom: '16px' }} aria-hidden="true">👋</div>
        <h2 id="welcome-title" style={{ marginBottom: '12px', fontSize: '1.5rem' }}>Welcome to Umbil</h2>
        <p style={{ color: 'var(--umbil-muted)', marginBottom: '24px', lineHeight: '1.5' }}>
          Your new clinical co-pilot is ready. Ask a question now, or take a 60-second tour of the key features.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button
            type="button"
            className="btn btn--primary"
            onClick={onAsk}
            style={{ width: '100%', padding: '14px 16px', fontSize: '1.05rem' }}
          >
            Ask a question
          </button>
          <button type="button" className="btn btn--outline" onClick={onStart} style={{ width: '100%' }}>
            60-second tour
          </button>
        </div>
      </div>
    </div>
  );
}

export const CpdNudge = ({ onLog }: { onLog: () => void }) => (
  <div className="cpd-nudge-container" style={{
    marginTop: '16px',
    padding: '16px',
    backgroundColor: 'var(--umbil-hover-bg)',
    border: '1px solid var(--umbil-card-border)',
    borderRadius: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    color: 'var(--umbil-text)',
    animation: 'fadeIn 0.5s ease-in-out'
  }}>
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
      <div style={{ fontSize: '1.5rem' }}>🧠</div>
      <div>
        <h4 style={{ margin: '0 0 4px 0', fontSize: '0.95rem', fontWeight: 600, color: 'var(--umbil-text)' }}>Capture this for your appraisal?</h4>
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--umbil-muted)', lineHeight: '1.4' }}>
          You’ve asked several questions today. If this answer was useful, logging it takes a few seconds and adds to your appraisal evidence.
        </p>
      </div>
    </div>
    <button 
      onClick={onLog} 
      className="btn btn--sm btn--outline"
      style={{ alignSelf: 'flex-start', marginLeft: '44px', color: 'var(--umbil-text)', borderColor: 'var(--umbil-divider)' }}
    >
      Capture learning
    </button>
  </div>
);