import { useState, type FormEvent } from 'react';
import { Loader2, Send, X } from 'lucide-react';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

const QUICK_PROMPTS = [
  'CEA v22.0 math?',
  'Edge kit cost?',
  'How does OTP security work?',
  'Carbon ledger check?',
];

/**
 * Floating bottom-right ASK SYMBIO operations guide.
 */
export function AskSymbioBot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: "HEY, I'M SYMBIO! Ask me about industrial waste-heat matching, CEA v22.0 carbon math, our ₹29,000 ESP32-S3 edge kit, or zero-preview WhatsApp/SMS OTP.",
    },
  ]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;
    const nextHistory: ChatMsg[] = [...messages, { role: 'user', text }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history: nextHistory.slice(-6) }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setMessages((prev) => [...prev, { role: 'assistant', text: data.reply || 'Happy to help explore SymbioGrid!' }]);
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', text: 'I hit a quick snag reaching the server—try asking again in a second!' }]);
      }
    } catch {
      setMessages((prev) => [...prev, { role: 'assistant', text: 'Offline right now. Check the Solutions or Edge Kit tab for full verified specs.' }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 print:hidden">
      {open ? (
        <div
          role="dialog"
          aria-label="ASK SYMBIO AI Assistant"
          className="w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-[#FFF8E7] text-[#120B38] border-4 border-[#120B38] overflow-hidden mood-comic-card flex flex-col max-h-[500px]"
        >
          {/* Comic Header */}
          <div className="bg-[#F8CA48] px-4 py-3 border-b-3 border-[#120B38] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#1A104F] border-2 border-[#120B38] flex items-center justify-center font-poster text-lg text-[#F8CA48]">
                S
              </div>
              <div>
                <div className="font-poster text-lg leading-none text-[#120B38]">HEY, I&apos;M SYMBIO!</div>
                <div className="text-[10px] font-bold text-[#7B141A]">Plant Operations Guide</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Symbio assistant"
              className="p-1.5 rounded-full bg-[#120B38] text-[#F8CA48] hover:bg-[#7B141A]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs bg-[#FDE9B6]/60">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`max-w-[88%] rounded-xl px-3 py-2 border-2 border-[#120B38] font-medium leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-auto bg-[#1A104F] text-[#FFF8E7]'
                    : 'mr-auto bg-white text-[#120B38]'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="mr-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2 bg-white border-2 border-[#120B38] font-bold text-[#1A104F]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Thinking...
              </div>
            )}
          </div>

          {/* Quick Prompt Buttons */}
          <div className="px-3 pt-2 pb-1 bg-[#FFF8E7] border-t-2 border-[#120B38]/15 flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => void sendMessage(qp)}
                className="px-2.5 py-1 rounded-full bg-[#CBA7F5] hover:bg-[#D2F27D] text-[#120B38] text-[10px] font-bold border border-[#120B38] whitespace-nowrap shrink-0"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-2.5 bg-[#FFF8E7] flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about streams, kit, OTP..."
              aria-label="Message SYMBIO assistant"
              className="flex-1 rounded-full bg-white border-2 border-[#120B38] px-3.5 py-2 text-xs text-[#120B38] placeholder:text-[#120B38]/50 focus:outline-none focus:border-[#7B141A]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-[#7B141A] text-[#F8CA48] border-2 border-[#120B38] flex items-center justify-center hover:bg-[#120B38] disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open ASK SYMBIO AI Guide"
          className="group flex items-center gap-2 pl-2 pr-4 py-2 rounded-full bg-[#F8CA48] hover:bg-[#FFD966] text-[#120B38] border-3 border-[#120B38] mood-ticket-shadow transition-transform hover:-translate-y-1"
        >
          <div className="w-10 h-10 rounded-full bg-[#1A104F] border-2 border-[#120B38] flex items-center justify-center relative">
            <span className="font-poster text-xl text-[#F8CA48]">S</span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#D2F27D] border border-[#120B38] absolute -top-0.5 -right-0.5" />
          </div>
          <div className="text-left leading-tight">
            <div className="font-poster text-sm tracking-wide">ASK SYMBIO</div>
            <div className="text-[10px] font-bold text-[#7B141A]">AI Guide</div>
          </div>
        </button>
      )}
    </div>
  );
}
