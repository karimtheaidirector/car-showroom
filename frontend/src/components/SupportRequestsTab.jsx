import { useEffect, useState } from 'react';
import { api } from '../api';

// Shared Staff/Admin tab for viewing and replying to customer support tickets
export default function SupportRequestsTab({ onReplySent }) {
  const [tickets, setTickets] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [statuses, setStatuses] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = () => api.get('/support-tickets').then(setTickets).catch((err) => setError(err.message));

  useEffect(() => {
    load();
  }, []);

  async function sendReply(id) {
    const reply = (drafts[id] || '').trim();
    if (reply.length < 2) return;
    setError('');
    setNotice('');
    try {
      await api.patch(`/support-tickets/${id}/reply`, {
        reply,
        status: statuses[id] || 'answered',
      });
      setDrafts((prev) => ({ ...prev, [id]: '' }));
      setNotice(`Reply sent for ticket #${id}.`);
      await load();
      if (onReplySent) onReplySent();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section aria-label="Customer support requests">
      {error && <p className="alert error" role="alert">{error}</p>}
      {notice && <p className="alert success" role="status">{notice}</p>}

      {tickets.length === 0 ? (
        <div className="card"><p className="muted" style={{ margin: 0 }}>No support requests yet.</p></div>
      ) : (
        <div className="support-list">
          {tickets.map((t) => (
            <article key={t.id} className="card support-card">
              <div className="ticket-top">
                <div>
                  <strong>#{t.id} · {t.subject}</strong>
                  <p className="muted" style={{ fontSize: '0.84rem', margin: '2px 0 0' }}>
                    From {t.customer} ({t.customer_email}) · {new Date(t.created_at).toLocaleString()}
                  </p>
                </div>
                <span className={`status ${t.status === 'answered' ? 'available' : t.status === 'open' ? 'pending' : ''}`}>
                  {t.status}
                </span>
              </div>

              <p style={{ margin: '10px 0' }}>{t.message}</p>

              {t.reply && (
                <div className="ticket-reply">
                  <strong>{t.replied_by_name || 'Staff'} replied:</strong> {t.reply}
                </div>
              )}

              <div className="support-reply-row">
                <input
                  aria-label={`Reply to ticket ${t.id}`}
                  placeholder={t.reply ? 'Update reply...' : 'Write a reply to the customer...'}
                  value={drafts[t.id] ?? ''}
                  onChange={(e) => setDrafts({ ...drafts, [t.id]: e.target.value })}
                />
                <select
                  aria-label={`Status for ticket ${t.id}`}
                  value={statuses[t.id] || 'answered'}
                  onChange={(e) => setStatuses({ ...statuses, [t.id]: e.target.value })}
                >
                  <option value="answered">answered</option>
                  <option value="closed">closed</option>
                </select>
                <button
                  type="button"
                  className="small"
                  disabled={(drafts[t.id] || '').trim().length < 2}
                  onClick={() => sendReply(t.id)}
                >
                  Send Reply
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
