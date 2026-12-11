"use client";

import { useEffect, useState } from "react";
import { MEMORY_FIELD_HINT } from "@/lib/clinicalProfile";
import {
  dismissCountingSignal,
  listCountingSignals,
  listMyMemories,
  replaceMyMemories,
  type CountingSignal,
} from "@/lib/clinicianMemoryClient";
import { CORRECTION_PROMOTION_COUNT, memoryBoxText } from "@umbil/shared";

const messageFrom = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

export const ClinicianMemoryList = () => {
  const [text, setText] = useState("");
  const [signals, setSignals] = useState<CountingSignal[]>([]);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [rows, noticed] = await Promise.all([listMyMemories(), listCountingSignals()]);
        if (!cancelled) {
          setText(memoryBoxText(rows.map((row) => row.body)));
          setSavedCount(rows.length);
          setSignals(noticed);
        }
      } catch (loadError: unknown) {
        if (!cancelled) setError(messageFrom(loadError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const save = async () => {
    if (!text.trim() && savedCount > 0 && !window.confirm("Clear everything Umbil remembers?")) return;
    setSaving(true);
    setError(null);
    try {
      const rows = await replaceMyMemories(text);
      setText(memoryBoxText(rows.map((row) => row.body)));
      setSavedCount(rows.length);
      setSavedMessage("Memory saved.");
      window.setTimeout(() => setSavedMessage(null), 2500);
    } catch (saveError: unknown) {
      setError(messageFrom(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ marginTop: 24 }}>
      <div className="card__body">
        <h3>What Umbil remembers</h3>
        <p className="section-description" style={{ marginTop: 8, marginBottom: 16, fontSize: "0.9rem" }}>
          {MEMORY_FIELD_HINT}
        </p>

        {loading ? <p>Loading memories...</p> : null}

        {signals.length > 0 ? (
          <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: "0.85rem", color: "var(--umbil-muted)", marginTop: 0 }}>
              Umbil adds a line after the same correction {CORRECTION_PROMOTION_COUNT} times. Dismiss a one-off.
            </p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {signals.map((signal) => (
                <li key={signal.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0" }}>
                  <span>
                    {signal.body}{" "}
                    <span style={{ color: "var(--umbil-muted)" }}>
                      ({signal.count} of {CORRECTION_PROMOTION_COUNT})
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => {
                      void dismissCountingSignal(signal.id)
                        .then(() => setSignals((current) => current.filter((item) => item.id !== signal.id)))
                        .catch((dismissError: unknown) => setError(messageFrom(dismissError)));
                    }}
                  >
                    Dismiss
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <label className="form-label" htmlFor="clinician-memory-box">
          Memory
        </label>
        <textarea
          id="clinician-memory-box"
          className="form-control"
          rows={8}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={"I prefer absolute risk figures.\nI prefer shorter referral letters."}
          disabled={loading || saving}
        />
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => void save()}
          disabled={loading || saving}
          style={{ marginTop: 16 }}
        >
          {saving ? "Saving..." : "Save memory"}
        </button>
        {savedMessage ? (
          <p style={{ color: "var(--umbil-brand-teal)", marginTop: 12, marginBottom: 0 }}>{savedMessage}</p>
        ) : null}
        {error ? <p style={{ color: "var(--umbil-danger, #b42318)", marginTop: 12 }}>{error}</p> : null}
      </div>
    </div>
  );
};
