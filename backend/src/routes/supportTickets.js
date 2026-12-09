// Customer support tickets: customers open tickets inside the chatbot; staff/admin reply in dashboard
const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth, allow } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { HttpError } = require('../utils/httpError');
const { notify, notifyStaff } = require('../services/notify');

router.use(auth);

const ticketSchema = z.object({
  subject: z.string().min(2, 'Subject must be at least 2 characters').max(120),
  message: z.string().min(4, 'Message must be at least 4 characters').max(1000),
});

// Customer opens a support ticket
router.post('/', allow('customer'), validate(ticketSchema), async (req, res) => {
  const result = await pool.query(
    'INSERT INTO support_tickets (user_id, subject, message) VALUES ($1, $2, $3) RETURNING *',
    [req.user.id, req.body.subject, req.body.message]
  );
  await notifyStaff(`New support ticket: ${req.body.subject}`);
  res.status(201).json(result.rows[0]);
});

// Customer sees own tickets; staff and admin see all tickets
router.get('/', async (req, res) => {
  const isCustomer = req.user.role === 'customer';
  const result = await pool.query(
    `SELECT t.*, u.name AS customer, u.email AS customer_email, r.name AS replied_by_name
     FROM support_tickets t
     JOIN users u ON u.id = t.user_id
     LEFT JOIN users r ON r.id = t.replied_by
     ${isCustomer ? 'WHERE t.user_id = $1' : ''}
     ORDER BY (t.status = 'open') DESC, t.created_at DESC, t.id DESC`,
    isCustomer ? [req.user.id] : []
  );
  res.json(result.rows);
});

const replySchema = z.object({
  reply: z.string().min(2, 'Reply must be at least 2 characters').max(1000),
  status: z.enum(['answered', 'closed']).default('answered'),
});

// Staff or admin replies to a ticket and notifies the customer
router.patch('/:id/reply', allow('admin', 'staff'), validate(replySchema), async (req, res) => {
  const result = await pool.query(
    `UPDATE support_tickets
     SET reply = $1, status = $2, replied_by = $3, replied_at = now()
     WHERE id = $4 RETURNING *`,
    [req.body.reply, req.body.status, req.user.id, req.params.id]
  );
  if (!result.rowCount) throw new HttpError(404, 'Support ticket not found');

  const ticket = result.rows[0];
  await notify(ticket.user_id, `Staff replied to your support ticket "${ticket.subject}".`);
  res.json(ticket);
});

module.exports = router;
