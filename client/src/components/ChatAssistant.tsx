import { useState, useRef, useEffect, useCallback } from 'react';
import { sendMessage } from '../api/client';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

const starterPrompts = [
  'What do you recommend as a gift?',
  'Show me what\'s on sale',
  'Is the leather bag in stock?',
  'What activewear do you have?',
];

interface Props {
  open: boolean;
  onToggle: () => void;
  pendingMessage?: string | null;
  onMessageConsumed?: () => void;
}

export default function ChatAssistant({ open, onToggle, pendingMessage, onMessageConsumed }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [open]);

  // Handle pending messages from parent (e.g. "Ask AI" on product cards)
  useEffect(() => {
    if (pendingMessage && open && !loading) {
      handleSend(pendingMessage);
      onMessageConsumed?.();
    }
  }, [pendingMessage, open]);

  const handleSend = useCallback(async (text?: string) => {
    const msg = text || input.trim();
    if (!msg || loading) return;
    setInput('');

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: msg,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const resp = await sendMessage(msg);
      const assistantMsg: Message = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: resp.reply,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch {
      setMessages(prev => [...prev, {
        id: `e-${Date.now()}`,
        role: 'assistant',
        text: 'Sorry, I\'m having trouble connecting. Please try again.',
        timestamp: Date.now(),
      }]);
    } finally {
      setLoading(false);
    }
  }, [input, loading]);

  return (
    <>
      {/* Floating toggle button (visible when closed) */}
      {!open && (
        <button
          onClick={onToggle}
          className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-br from-shop-500 to-emerald-600 text-white rounded-2xl shadow-xl shadow-shop-500/30 flex items-center justify-center hover:shadow-2xl hover:shadow-shop-500/40 transition-all duration-300 hover:scale-105 z-50 animate-bounce-in"
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-6 right-6 w-[420px] h-[640px] max-h-[85vh] bg-white rounded-2xl shadow-2xl shadow-black/10 border border-gray-200 flex flex-col z-50 animate-slide-up overflow-hidden">
          {/* Header */}
          <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-shop-500 to-emerald-500">
            <div className="relative">
              <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                </svg>
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-300 border-2 border-white" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-white">Shopping Assistant</h3>
              <p className="text-[11px] text-white/70">Powered by minns memory engine</p>
            </div>
            <button
              onClick={onToggle}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4">
            {messages.length === 0 && !loading && (
              <WelcomeView onSend={handleSend} />
            )}

            {messages.map(msg => (
              <ChatBubble key={msg.id} message={msg} />
            ))}

            {loading && <TypingIndicator />}
          </div>

          {/* Input */}
          <div className="px-4 py-3 border-t border-gray-100 bg-gray-50/50">
            <form
              onSubmit={e => { e.preventDefault(); handleSend(); }}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Ask about products, stock, recommendations..."
                className="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 placeholder-gray-400 focus:outline-none focus:border-shop-400 focus:ring-2 focus:ring-shop-400/20 transition-all"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="w-10 h-10 flex items-center justify-center bg-shop-500 hover:bg-shop-600 disabled:bg-gray-200 text-white disabled:text-gray-400 rounded-xl transition-colors duration-150"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                </svg>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ── Sub-components ───────────────────────────────────────────────────

function WelcomeView({ onSend }: { onSend: (text: string) => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center pb-8">
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-shop-100 to-emerald-100 flex items-center justify-center mb-4">
        <svg className="w-7 h-7 text-shop-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" />
        </svg>
      </div>
      <h4 className="text-base font-semibold text-gray-800">Hi there!</h4>
      <p className="text-[13px] text-gray-400 mt-1 max-w-[260px] leading-relaxed">
        I can help you find products, check stock, and make personalized recommendations.
      </p>

      <div className="w-full mt-6 space-y-2">
        {starterPrompts.map(prompt => (
          <button
            key={prompt}
            onClick={() => onSend(prompt)}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 bg-gray-50 hover:bg-shop-50 border border-gray-100 hover:border-shop-200 rounded-xl text-left transition-all duration-200 group"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-shop-300 group-hover:bg-shop-500 transition-colors" />
            <span className="text-[12px] text-gray-500 group-hover:text-gray-700">{prompt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ChatBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3 animate-fade-in-up`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-shop-100 to-emerald-100 flex items-center justify-center flex-shrink-0 mr-2 mt-0.5">
          <svg className="w-3.5 h-3.5 text-shop-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
          </svg>
        </div>
      )}

      <div className={`max-w-[80%] px-4 py-2.5 text-[13px] leading-[1.7] ${
        isUser
          ? 'bg-shop-500 text-white rounded-2xl rounded-br-md'
          : 'bg-gray-50 text-gray-700 rounded-2xl rounded-bl-md border border-gray-100'
      }`}>
        {message.text.split('\n').map((line, i) => (
          <p key={i} className={i > 0 ? 'mt-1.5' : ''}>
            {line.split(/(\*\*.*?\*\*)/g).map((part, j) =>
              part.startsWith('**') && part.endsWith('**')
                ? <strong key={j} className="font-semibold">{part.slice(2, -2)}</strong>
                : part
            )}
          </p>
        ))}
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex justify-start mb-3">
      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-shop-100 to-emerald-100 flex items-center justify-center flex-shrink-0 mr-2 mt-0.5">
        <svg className="w-3.5 h-3.5 text-shop-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
        </svg>
      </div>
      <div className="bg-gray-50 border border-gray-100 rounded-2xl rounded-bl-md px-4 py-3">
        <div className="flex items-center gap-1">
          <div className="typing-dot" />
          <div className="typing-dot" />
          <div className="typing-dot" />
        </div>
      </div>
    </div>
  );
}
