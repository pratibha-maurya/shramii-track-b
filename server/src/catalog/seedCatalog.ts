import { randomUUID } from 'node:crypto';
import type { Database } from '../db.js';

/**
 * Demo restaurants in Patna. All names are invented; photos are the bundled
 * Unsplash-licensed images in client/public/images/food (see CREDITS.md there).
 * Prices here are in rupees for readability and are stored in paise.
 */
interface SeedDish {
  name: string;
  description: string;
  category: string;
  section: string;
  price: number;
  veg: boolean;
  image?: string;
  bestseller?: boolean;
}

interface SeedRestaurant {
  slug: string;
  name: string;
  description: string;
  cuisines: string;
  image: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  ratingCount: number;
  costForTwo: number;
  deliveryMinutes: number;
  pureVeg: boolean;
  opensAt: string;
  closesAt: string;
  menu: SeedDish[];
}

const img = (name: string) => `/images/food/${name}.webp`;

export const SEED_RESTAURANTS: SeedRestaurant[] = [
  {
    slug: 'dum-darbar', name: 'Dum Darbar', cuisines: 'Biryani, Mughlai',
    description: 'Slow-cooked dum biryani and rich Mughlai curries, sealed and cooked the old way.',
    image: img('chicken-biryani'), area: 'Fraser Road', address: '14 Fraser Road, Patna 800001', lat: 25.6112, lng: 85.1416,
    rating: 4.5, ratingCount: 2140, costForTwo: 600, deliveryMinutes: 35, pureVeg: false, opensAt: '11:00', closesAt: '23:30',
    menu: [
      { name: 'Chicken Dum Biryani', description: 'Basmati rice and tender chicken, layered and slow-cooked on dum.', category: 'biryani', section: 'Biryani', price: 299, veg: false, image: img('chicken-biryani'), bestseller: true },
      { name: 'Mutton Biryani', description: 'Bone-in mutton pieces, saffron rice, fried onions.', category: 'biryani', section: 'Biryani', price: 389, veg: false },
      { name: 'Veg Dum Pulao', description: 'Fragrant rice with seasonal vegetables and whole spices.', category: 'biryani', section: 'Biryani', price: 229, veg: true, image: img('pulao') },
      { name: 'Chicken Tikka Masala', description: 'Charred chicken tikka in a creamy tomato gravy.', category: 'curries', section: 'Curries', price: 279, veg: false, image: img('chicken-curry'), bestseller: true },
      { name: 'Butter Chicken with Naan', description: 'Butter chicken served with two butter naans.', category: 'curries', section: 'Curries', price: 329, veg: false, image: img('chicken-naan') },
      { name: 'Paneer Tikka', description: 'Cottage cheese, peppers and onion, grilled in the tandoor.', category: 'paneer', section: 'Starters', price: 249, veg: true, image: img('paneer-tikka') },
      { name: 'Samosa (2 pcs)', description: 'Crisp pastry with spiced potato, with green chutney.', category: 'snacks', section: 'Starters', price: 69, veg: true, image: img('samosa-2') },
    ],
  },
  {
    slug: 'slice-of-patna', name: 'Slice of Patna', cuisines: 'Pizza, Italian',
    description: 'Hand-stretched pizzas baked hot, open late for midnight cravings.',
    image: img('pizza-table'), area: 'Boring Road', address: '22 Boring Road, Patna 800001', lat: 25.6125, lng: 85.1167,
    rating: 4.3, ratingCount: 1380, costForTwo: 700, deliveryMinutes: 30, pureVeg: false, opensAt: '12:00', closesAt: '00:30',
    menu: [
      { name: 'Classic Margherita', description: 'Tomato sauce, mozzarella, fresh basil.', category: 'pizza', section: 'Pizzas', price: 249, veg: true, image: img('pizza-margherita'), bestseller: true },
      { name: 'Chicken Sausage Supreme', description: 'Chicken sausage, mushrooms, olives and peppers.', category: 'pizza', section: 'Pizzas', price: 399, veg: false, image: img('pizza-loaded') },
      { name: 'Farmhouse Veggie', description: 'Onion, capsicum, sweet corn, mushroom and tomato.', category: 'pizza', section: 'Pizzas', price: 329, veg: true },
      { name: 'Garlic Breadsticks', description: 'Baked breadsticks with garlic butter and herbs.', category: 'snacks', section: 'Sides', price: 129, veg: true },
      { name: 'Chocolate Lava Cake', description: 'Warm chocolate cake with a molten centre.', category: 'desserts', section: 'Desserts', price: 129, veg: true, image: img('cake-slice') },
    ],
  },
  {
    slug: 'stack-and-grill', name: 'Stack & Grill', cuisines: 'Burgers, Fast Food',
    description: 'Big grilled burgers, crisp fries and combo meals.',
    image: img('burger'), area: 'Patliputra Colony', address: '5 Patliputra Colony, Patna 800013', lat: 25.6236, lng: 85.1005,
    rating: 4.1, ratingCount: 960, costForTwo: 450, deliveryMinutes: 25, pureVeg: false, opensAt: '11:00', closesAt: '23:00',
    menu: [
      { name: 'Crispy Chicken Burger', description: 'Crumb-fried chicken, lettuce, tomato and house mayo.', category: 'burgers', section: 'Burgers', price: 179, veg: false, image: img('burger'), bestseller: true },
      { name: 'Paneer Crunch Burger', description: 'Spiced paneer patty with onion and mint mayo.', category: 'burgers', section: 'Burgers', price: 149, veg: true },
      { name: 'Burger Meal Combo', description: 'Any chicken burger with fries and a cold drink.', category: 'burgers', section: 'Combos', price: 299, veg: false },
      { name: 'Masala Fries', description: 'Crisp fries tossed in peri-peri masala.', category: 'snacks', section: 'Sides', price: 99, veg: true },
    ],
  },
  {
    slug: 'annapurna-thali-house', name: 'Annapurna Thali House', cuisines: 'North Indian, Thali',
    description: 'Pure vegetarian thalis with fresh rotis, dal, sabzi and a sweet to finish.',
    image: img('thali'), area: 'Kankarbagh', address: '88 Kankarbagh Main Road, Patna 800020', lat: 25.5949, lng: 85.1636,
    rating: 4.6, ratingCount: 3210, costForTwo: 400, deliveryMinutes: 30, pureVeg: true, opensAt: '11:00', closesAt: '22:30',
    menu: [
      { name: 'Maharaja Thali', description: 'Two sabzis, paneer, dal, rice, four rotis, raita and a sweet.', category: 'thali', section: 'Thalis', price: 249, veg: true, image: img('thali-steel'), bestseller: true },
      { name: 'Bihari Thali', description: 'Dal, aloo bhujia, chokha, rice, rotis and achar.', category: 'thali', section: 'Thalis', price: 199, veg: true, image: img('thali-2') },
      { name: 'Mini Thali', description: 'One sabzi, dal, rice and two rotis.', category: 'thali', section: 'Thalis', price: 149, veg: true, image: img('thali') },
      { name: 'Paneer Butter Masala with Naan', description: 'Paneer in a buttery tomato gravy with two naans.', category: 'paneer', section: 'Main course', price: 229, veg: true, image: img('paneer-naan') },
      { name: 'Samosa Chaat', description: 'Crushed samosa with chole, curd and chutneys.', category: 'snacks', section: 'Chaat', price: 79, veg: true, image: img('samosa') },
      { name: 'Mithai Platter', description: 'Four assorted Indian sweets.', category: 'desserts', section: 'Sweets', price: 99, veg: true, image: img('sweets') },
    ],
  },
  {
    slug: 'dakshin-express', name: 'Dakshin Express', cuisines: 'South Indian',
    description: 'Crisp dosas, soft idlis and South Indian meals from early morning.',
    image: img('dosa'), area: 'Rajendra Nagar', address: '3 Rajendra Nagar Road No. 6, Patna 800016', lat: 25.6038, lng: 85.1683,
    rating: 4.4, ratingCount: 1720, costForTwo: 300, deliveryMinutes: 20, pureVeg: true, opensAt: '07:00', closesAt: '22:00',
    menu: [
      { name: 'Masala Dosa', description: 'Crisp dosa with potato masala, sambar and chutneys.', category: 'south-indian', section: 'Dosas', price: 129, veg: true, image: img('dosa'), bestseller: true },
      { name: 'Ghee Roast Dosa', description: 'Thin dosa roasted in ghee, served on banana leaf.', category: 'south-indian', section: 'Dosas', price: 149, veg: true, image: img('dosa-leaf') },
      { name: 'Idli Sambar (3 pcs)', description: 'Steamed rice cakes with sambar and coconut chutney.', category: 'south-indian', section: 'Breakfast', price: 89, veg: true, image: img('idli-coffee') },
      { name: 'South Indian Meals', description: 'Rice, sambar, rasam, poriyal, papad and payasam on a leaf.', category: 'thali', section: 'Meals', price: 179, veg: true, image: img('south-indian-meal') },
    ],
  },
  {
    slug: 'wok-and-roll', name: 'Wok & Roll', cuisines: 'Chinese, Momos',
    description: 'Wok-tossed noodles, Indo-Chinese starters and steamed momos.',
    image: img('noodles'), area: 'Ashok Rajpath', address: '41 Ashok Rajpath, Patna 800004', lat: 25.6177, lng: 85.1631,
    rating: 4.2, ratingCount: 1105, costForTwo: 500, deliveryMinutes: 30, pureVeg: false, opensAt: '12:00', closesAt: '23:00',
    menu: [
      { name: 'Veg Hakka Noodles', description: 'Noodles tossed with cabbage, carrot and spring onion.', category: 'chinese', section: 'Noodles', price: 179, veg: true, image: img('noodles-veg'), bestseller: true },
      { name: 'Chicken Hakka Noodles', description: 'Wok-tossed noodles with shredded chicken.', category: 'chinese', section: 'Noodles', price: 219, veg: false, image: img('noodles') },
      { name: 'Steamed Veg Momos (8 pcs)', description: 'Thin dumplings filled with vegetables, with red chutney.', category: 'momos', section: 'Momos', price: 129, veg: true, image: img('momos') },
      { name: 'Chicken Momos (8 pcs)', description: 'Juicy chicken dumplings with spicy dip.', category: 'momos', section: 'Momos', price: 159, veg: false, image: img('momos-2'), bestseller: true },
      { name: 'Chilli Paneer', description: 'Paneer cubes tossed with peppers in a hot-sour sauce.', category: 'chinese', section: 'Starters', price: 229, veg: true },
    ],
  },
  {
    slug: 'green-bowl-co', name: 'Green Bowl Co.', cuisines: 'Healthy, Salads',
    description: 'Fresh salads and protein bowls, made to order.',
    image: img('salad-bowl'), area: 'Bailey Road', address: '9 Bailey Road, Patna 800014', lat: 25.6074, lng: 85.0838,
    rating: 4.3, ratingCount: 640, costForTwo: 550, deliveryMinutes: 25, pureVeg: false, opensAt: '08:00', closesAt: '21:00',
    menu: [
      { name: 'Sprout Salad', description: 'Moong sprouts, cucumber, tomato, lemon and chaat masala.', category: 'healthy', section: 'Salads', price: 189, veg: true, image: img('salad'), bestseller: true },
      { name: 'Quinoa Power Bowl', description: 'Quinoa, chickpeas, greens, seeds and a citrus dressing.', category: 'healthy', section: 'Bowls', price: 279, veg: true, image: img('salad-bowl') },
      { name: 'Grilled Chicken Bowl', description: 'Herb chicken, brown rice, greens and hummus.', category: 'healthy', section: 'Bowls', price: 299, veg: false },
      { name: 'Paneer Tikka Salad', description: 'Grilled paneer tikka over crunchy greens.', category: 'paneer', section: 'Salads', price: 249, veg: true, image: img('paneer-tikka') },
    ],
  },
  {
    slug: 'sweet-tooth-bakery', name: 'Sweet Tooth Bakery', cuisines: 'Desserts, Bakery',
    description: 'Celebration cakes, pastries and Indian sweets.',
    image: img('cake'), area: 'Gandhi Maidan', address: '2 Exhibition Road, Gandhi Maidan, Patna 800001', lat: 25.6177, lng: 85.145,
    rating: 4.5, ratingCount: 870, costForTwo: 350, deliveryMinutes: 30, pureVeg: true, opensAt: '10:00', closesAt: '22:00',
    menu: [
      { name: 'Chocolate Truffle Cake (500 g)', description: 'Layers of chocolate sponge and truffle ganache.', category: 'desserts', section: 'Cakes', price: 549, veg: true, image: img('cake'), bestseller: true },
      { name: 'Chocolate Pastry', description: 'A single slice of rich chocolate cake.', category: 'desserts', section: 'Pastries', price: 119, veg: true, image: img('cake-slice') },
      { name: 'Assorted Mithai Box', description: 'Twelve pieces of mixed Indian sweets.', category: 'desserts', section: 'Sweets', price: 299, veg: true, image: img('sweets') },
    ],
  },
  {
    slug: 'night-owl-kitchen', name: 'Night Owl Kitchen', cuisines: 'Biryani, North Indian',
    description: 'Late-night biryani and curries, from evening till 3 am.',
    image: img('pulao'), area: 'Kankarbagh', address: '17 Kankarbagh Colony, Patna 800020', lat: 25.5895, lng: 85.1569,
    rating: 4.0, ratingCount: 520, costForTwo: 500, deliveryMinutes: 40, pureVeg: false, opensAt: '19:00', closesAt: '03:00',
    menu: [
      { name: 'Midnight Chicken Biryani', description: 'Spicy chicken biryani with raita.', category: 'biryani', section: 'Biryani', price: 279, veg: false, image: img('chicken-biryani'), bestseller: true },
      { name: 'Paneer Pulao', description: 'Rice cooked with paneer cubes and whole spices.', category: 'biryani', section: 'Biryani', price: 219, veg: true, image: img('pulao') },
      { name: 'Chicken Curry with Naan', description: 'Home-style chicken curry and two naans.', category: 'curries', section: 'Curries', price: 289, veg: false, image: img('chicken-naan') },
    ],
  },
];

/** Inserts the demo restaurants once, when the table is empty. Runs in one transaction. */
export function seedCatalog(db: Database): void {
  const { count } = db.sql.prepare('SELECT COUNT(*) AS count FROM restaurants').get() as { count: number };
  if (count > 0) return;

  const insertRestaurant = db.sql.prepare(
    `INSERT INTO restaurants (id, slug, name, description, cuisines, image, area, address, city, lat, lng, rating,
       rating_count, cost_for_two, delivery_minutes, pure_veg, opens_at, closes_at, created_at)
     VALUES (:id, :slug, :name, :description, :cuisines, :image, :area, :address, 'Patna', :lat, :lng, :rating,
       :ratingCount, :costForTwo, :deliveryMinutes, :pureVeg, :opensAt, :closesAt, :createdAt)`,
  );
  const insertDish = db.sql.prepare(
    `INSERT INTO menu_items (id, restaurant_id, name, description, category, section, price, is_veg, image,
       is_bestseller, sort_order, created_at)
     VALUES (:id, :restaurantId, :name, :description, :category, :section, :price, :isVeg, :image,
       :bestseller, :sortOrder, :createdAt)`,
  );
  const createdAt = new Date().toISOString();

  db.transaction(() => {
    for (const { menu, ...r } of SEED_RESTAURANTS) {
      const restaurantId = randomUUID();
      insertRestaurant.run({ ...r, id: restaurantId, costForTwo: r.costForTwo * 100, pureVeg: r.pureVeg ? 1 : 0, createdAt });
      menu.forEach((dish, i) => {
        insertDish.run({
          id: randomUUID(),
          restaurantId,
          name: dish.name,
          description: dish.description,
          category: dish.category,
          section: dish.section,
          price: dish.price * 100,
          isVeg: dish.veg ? 1 : 0,
          image: dish.image ?? null,
          bestseller: dish.bestseller ? 1 : 0,
          sortOrder: i,
          createdAt,
        });
      });
    }
  });
}
