import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';

const QUICK_PROMPTS = [
  { label: 'Comfortable', text: 'Recommend a comfortable car' },
  { label: 'Performance', text: 'Recommend a performance car' },
  { label: 'Reliable everyday', text: 'Recommend a reliable everyday car' },
  { label: 'Test drive FAQ', text: 'How do I book a test drive?' },
  { label: 'Open support ticket', text: 'I want to open a support ticket' },
];

const INITIAL_MSG = {
  sender: 'bot',
  text: 'Hi! I am the Apex Auto assistant. Tell me if you want a comfortable, performance, or reliable everyday car, ask an FAQ question, or open a support ticket for staff help.',
  cars: [],
};

export default function Chatbot() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('chat'); // 'chat' | 'tickets'
  const [messages, setMessages] = useState([INITIAL_MSG]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [ticketForm, setTicketForm] = useState({ subject: '', message: '' });
  const [ticketStatus, setTicketStatus] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, view]);

  async function loadTickets() {
    if (user?.role !== 'customer') return;
    try {
      setTickets(await api.get('/support-tickets'));
    } catch {
      // ignore background load failure
    }
  }

  useEffect(() => {
    if (open && user?.role === 'customer') loadTickets();
  }, [open, user]);

  async function sendPrompt(text) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setMessages((prev) => [...prev, { sender: 'user', text: trimmed }]);
    setInput('');
    setSending(true);
    try {
      const data = await api.post('/chatbot', { message: trimmed });
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: data.reply, cars: data.cars || [], action: data.action },
      ]);
    } catch (err) {
      setMessages((prev) => [...prev, { sender: 'bot', text: err.message, cars: [] }]);
    } finally {
      setSending(false);
    }
  }

  async function submitTicket(e) {
    e.preventDefault();
    setTicketStatus(null);
    try {
      await api.post('/support-tickets', ticketForm);
      setTicketForm({ subject: '', message: '' });
      setTicketStatus({ ok: true, text: 'Support ticket sent! Our staff will reply soon.' });
      await loadTickets();
    } catch (err) {
      setTicketStatus({ ok: false, text: err.message });
    }
  }

  return (
    <div className="chatbot-root">
      {open && (
        <section className="card chatbot-panel" aria-label="Showroom AI Assistant">
          <div className="chatbot-head">
            <div>
              <strong>Apex Auto Assistant</strong>
              <span className="chatbot-sub">Car finder · FAQ · Support</span>
            </div>
            <div className="chatbot-head-actions">
              {user?.role === 'customer' && (
                <button
                  type="button"
                  className="small secondary"
                  onClick={() => setView(view === 'chat' ? 'tickets' : 'chat')}
                >
                  {view === 'chat' ? `My Tickets (${tickets.length})` : 'Back to Chat'}
                </button>
              )}
              <button type="button" className="small secondary" aria-label="Close chat" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>
          </div>

          {view === 'tickets' && user?.role === 'customer' ? (
            <div className="chat-messages">
              {tickets.length === 0 ? (
                <p className="muted">No support tickets yet. Ask the assistant to open one anytime.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="ticket-card">
                    <div className="ticket-top">
                      <strong>#{t.id} · {t.subject}</strong>
                      <span className={`status ${t.status === 'answered' ? 'available' : t.status === 'open' ? 'pending' : ''}`}>
                        {t.status}
                      </span>
                    </div>
                    <p className="muted" style={{ margin: '4px 0' }}>{t.message}</p>
                    {t.reply ? (
                      <div className="ticket-reply">
                        <strong>{t.replied_by_name || 'Staff'} replied:</strong> {t.reply}
                      </div>
                    ) : (
                      <p className="muted" style={{ fontSize: '0.8rem', margin: 0 }}>Waiting for staff response...</p>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : (
            <>
              <div className="chat-chips">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    className="small secondary"
                    onClick={() => sendPrompt(q.text)}
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <div className="chat-messages">
                {messages.map((m, idx) => (
                  <div key={idx} className={`chat-msg ${m.sender}`}>
                    <div className="chat-bubble">{m.text}</div>

                    {m.cars?.length > 0 && (
                      <div className="chat-cars">
                        {m.cars.map((c) => (
                          <Link key={c.id} to={`/cars/${c.id}`} className="chat-car-link" onClick={() => setOpen(false)}>
                            <span>
                              <strong>{c.year} {c.brand} {c.model}</strong>
                              <small className="muted"> · {c.category} · {c.color}</small>
                            </span>
                            <span className="chat-car-price">${Number(c.price).toLocaleString()}</span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {m.action === 'open_ticket' && (
                      <div className="ticket-inline">
                        {!user && (
                          <p className="muted" style={{ margin: 0 }}>
                            Please <Link to="/login" onClick={() => setOpen(false)}>login as a customer</Link> to open a support ticket and view staff replies.
                          </p>
                        )}
                        {user && user.role !== 'customer' && (
                          <p className="muted" style={{ margin: 0 }}>
                            You are signed in as {user.role}. Open the <Link to="/dashboard" onClick={() => setOpen(false)}>Dashboard Support Requests</Link> tab to reply to customer tickets.
                          </p>
                        )}
                        {user?.role === 'customer' && (
                          <form onSubmit={submitTicket}>
                            <input
                              placeholder="Subject (e.g. Financing inquiry)"
                              value={ticketForm.subject}
                              onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                            />
                            <textarea
                              placeholder="Describe how our staff can help..."
                              value={ticketForm.message}
                              onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                            />
                            {ticketStatus && (
                              <p className={ticketStatus.ok ? 'alert success' : 'alert error'} style={{ padding: '6px 10px' }}>
                                {ticketStatus.text}
                              </p>
                            )}
                            <button
                              type="submit"
                              className="small"
                              disabled={ticketForm.subject.trim().length < 2 || ticketForm.message.trim().length < 4}
                            >
                              Send Support Ticket
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                <div ref={endRef} />
              </div>

              <form
                className="chat-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendPrompt(input);
                }}
              >
                <input
                  aria-label="Ask the showroom assistant"
                  placeholder="Ask for comfortable, performance, FAQ..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button type="submit" className="small" disabled={!input.trim() || sending}>
                  {sending ? '...' : 'Send'}
                </button>
              </form>
            </>
          )}
        </section>
      )}

      <button
        type="button"
        className="chatbot-fab"
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span>{open ? 'Close Chat' : 'Car Assistant'}</span>
      </button>
    </div>
  );
}
