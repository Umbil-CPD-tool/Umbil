// src/components/home/HomeModals.tsx
import React from "react";

export function TourWelcomeModal({ onAsk, onStart }: { onAsk: () => void; onStart: () => void }) {
  return (
    <div className="modal-overlay">
      <div className="modal-content" role="dialog" aria-labelledby="welcome-ask-title" style={{ maxWidth: '400px', textAlign: 'center', padding: '32px' }}>
        <h2 id="welcome-ask-title" style={{ marginBottom: '12px', fontSize: '1.5rem' }}>Ask your first question</h2>
        <p style={{ color: 'var(--umbil-muted)', marginBottom: '24px', lineHeight: '1.5' }}>
          Type a clinical question to get an answer. A short tour is there afterwards if you want it.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button type="button" className="btn btn--primary" onClick={onAsk} style={{ width: '100%' }}>Ask a question</button>
          <button type="button" className="btn btn--outline" onClick={onStart} style={{ width: '100%' }}>Show me around</button>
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