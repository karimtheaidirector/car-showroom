// Fills the database with demo data: npm run seed  (it first DELETES existing data)
const bcrypt = require('bcryptjs');
const pool = require('./db');

const brands = ['Toyota', 'BMW', 'Mercedes-Benz', 'Hyundai', 'Kia', 'Audi'];
const categories = ['Sedan', 'SUV', 'Hatchback', 'Coupe'];

// [brand, category, model, year, price, mileage, color, description, imageUrl]
// Every car's year, body style, color, and description matches its verified photo
const cars = [
  [
    'Toyota', 'Sedan', 'Camry', 2025, 31500, 1200, 'Black',
    '2025 Toyota Camry LE (XV80) hybrid sedan in Midnight Black Metallic, showroom condition.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/2025_Toyota_Camry_LE_Las_Vegas_2025.jpg/960px-2025_Toyota_Camry_LE_Las_Vegas_2025.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'Toyota', 'SUV', 'RAV4', 2025, 38500, 1500, 'Grey',
    '2025 Toyota RAV4 Hybrid Adventure AWD in Magnetic Grey with black alloy wheels.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/2025_Toyota_RAV4_Hybrid_Adventure.jpg/960px-2025_Toyota_RAV4_Hybrid_Adventure.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'Toyota', 'Hatchback', 'Yaris', 2022, 19500, 24000, 'White',
    '2022 Toyota Yaris Hybrid (XP210) 5-door hatchback in Pearl White, fuel-efficient city drive.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/2020-2024_Toyota_Yaris_Hybrid.jpg/960px-2020-2024_Toyota_Yaris_Hybrid.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'BMW', 'Sedan', '320i', 2023, 43500, 12000, 'Black',
    '2023 BMW 320i (G20) executive sedan in Black Sapphire Metallic with LED headlights.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/BMW_G20_320i_Black_Sapphire_Metallic_%281%29.jpg/960px-BMW_G20_320i_Black_Sapphire_Metallic_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'BMW', 'SUV', 'X5', 2022, 66000, 16000, 'Black',
    '2022 BMW X5 xDrive (G05) luxury SUV in Black with panoramic roof and driver assistance.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/BMW_X5_%28G05%29_China.jpg/960px-BMW_X5_%28G05%29_China.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'BMW', 'Coupe', 'M4', 2022, 79000, 9500, 'White',
    '2022 BMW M4 Competition (G82) twin-turbo coupe in Alpine White with carbon roof and black forged wheels.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/BMW_M4_%28G82%29_Competition_1X7A6103.jpg/960px-BMW_M4_%28G82%29_Competition_1X7A6103.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'Mercedes-Benz', 'Sedan', 'C200', 2022, 47000, 14000, 'Red',
    '2022 Mercedes-Benz C200 Avantgarde (W206) in Patagonia Red Metallic with AMG-line styling.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Mercedes-Benz_C200_AVANTGARDE_%28W206%29_front.jpg/960px-Mercedes-Benz_C200_AVANTGARDE_%28W206%29_front.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'Mercedes-Benz', 'SUV', 'GLE 350', 2020, 58000, 32000, 'White',
    '2020 Mercedes-Benz GLE 350 4MATIC (W167) luxury SUV in Polar White, well-maintained.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/2020_Mercedes-Benz_GLE_350_4Matic_front_6.16.19.jpg/960px-2020_Mercedes-Benz_GLE_350_4Matic_front_6.16.19.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'Hyundai', 'Sedan', 'Elantra', 2021, 21500, 28000, 'Grey',
    '2021 Hyundai Elantra (CN7) compact sedan in Cyber Grey with sharp parametric styling.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Hyundai_Elantra_CN7.jpg/960px-Hyundai_Elantra_CN7.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'Hyundai', 'SUV', 'Tucson', 2022, 33500, 19000, 'Blue',
    '2022 Hyundai Tucson Plug-in Hybrid (NX4) AWD SUV in Deep Sea Blue.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Hyundai_Tucson_%28NX4%29_PHEV_IMG_4375.jpg/960px-Hyundai_Tucson_%28NX4%29_PHEV_IMG_4375.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'Kia', 'Hatchback', 'Rio', 2021, 16500, 31000, 'Black',
    '2021 Kia Rio (YB Facelift) 5-door hatchback in Aurora Black Pearl with alloy wheels.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Kia_Rio_%28YB%29_FL_IMG_5315.jpg/960px-Kia_Rio_%28YB%29_FL_IMG_5315.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
  [
    'Audi', 'Coupe', 'A5', 2022, 49500, 13500, 'Grey',
    '2022 Audi A5 S-Line Coupe (F5 Facelift) in Daytona Grey with Matrix LED headlights.',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Audi_A5_Coupe_F5_Facelift_1X7A0301.jpg/960px-Audi_A5_Coupe_F5_Facelift_1X7A0301.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  ],
];

async function seed() {
  await pool.query(
    'TRUNCATE notifications, refresh_tokens, support_tickets, orders, test_drives, favorites, cars, categories, brands, users RESTART IDENTITY CASCADE'
  );

  const users = [
    ['Admin User', 'admin@showroom.com', 'Admin123!', 'admin'],
    ['Staff User', 'staff@showroom.com', 'Staff123!', 'staff'],
    ['Customer User', 'customer@showroom.com', 'Customer123!', 'customer'],
  ];
  for (const [name, email, password, role] of users) {
    const hash = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4)', [name, email, hash, role]);
  }

  for (const name of brands) await pool.query('INSERT INTO brands (name) VALUES ($1)', [name]);
  for (const name of categories) await pool.query('INSERT INTO categories (name) VALUES ($1)', [name]);

  for (const [brand, category, model, year, price, mileage, color, description, image] of cars) {
    await pool.query(
      `INSERT INTO cars (brand_id, category_id, model, year, price, mileage, color, description, image_url)
       VALUES ((SELECT id FROM brands WHERE name = $1), (SELECT id FROM categories WHERE name = $2), $3,$4,$5,$6,$7,$8,$9)`,
      [brand, category, model, year, price, mileage, color, description, image]
    );
  }

  await pool.query(
    `INSERT INTO support_tickets (user_id, subject, message)
     VALUES ((SELECT id FROM users WHERE email = 'customer@showroom.com'), $1, $2)`,
    ['Financing & warranty inquiry', 'Do you offer monthly installment plans and warranty coverage on the 2025 Toyota Camry?']
  );
}

module.exports = { seed };

if (require.main === module) {
  seed()
    .then(() => console.log('Seed done'))
    .catch((err) => { console.error(err); process.exitCode = 1; })
    .finally(() => pool.end());
}
