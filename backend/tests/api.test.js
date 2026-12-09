require('dotenv').config({ quiet: true });
// Tests use a SEPARATE database because they wipe the data. Set TEST_DATABASE_URL in .env
if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL (a separate test database) in backend/.env');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/db');
const { migrate } = require('../src/migrate');
const { seed } = require('../src/seed');
const { expireOldTestDrives } = require('../src/jobs');

const API = '/api/v1';
const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const futureDate = (days) => new Date(Date.now() + days * 86400000).toISOString();

async function login(email, password) {
  const res = await request(app).post(`${API}/auth/login`).send({ email, password });
  return res.body.accessToken;
}

let admin, staff, customer;

beforeAll(async () => {
  await migrate();
  await seed();
  admin = await login('admin@showroom.com', 'Admin123!');
  staff = await login('staff@showroom.com', 'Staff123!');
  customer = await login('customer@showroom.com', 'Customer123!');
});

afterAll(() => pool.end());

describe('Health', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('Authentication', () => {
  test('register creates a customer and returns tokens', async () => {
    const res = await request(app).post(`${API}/auth/register`).send({ name: 'Ali', email: 'ali@test.com', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('customer');
    expect(res.body.accessToken).toBeDefined();
  });

  test('register with an existing email returns 409', async () => {
    const res = await request(app).post(`${API}/auth/register`).send({ name: 'Ali', email: 'ali@test.com', password: 'secret123' });
    expect(res.status).toBe(409);
  });

  test('register with a short password returns 400', async () => {
    const res = await request(app).post(`${API}/auth/register`).send({ name: 'Bob', email: 'bob@test.com', password: '123' });
    expect(res.status).toBe(400);
  });

  test('login with correct password works', async () => {
    const res = await request(app).post(`${API}/auth/login`).send({ email: 'admin@showroom.com', password: 'Admin123!' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });

  test('login with wrong password returns 401', async () => {
    const res = await request(app).post(`${API}/auth/login`).send({ email: 'admin@showroom.com', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  test('protected route without token returns 401', async () => {
    const res = await request(app).get(`${API}/favorites`);
    expect(res.status).toBe(401);
  });

  test('refresh token rotation: new token works, old token is rejected', async () => {
    const first = await request(app).post(`${API}/auth/login`).send({ email: 'staff@showroom.com', password: 'Staff123!' });
    const oldRefresh = first.body.refreshToken;

    const refreshed = await request(app).post(`${API}/auth/refresh`).send({ refreshToken: oldRefresh });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.refreshToken).not.toBe(oldRefresh);

    const reuse = await request(app).post(`${API}/auth/refresh`).send({ refreshToken: oldRefresh });
    expect(reuse.status).toBe(401);
  });
});

describe('Cars', () => {
  test('list returns pagination info', async () => {
    const res = await request(app).get(`${API}/cars?page=1&limit=5`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.total).toBe(12);
    expect(res.body.totalPages).toBe(3);
  });

  test('filters by max price and search text', async () => {
    const cheap = await request(app).get(`${API}/cars?maxPrice=20000`);
    expect(cheap.body.data.every((c) => c.price <= 20000)).toBe(true);

    const bmw = await request(app).get(`${API}/cars?search=bmw`);
    expect(bmw.body.total).toBe(3);
  });

  test('get one car and 404 for a missing car', async () => {
    expect((await request(app).get(`${API}/cars/1`)).body.model).toBe('Camry');
    expect((await request(app).get(`${API}/cars/9999`)).status).toBe(404);
  });

  const newCar = { brandId: 1, categoryId: 1, model: 'Corolla', year: 2023, price: 21000 };

  test('customer cannot create a car (403)', async () => {
    const res = await request(app).post(`${API}/cars`).set(bearer(customer)).send(newCar);
    expect(res.status).toBe(403);
  });

  test('staff can create and update a car', async () => {
    const created = await request(app).post(`${API}/cars`).set(bearer(staff)).send(newCar);
    expect(created.status).toBe(201);

    const updated = await request(app).put(`${API}/cars/${created.body.id}`).set(bearer(staff)).send({ ...newCar, price: 19999 });
    expect(updated.status).toBe(200);
    expect((await request(app).get(`${API}/cars/${created.body.id}`)).body.price).toBe(19999);
  });

  test('invalid car data returns 400', async () => {
    const res = await request(app).post(`${API}/cars`).set(bearer(staff)).send({ ...newCar, price: -5 });
    expect(res.status).toBe(400);
  });
});

describe('Favorites', () => {
  test('customer can add and list favorites', async () => {
    await request(app).post(`${API}/favorites/2`).set(bearer(customer)).expect(201);
    const res = await request(app).get(`${API}/favorites`).set(bearer(customer));
    expect(res.body).toHaveLength(1);
    expect(res.body[0].id).toBe(2);
  });
});

describe('Orders', () => {
  let orderId;

  test('customer orders a car and it becomes reserved', async () => {
    const res = await request(app).post(`${API}/orders`).set(bearer(customer)).send({ carId: 1 });
    expect(res.status).toBe(201);
    orderId = res.body.id;
    expect((await request(app).get(`${API}/cars/1`)).body.status).toBe('reserved');
  });

  test('ordering a reserved car returns 409', async () => {
    const res = await request(app).post(`${API}/orders`).set(bearer(customer)).send({ carId: 1 });
    expect(res.status).toBe(409);
  });

  test('staff confirms the order and the car becomes sold', async () => {
    const res = await request(app).patch(`${API}/orders/${orderId}/status`).set(bearer(staff)).send({ status: 'confirmed' });
    expect(res.status).toBe(200);
    expect((await request(app).get(`${API}/cars/1`)).body.status).toBe('sold');
  });

  test('customer cancelling own pending order makes the car available again', async () => {
    const order = await request(app).post(`${API}/orders`).set(bearer(customer)).send({ carId: 3 });
    await request(app).patch(`${API}/orders/${order.body.id}/cancel`).set(bearer(customer)).expect(200);
    expect((await request(app).get(`${API}/cars/3`)).body.status).toBe('available');
  });
});

describe('Test drives', () => {
  test('booking in the past returns 400', async () => {
    const res = await request(app).post(`${API}/test-drives`).set(bearer(customer)).send({ carId: 4, scheduledAt: futureDate(-1) });
    expect(res.status).toBe(400);
  });

  test('booking works, and the same car at the same time returns 409', async () => {
    const when = futureDate(2);
    const first = await request(app).post(`${API}/test-drives`).set(bearer(customer)).send({ carId: 4, scheduledAt: when });
    expect(first.status).toBe(201);
    const second = await request(app).post(`${API}/test-drives`).set(bearer(customer)).send({ carId: 4, scheduledAt: when });
    expect(second.status).toBe(409);
  });

  test('staff approves a test drive and the customer is notified', async () => {
    const list = await request(app).get(`${API}/test-drives`).set(bearer(staff));
    const id = list.body[0].id;
    await request(app).patch(`${API}/test-drives/${id}/status`).set(bearer(staff)).send({ status: 'approved' }).expect(200);
    const notes = await request(app).get(`${API}/notifications`).set(bearer(customer));
    expect(notes.body.some((n) => n.message.includes('approved'))).toBe(true);
  });

  test('background job cancels old pending test drives', async () => {
    await pool.query(
      "INSERT INTO test_drives (user_id, car_id, scheduled_at) VALUES ((SELECT id FROM users WHERE email = 'customer@showroom.com'), 5, now() - interval '1 day')"
    );
    const cancelled = await expireOldTestDrives();
    expect(cancelled).toBeGreaterThanOrEqual(1);
  });
});

describe('Dashboard and users (RBAC)', () => {
  test('customer cannot see dashboard stats (403)', async () => {
    await request(app).get(`${API}/dashboard/stats`).set(bearer(customer)).expect(403);
  });

  test('staff can see dashboard stats', async () => {
    const res = await request(app).get(`${API}/dashboard/stats`).set(bearer(staff));
    expect(res.status).toBe(200);
    expect(res.body.totals.cars).toBeGreaterThan(0);
  });

  test('only admin can change roles', async () => {
    await request(app).patch(`${API}/users/3/role`).set(bearer(staff)).send({ role: 'staff' }).expect(403);
    const res = await request(app).patch(`${API}/users/3/role`).set(bearer(admin)).send({ role: 'staff' });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('staff');
  });
});

describe('Chatbot and support tickets', () => {
  test('chatbot recommends comfortable, performance, and reliable cars', async () => {
    const comfort = await request(app).post(`${API}/chatbot`).send({ message: 'I want a comfortable SUV' });
    expect(comfort.status).toBe(200);
    expect(comfort.body.cars.length).toBeGreaterThan(0);

    const perf = await request(app).post(`${API}/chatbot`).send({ message: 'Show me performance cars' });
    expect(perf.status).toBe(200);
    expect(perf.body.cars.some((c) => c.category === 'Coupe' || c.model === '320i')).toBe(true);

    const reliable = await request(app).post(`${API}/chatbot`).send({ message: 'Need a reliable everyday car' });
    expect(reliable.status).toBe(200);
    expect(reliable.body.cars.length).toBeGreaterThan(0);
  });

  test('chatbot answers FAQ and triggers support ticket flow', async () => {
    const faq = await request(app).post(`${API}/chatbot`).send({ message: 'How do I book a test drive?' });
    expect(faq.status).toBe(200);
    expect(faq.body.reply.toLowerCase()).toContain('test drive');

    const support = await request(app).post(`${API}/chatbot`).send({ message: 'I want to open a support ticket' });
    expect(support.status).toBe(200);
    expect(support.body.action).toBe('open_ticket');
  });

  test('customer opens a support ticket and staff replies to it', async () => {
    const created = await request(app)
      .post(`${API}/support-tickets`)
      .set(bearer(customer))
      .send({ subject: 'Delivery timing', message: 'How long does vehicle delivery take?' });
    expect(created.status).toBe(201);

    await request(app)
      .patch(`${API}/support-tickets/${created.body.id}/reply`)
      .set(bearer(customer))
      .send({ reply: 'Trying to reply myself' })
      .expect(403);

    const replied = await request(app)
      .patch(`${API}/support-tickets/${created.body.id}/reply`)
      .set(bearer(staff))
      .send({ reply: 'Delivery takes 2–3 business days after order confirmation.', status: 'answered' });
    expect(replied.status).toBe(200);
    expect(replied.body.status).toBe('answered');

    const mine = await request(app).get(`${API}/support-tickets`).set(bearer(customer));
    expect(mine.body.some((t) => t.id === created.body.id && t.reply.includes('2–3 business days'))).toBe(true);
  });
});
