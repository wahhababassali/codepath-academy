import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { getTopic } from '../content';
import { LANG, LANG_IDS } from '../lib/langs';
import { firebase, modeInfo } from '../lib/firebase';
import './chatbot.css';
import assistantIcon from '../assets/ai-assistant.png';
import assistantIconSm from '../assets/ai-assistant-sm.png';

type Message = { role: 'user' | 'assistant'; content: string; id: number; error?: boolean };
type Point = { x: number; y: number };
type TextPart = { type: 'text'; value: string };
type CodePart = { type: 'code'; value: string; language: string };

const POS_KEY = 'codepath.chatbot.pos';
const HISTORY_KEY = 'codepath.chatbot.history';
const BUTTON_SIZE = 64;
function clampPoint(point: Point): Point {
  return {
    x: Math.max(8, Math.min(point.x, window.innerWidth - BUTTON_SIZE - 8)),
    y: Math.max(8, Math.min(point.y, window.innerHeight - BUTTON_SIZE - 8)),
  };
}

function loadPosition(): Point | null {
  try {
    const stored = localStorage.getItem(POS_KEY);
    if (!stored) return null;
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed === 'object' && parsed !== null && 'x' in parsed && 'y' in parsed
      && typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    return null;
  }
  return null;
}

function savePosition(point: Point) {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify(point));
  } catch {
    // Position persistence is optional when browser storage is unavailable.
  }
}

function loadHistory(): Message[] {
  try {
    const stored = sessionStorage.getItem(HISTORY_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is Message =>
      typeof item === 'object' && item !== null
      && (item.role === 'user' || item.role === 'assistant')
      && typeof item.content === 'string'
      && typeof item.id === 'number',
    ).slice(-20);
  } catch {
    return [];
  }
}

function saveHistory(messages: Message[]) {
  try {
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-20)));
  } catch {
    // The conversation remains available in component state for this visit.
  }
}

function parseMessage(content: string): Array<TextPart | CodePart> {
  const parts: Array<TextPart | CodePart> = [];
  const fence = /```([^\n`]*)\n?([\s\S]*?)```/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(content))) {
    if (match.index > cursor) parts.push({ type: 'text', value: content.slice(cursor, match.index).replace(/^\n+|\n+$/g, '') });
    parts.push({ type: 'code', language: match[1].trim(), value: match[2].replace(/\n$/, '') });
    cursor = fence.lastIndex;
  }
  if (cursor < content.length) parts.push({ type: 'text', value: content.slice(cursor).replace(/^\n+|\n+$/g, '') });
  return parts;
}

function InlineText({ text }: { text: string }) {
  const pieces = text.split(/(`[^`]+`)/g);
  return <>{pieces.map((piece, index) => piece.startsWith('`') && piece.endsWith('`')
    ? <code className="cbot-inline-code" key={index}>{piece.slice(1, -1)}</code>
    : <span key={index}>{piece}</span>)}</>;
}

function CodeBlock({ part }: { part: CodePart }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(part.value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="cbot-code-wrap">
      {part.language && <span className="cbot-code-language">{part.language}</span>}
      <button type="button" className="cbot-copy" onClick={copy} aria-label="Copy code">
        {copied ? 'Copied' : 'Copy'}
      </button>
      <pre className="cbot-code"><code>{part.value}</code></pre>
    </div>
  );
}

function MessageContent({ content }: { content: string }) {
  return <>{parseMessage(content).map((part, index) => part.type === 'code'
    ? <CodeBlock key={index} part={part} />
    : <span className="cbot-text-part" key={index}><InlineText text={part.value} /></span>)}</>;
}

function isStandalone(): boolean {
  return typeof __STANDALONE__ !== 'undefined' && __STANDALONE__;
}

declare const __STANDALONE__: boolean;

export function ChatbotWidget() {
  const location = useLocation();
  const pathParts = location.pathname.split('/').filter(Boolean);
  const lesson = pathParts[0] === 'lesson' ? getTopic(pathParts[1]) : undefined;
  const pathCourse = LANG_IDS.find((id) => id === (pathParts[0] === 'learn' ? pathParts[1] : undefined));
  // Only a lesson or a course page narrows the assistant to one language; everywhere else it is the general academy assistant.
  const onCourse = Boolean(lesson) || (pathParts[0] === 'learn' && (pathParts.length === 1 || Boolean(pathCourse)));
  const courseId = lesson?.language ?? pathCourse ?? 'java';
  const courseName = LANG[courseId].name;
  const suggestions = onCourse ? [
    `Explain a key ${courseName} concept`,
    `What should I practice next in ${courseName}?`,
    'How do live challenges work?',
    `Where can I find the ${courseName} learning path?`,
  ] : [
    'Which course should I start with?',
    'Explain a programming concept simply',
    'What should I practice next?',
    'How do live challenges work?',
  ];
  const hidden = location.pathname === '/' || location.pathname === '/auth';
  const [position, setPosition] = useState<Point>(() => loadPosition() ?? {
    x: Math.max(8, window.innerWidth - BUTTON_SIZE - 16),
    y: Math.max(8, window.innerHeight - BUTTON_SIZE - (window.innerWidth < 720 ? 100 : 16)),
  });
  const [messages, setMessages] = useState<Message[]>(loadHistory);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const [notice, setNotice] = useState('');
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; startX: number; startY: number; origin: Point; dragging: boolean } | null>(null);
  const suppressClick = useRef(false);
  const lastSentAt = useRef(0);
  const requestInFlight = useRef(false);
  const nextId = useRef(Date.now());

  useEffect(() => {
    const safe = clampPoint(position);
    setPosition(safe);
    savePosition(safe);
    const handleResize = () => setPosition((previous) => {
      const clamped = clampPoint(previous);
      savePosition(clamped);
      return clamped;
    });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => saveHistory(messages), [messages]);

  useEffect(() => {
    if (!open) return;
    const placePanel = () => {
      if (window.innerWidth < 600) {
        setPanelStyle({});
        return;
      }
      const margin = 12;
      const panelWidth = Math.min(380, window.innerWidth - margin * 2);
      const panelHeight = Math.min(580, Math.floor(window.innerHeight * 0.82), Math.max(180, window.innerHeight - 88));
      const onRight = position.x + BUTTON_SIZE / 2 < window.innerWidth / 2;
      let left = onRight ? position.x + BUTTON_SIZE + margin : position.x - panelWidth - margin;
      left = Math.max(margin, Math.min(left, window.innerWidth - panelWidth - margin));
      let top = position.y + BUTTON_SIZE / 2 - panelHeight / 2;
      top = Math.max(76, Math.min(top, window.innerHeight - panelHeight - margin));
      setPanelStyle({ left, top, width: panelWidth, height: panelHeight });
    };
    placePanel();
    window.addEventListener('resize', placePanel);
    return () => window.removeEventListener('resize', placePanel);
  }, [open, position]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    if (!open) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [open]);

  useEffect(() => {
    if (window.innerWidth < 600) return;
    const handleResize = () => {
      if (window.innerWidth < 600) setPanelStyle({});
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const addMessage = useCallback((role: Message['role'], content: string, error = false) => {
    const message: Message = { role, content, id: ++nextId.current, ...(error ? { error: true } : {}) };
    setMessages((current) => [...current, message].slice(-20));
    return message;
  }, []);

  const send = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busy || requestInFlight.current) return;
    const elapsed = Date.now() - lastSentAt.current;
    if (elapsed < 2000) {
      setNotice(`Please wait ${Math.ceil((2000 - elapsed) / 1000)} second${2000 - elapsed >= 1500 ? 's' : ''} before sending again.`);
      return;
    }
    lastSentAt.current = Date.now();
    if (isStandalone()) {
      addMessage('user', text.slice(0, 500));
      addMessage('assistant', 'The assistant is only available on the online version of CodePath Academy.', true);
      setInput('');
      setNotice('');
      return;
    }
    const userMessage = addMessage('user', text.slice(0, 500));
    setInput('');
    setNotice('');
    setBusy(true);
    requestInFlight.current = true;
    try {
      const recent = [...messages, userMessage].filter((m) => !m.error).slice(-10).map(({ role, content }) => ({ role, content }));
      while (recent.length > 1 && recent[0].role === 'assistant') recent.shift();
      const user = modeInfo.mode === 'firebase' ? firebase().auth.currentUser : null;
      if (!user) {
        addMessage('assistant', 'Sign in to use the AI tutor.', true);
        return;
      }
      const idToken = await user.getIdToken();
      console.log('Email verified:', user.emailVerified);
      const response = await fetch(
  `${import.meta.env.VITE_CODEPATH_AI_API_URL}/v1/chat`,
   {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          messages: recent,
          context: {
            courseId,
            ...(lesson ? { lessonId: lesson.id, lessonTitle: lesson.title } : {}),
          },
        }),
      });
      if (response.status === 404) {
        addMessage('assistant', 'The assistant is only available on the online version of CodePath Academy.', true);
      } else if (response.status === 401) {
        addMessage('assistant', 'Sign in to use the AI tutor.', true);
      } else if (response.status === 429) {
        addMessage('assistant', 'The assistant is busy, please try again in a minute', true);
      } else if (!response.ok) {
        addMessage('assistant', 'Something went wrong, please try again', true);
      } else {
        const data: unknown = await response.json();
        const reply = typeof data === 'object' && data !== null && 'reply' in data && typeof data.reply === 'string'
          ? data.reply : '';
        if (reply) addMessage('assistant', reply);
        else addMessage('assistant', 'Something went wrong, please try again', true);
      }
    } catch {
      addMessage('assistant', 'I could not connect right now. Please check your connection and try again.', true);
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: position,
      dragging: false,
    };
    setSnapping(false);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (!active.dragging && Math.hypot(dx, dy) < 6) return;
    active.dragging = true;
    setPosition(clampPoint({ x: active.origin.x + dx, y: active.origin.y + dy }));
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    if (active.dragging) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      const centered = position.x + BUTTON_SIZE / 2;
      const snapped = clampPoint({
        x: centered < window.innerWidth / 2 ? 16 : window.innerWidth - BUTTON_SIZE - 16,
        y: position.y,
      });
      setSnapping(true);
      setPosition(snapped);
      savePosition(snapped);
      window.setTimeout(() => setSnapping(false), 220);
    }
    pointer.current = null;
  };

  const clearChat = () => {
    setMessages([]);
    setNotice('');
    try {
      sessionStorage.removeItem(HISTORY_KEY);
    } catch {
      // Clearing in-memory state still works when storage is blocked.
    }
  };

  const submitForm = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send(input);
  };

  if (hidden) return null;

  return (
    <div className={`cbot-root${open ? ' cbot-open' : ''}`}>
      <button
        ref={buttonRef}
        type="button"
        className={`cbot-launcher${snapping ? ' cbot-snapping' : ''}`}
        style={{ left: position.x, top: position.y }}
        aria-label={open ? 'Close chat assistant' : 'Open chat assistant'}
        aria-expanded={open}
        aria-controls="cbot-chat-panel"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          setOpen((current) => !current);
        }}
      >
        <img src={assistantIcon} alt="" width="64" height="64" draggable={false} />
      </button>
      <section
        id="cbot-chat-panel"
        className="cbot-panel"
        style={panelStyle}
        role="dialog"
        aria-label="CodePath Assistant chat"
        aria-modal="false"
        hidden={!open}
      >
          <header className="cbot-header">
            <div className="cbot-title">
              <span className="cbot-avatar" aria-hidden="true"><img src={assistantIconSm} alt="" width="40" height="40" /></span>
              <span className="cbot-title-text">
                <strong>CodePath Assistant</strong>
                <small><i aria-hidden="true" /> {onCourse ? `${courseName} help` : 'Learning assistant'}</small>
              </span>
            </div>
            <button type="button" className="cbot-close" aria-label="Close chat" onClick={() => setOpen(false)}>×</button>
          </header>
          <div className="cbot-messages" ref={listRef} aria-live="polite" aria-relevant="additions text">
            {messages.length === 0 ? (
              <div className="cbot-welcome">
                <span className="cbot-welcome-icon" aria-hidden="true"><img src={assistantIcon} alt="" width="72" height="72" /></span>
                <h3>{onCourse ? `Hi, I'm your ${courseName} helper` : 'Hi, I\'m your CodePath assistant'}</h3>
                <p>{onCourse ? `Ask me about ${courseName} or how to use CodePath Academy.` : 'Ask me about any course, a coding concept, or how to use CodePath Academy.'}</p>
                <div className="cbot-suggestions">
                  {suggestions.map((suggestion) => (
                    <button type="button" className="cbot-suggestion" key={suggestion} onClick={() => void send(suggestion)}>
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : messages.map((message) => (
              <div className={`cbot-message cbot-${message.role}${message.error ? ' cbot-error' : ''}`} key={message.id}>
                <MessageContent content={message.content} />
              </div>
            ))}
            {busy && <div className="cbot-typing" role="status" aria-label="Assistant is typing"><span /><span /><span /></div>}
          </div>
          {notice && <p className="cbot-notice" role="status">{notice}</p>}
          <form className="cbot-compose" onSubmit={submitForm}>
            <label className="cbot-sr-only" htmlFor="cbot-chat-input">Your message</label>
            <textarea
              ref={inputRef}
              id="cbot-chat-input"
              value={input}
              maxLength={500}
              rows={1}
              placeholder={onCourse ? `Ask a ${courseName} question...` : 'Ask a question...'}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void send(input);
                }
              }}
            />
            <div className="cbot-compose-footer">
              <span className="cbot-counter">{input.length}/500</span>
              <button type="submit" className="cbot-send" disabled={!input.trim() || busy}>Send
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </button>
            </div>
          </form>
          <footer className="cbot-footer">
            <button type="button" className="cbot-clear" onClick={clearChat} disabled={busy}>Clear chat</button>
            <span>AI can make mistakes. Check important code.</span>
          </footer>
      </section>
    </div>
  );
}
