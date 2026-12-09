// Shared SQL pieces so the car query is written only once
const CAR_FIELDS = `c.id, c.brand_id, c.category_id, c.model, c.year, c.price::float AS price,
  c.mileage, c.color, c.description, c.image_url, c.status, b.name AS brand, cat.name AS category`;

const CAR_JOINS = `FROM cars c JOIN brands b ON b.id = c.brand_id JOIN categories cat ON cat.id = c.category_id`;

module.exports = { CAR_FIELDS, CAR_JOINS };
