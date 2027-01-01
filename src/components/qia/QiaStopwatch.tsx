"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Square } from "lucide-react";
import { formatStopwatch, secondsToMinutes } from "@/lib/qia/timer";

type QiaStopwatchProps = {
  onUseTime: (minutes: number) => void;
};

export const QiaStopwatch = ({ onUseTime }: QiaStopwatchProps) => {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const startedAt = useRef<number | null>(null);
  const accumulated = useRef(0);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (startedAt.current === null) return;
      setElapsed(accumulated.current + (Date.now() - startedAt.current) / 1000);
    }, 200);
    return () => window.clearInterval(timer);
  }, [running]);

  const start = () => {
    startedAt.current = Date.now();
    setRunning(true);
  };

  const pause = () => {
    if (startedAt.current !== null) {
      accumulated.current += (Date.now() - startedAt.current) / 1000;
      startedAt.current = null;
    }
    setElapsed(accumulated.current);
    setRunning(false);
  };

  const stop = () => {
    pause();
  };

  const reset = () => {
    startedAt.current = null;
    accumulated.current = 0;
    setElapsed(0);
    setRunning(false);
  };

  return (
    <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-hover-bg)] p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-[var(--umbil-muted)] mb-2">
        Case timer
      </p>
      <p className="text-3xl font-bold text-[var(--umbil-text)] tabular-nums mb-3">
        {formatStopwatch(elapsed)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {!running ? (
          <button type="button" onClick={start} className="btn btn--primary inline-flex flex-row items-center gap-2 text-sm">
            <Play size={14} /> Start
          </button>
        ) : (
          <button type="button" onClick={pause} className="btn btn--outline inline-flex flex-row items-center gap-2 text-sm">
            <Pause size={14} /> Pause
          </button>
        )}
        <button type="button" onClick={stop} className="btn btn--outline inline-flex flex-row items-center gap-2 text-sm">
          <Square size={14} /> Stop
        </button>
        <button
          type="button"
          onClick={() => {
            onUseTime(secondsToMinutes(elapsed));
            reset();
          }}
          disabled={elapsed <= 0}
          className="btn btn--outline text-sm"
        >
          Use this time
        </button>
      </div>
    </div>
  );
};
