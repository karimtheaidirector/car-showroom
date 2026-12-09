// Simple rule-based showroom assistant: recommends live cars, answers FAQs, or opens a support ticket
const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const validate = require('../middleware/validate');
const { CAR_FIELDS, CAR_JOINS } = require('../utils/sql');

const FAQS = [
  {
    keywords: ['test drive', 'drive', 'appointment', 'schedule'],
    answer: 'You can book a test drive on any non-sold car page by picking a future date and time (1-hour buffer per car). You can cancel anytime from My Account.',
  },
  {
    keywords: ['buy', 'order', 'reserve', 'purchase', 'cancel'],
    answer: 'Click "Buy / Reserve Car" on any available car to place an order and reserve it immediately. Staff confirm orders to complete the sale, or you can cancel pending orders from My Account.',
  },
  {
    keywords: ['favorite', 'save', 'wishlist'],
    answer: 'Click "Save to Favorites" on any vehicle details page to bookmark it in your My Account page.',
  },
  {
    keywords: ['hour', 'open', 'location', 'warranty', 'inspect', 'financing', 'payment'],
    answer: 'Apex Auto Showroom is open Sun–Thu, 9:00 AM–8:00 PM. Every vehicle passes a multi-point inspection with verified mileage. For financing quotes, open a support ticket and our staff will reply directly.',
  },
  {
    keywords: ['account', 'register', 'login', 'sign'],
    answer: 'Create a free Customer account via Register to save favorites, book test drives, reserve cars, and open support tickets with staff.',
  },
];

async function findCars(whereSql, params, orderSql = 'c.price DESC') {
  const result = await pool.query(
    `SELECT ${CAR_FIELDS} ${CAR_JOINS}
     WHERE c.status = 'available' ${whereSql ? `AND (${whereSql})` : ''}
     ORDER BY ${orderSql} LIMIT 3`,
    params
  );
  return result.rows;
}

router.post('/', validate(z.object({ message: z.string().min(1).max(500) })), async (req, res) => {
  const text = req.body.message.trim().toLowerCase();

  // 1) Support ticket intent
  if (/(support|ticket|human|staff|agent|representative|contact|help me|problem|issue)/.test(text)) {
    return res.json({
      reply: 'I can connect you with our staff team. Fill out the quick support form below and a staff member or admin will reply to you here.',
      action: 'open_ticket',
      cars: [],
    });
  }

  // Optional max price filter if user mentions e.g. "under 35000" or "below $40,000"
  const priceMatch = text.match(/(?:under|below|max|less than)\s*\$?([\d,]+)/);
  const maxPrice = priceMatch ? Number(priceMatch[1].replaceAll(',', '')) : null;
  const priceClause = maxPrice ? 'c.price <= $1' : '';
  const priceParams = maxPrice ? [maxPrice] : [];

  // 2) Car recommendation intents: comfortable, performance, reliable everyday, or specific category/brand
  if (/(comfort|comfortable|luxury|smooth|family|spacious|suv)/.test(text)) {
    const clause = [priceClause, "cat.name IN ('SUV', 'Sedan')"].filter(Boolean).join(' AND ');
    const cars = await findCars(clause, priceParams, 'c.price DESC');
    return res.json({
      reply: cars.length
        ? 'For comfort and smooth driving, I recommend these spacious sedans and luxury SUVs from our available inventory:'
        : 'No available comfort SUVs or sedans matched that budget right now.',
      cars,
    });
  }

  if (/(perform|performance|fast|sport|sporty|speed|power|coupe|track)/.test(text)) {
    const clause = [priceClause, "(cat.name = 'Coupe' OR c.model IN ('M4', 'A5', '320i'))"].filter(Boolean).join(' AND ');
    const cars = await findCars(clause, priceParams, 'c.price DESC');
    return res.json({
      reply: cars.length
        ? 'For thrilling performance and sharp handling, check out these sporty coupes and executive sedans:'
        : 'No available performance vehicles matched that filter right now.',
      cars,
    });
  }

  if (/(reliab|reliable|everyday|daily|commute|econom|budget|affordable|hatchback|cheap)/.test(text)) {
    const clause = [priceClause, "(b.name IN ('Toyota', 'Hyundai', 'Kia') OR cat.name IN ('Hatchback', 'Sedan'))"].filter(Boolean).join(' AND ');
    const cars = await findCars(clause, priceParams, 'c.price ASC');
    return res.json({
      reply: cars.length
        ? 'For a reliable everyday ride with great value and efficiency, these available cars are ideal:'
        : 'No available everyday vehicles matched that budget right now.',
      cars,
    });
  }

  if (/(recommend|suggest|car|sedan|toyota|bmw|mercedes|hyundai|kia|audi)/.test(text) || maxPrice) {
    const brands = ['toyota', 'bmw', 'mercedes-benz', 'mercedes', 'hyundai', 'kia', 'audi'];
    const matchedBrand = brands.find((b) => text.includes(b));
    const params = [...priceParams];
    const parts = priceClause ? [priceClause] : [];
    if (matchedBrand) {
      params.push(`%${matchedBrand === 'mercedes' ? 'mercedes-benz' : matchedBrand}%`);
      parts.push(`b.name ILIKE $${params.length}`);
    }
    const cars = await findCars(parts.join(' AND '), params, 'c.created_at DESC');
    return res.json({
      reply: cars.length
        ? 'Here are available vehicles from our showroom matching your request:'
        : 'I could not find an available vehicle matching those criteria.',
      cars,
    });
  }

  // 3) FAQ answers
  const faq = FAQS.find((item) => item.keywords.some((kw) => text.includes(kw)));
  if (faq) return res.json({ reply: faq.answer, cars: [] });

  // 4) Greeting or fallback
  if (/^(hi|hello|hey|good\s)/.test(text)) {
    return res.json({
      reply: 'Hello! I am the Apex Auto assistant. Ask me to recommend a comfortable, performance, or reliable everyday car, ask an FAQ question, or say "open support ticket" to reach our staff.',
      cars: [],
    });
  }

  return res.json({
    reply: 'I can recommend cars (try "comfortable", "performance", or "reliable everyday"), answer showroom FAQs (test drives, buying, hours), or open a support ticket for staff assistance.',
    cars: [],
  });
});

module.exports = router;
