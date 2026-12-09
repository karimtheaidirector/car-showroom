import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, BASE } from '../api';

// Bell icon: loads existing notifications, then listens for live ones via WebSocket
export default function Notifications() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    let socket;
    const fetchNotes = () => api.get('/notifications').then(setItems).catch(() => {});
    fetchNotes();
    const timer = setInterval(fetchNotes, 15000);

    // Use live Socket.IO when talking to a local persistent server
    if (BASE.includes('localhost')) {
      const token = localStorage.getItem('accessToken');
      if (token) {
        socket = io(BASE, { auth: { token } });
        socket.on('notification', (n) => setItems((old) => [n, ...old]));
      }
    }
    return () => {
      clearInterval(timer);
      if (socket) socket.disconnect();
    };
  }, []);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  const unread = items.filter((n) => !n.is_read).length;

  async function markAllRead() {
    await api.patch('/notifications/read-all');
    setItems(items.map((n) => ({ ...n, is_read: true })));
  }

  return (
    <div className="notif" ref={boxRef}>
      <button
        type="button"
        className="secondary notif-btn"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && <span className="badge">{unread}</span>}
      </button>

      {open && (
        <div className="dropdown" role="region" aria-label="Notifications list">
          <div className="dropdown-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button type="button" className="small secondary" onClick={markAllRead}>
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 && <p className="muted">You have no notifications yet.</p>}
          {items.map((n) => (
            <div key={n.id} className={`notif-item ${n.is_read ? '' : 'unread'}`}>
              {n.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
