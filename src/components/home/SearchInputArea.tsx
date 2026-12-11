// src/components/home/SearchInputArea.tsx
import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  ANSWER_STYLES,
  activeSuggestedAction,
  applySuggestedAction,
  suggestClinicalActions,
  type AnswerStyle,
  type StarterPrompt,
  type SuggestedActionId,
} from "@umbil/shared";
import { supabase } from "@/lib/supabase";
import { TOOLS_CONFIG } from "@/lib/tools/config";
import type { ChatToolId } from "@/lib/tools/types";
import { AllowanceHint } from "@/components/AllowanceHint";

export type { AnswerStyle };

export const styleDisplayNames: Record<AnswerStyle, string> = {
  clinic: "Clinic",
  standard: "Standard",
  deepDive: "Deep Dive",
};

export const ToolsDropdown: React.FC<{ onSelect: (toolId: ChatToolId) => void }> = ({ onSelect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (id: ChatToolId) => { onSelect(id); setIsOpen(false); };
  
  return (
    <div id="tour-highlight-tools-dropdown" className="style-dropdown-container" ref={dropdownRef}>
      <button 
        className="action-icon-btn" 
        title="Medical Tools"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '1.1rem' }}>✨</span>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Tools</span>
        </div>
      </button>
      
      {isOpen && (
        <div className="style-dropdown-menu" style={{ minWidth: '180px' }}>
          {TOOLS_CONFIG.map((tool) => (
             <button key={tool.id} onClick={() => handleSelect(tool.id)} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{tool.label}</span>
             </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const AnswerStyleDropdown: React.FC<{ currentStyle: AnswerStyle; onStyleChange: (style: AnswerStyle) => void; }> = ({ currentStyle, onStyleChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (style: AnswerStyle) => { onStyleChange(style); setIsOpen(false); };
  
  return (
    <div id="tour-highlight-style-dropdown" className="style-dropdown-container" ref={dropdownRef}>
      <button className="style-dropdown-button" onClick={() => setIsOpen(!isOpen)} title="Change answer style">
        {styleDisplayNames[currentStyle]}
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ opacity: 0.7 }}><path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      {isOpen && (
        <div className="style-dropdown-menu">
          {ANSWER_STYLES.map((style) => (
            <button
              key={style.id}
              className={currentStyle === style.id ? "active" : ""}
              onClick={() => handleSelect(style.id)}
            >
              <strong>{style.label}</strong>
              <p>{style.description}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export type SearchInputAreaProps = {
  q: string;
  setQ: (val: string) => void;
  ask: (preset?: string) => void;
  showPromptChips?: boolean;
  loading: boolean;
  isTourOpen: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  handleMicClick: () => void;
  answerStyle: AnswerStyle;
  setAnswerStyle: (s: AnswerStyle) => void;
  onToolSelect: (id: ChatToolId) => void;
  handleTourStepChange: (step: number) => void;
  onQuestionsUsedUp?: () => void;
  onComposerFocus?: () => void;
  focusSignal?: number;
};

export const SearchInputArea = ({ 
  q, setQ, ask, loading, isTourOpen, 
  isRecording, isTranscribing, handleMicClick, answerStyle, 
  setAnswerStyle, onToolSelect, handleTourStepChange, onQuestionsUsedUp,
  onComposerFocus, focusSignal = 0, showPromptChips = false,
}: SearchInputAreaProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [dailyPrompts, setDailyPrompts] = useState<StarterPrompt[]>([]);
  const dictationBusy = isRecording || isTranscribing;

  useEffect(() => {
    if (!showPromptChips) return;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch("/api/starters", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return;
      const body = (await response.json()) as { prompts?: StarterPrompt[] };
      if (!cancelled) setDailyPrompts(Array.isArray(body.prompts) ? body.prompts : []);
    })();
    return () => {
      cancelled = true;
    };
  }, [showPromptChips]);
  const suggestions = useMemo(
    () => (isTourOpen || dictationBusy ? [] : suggestClinicalActions(q)),
    [isTourOpen, dictationBusy, q]
  );
  const activeAction = useMemo(() => activeSuggestedAction(q), [q]);

  const chooseSuggestion = (id: SuggestedActionId) => {
    setQ(applySuggestedAction(q, id));
    textareaRef.current?.focus();
  };

  const placeholder = isTourOpen
    ? "Ask Umbil anything..."
    : isRecording
      ? "Listening…"
      : isTranscribing
        ? "Transcribing…"
        : "Ask Umbil anything...";

  const adjustHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
    }
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [q, adjustHeight]);

  useEffect(() => {
    if (!focusSignal || isTourOpen) return;
    textareaRef.current?.focus();
  }, [focusSignal, isTourOpen]);

  return (
    <div className="ask-bar-stack">
      {suggestions.length > 0 && (
        <div className="suggested-actions" role="group" aria-label="Suggested actions">
          {suggestions.map((action) => {
            const selected = activeAction === action.id;
            return (
              <button
                key={action.id}
                type="button"
                className={`suggested-action${selected ? " active" : ""}`}
                aria-pressed={selected}
                title={`${action.prefix} — adds this above your notes`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseSuggestion(action.id)}
              >
                {action.label}
              </button>
            );
          })}
        </div>
      )}
      <div
        id="tour-highlight-askbar"
        className={`ask-bar-container-new${isRecording ? " listening" : ""}${isTranscribing ? " transcribing" : ""}`}
      >
      <textarea
        ref={textareaRef}
        className="ask-bar-textarea"
        placeholder={placeholder}
        value={isTourOpen ? "What are the red flags for a headache?" : q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => {
          adjustHeight();
          onComposerFocus?.();
        }}
        onClick={adjustHeight}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (!dictationBusy) ask();
          }
        }}
        disabled={isTourOpen}
        readOnly={isRecording || isTranscribing}
        rows={1}
      />
      
      <div className="ask-bar-actions">
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <ToolsDropdown onSelect={onToolSelect} />
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {isRecording && <span className="dictation-status listening">Listening</span>}
          {isTranscribing && <span className="dictation-status transcribing">Transcribing</span>}
          <AnswerStyleDropdown currentStyle={answerStyle} onStyleChange={setAnswerStyle} />

          <button 
            type="button"
            className={`action-icon-btn${isRecording ? " recording" : ""}${isTranscribing ? " transcribing" : ""}`}
            onClick={handleMicClick}
            disabled={loading || isTourOpen || isTranscribing}
            aria-pressed={isRecording}
            aria-label={isRecording ? "Stop dictation" : isTranscribing ? "Transcribing" : "Start dictation"}
            title={isRecording ? "Stop dictation" : isTranscribing ? "Transcribing…" : "Start dictation"}
          >
            {isRecording ? (
                <div className="recording-pulse">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
                </div>
            ) : isTranscribing ? (
                <svg className="dictation-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" opacity="0.25"/>
                  <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
            ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
            )}
          </button>

          <button className="send-icon-btn" onClick={isTourOpen ? () => handleTourStepChange(3) : () => ask()} disabled={loading || dictationBusy || !q.trim()}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
          </button>
        </div>
      </div>
      </div>
      {showPromptChips && !q.trim() && suggestions.length === 0 && dailyPrompts.length > 0 && (
        <div className="starter-prompts" role="group" aria-label="Suggested questions">
          {dailyPrompts.map((prompt) => (
            <button
              key={prompt.question}
              type="button"
              className="starter-prompt"
              disabled={loading}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => ask(prompt.question)}
            >
              {prompt.question}
            </button>
          ))}
        </div>
      )}
      <AllowanceHint kind="questions" onUsedUp={onQuestionsUsedUp} />
    </div>
  );
};
