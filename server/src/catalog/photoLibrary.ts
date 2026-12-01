/**
 * The bundled, free-licence photos restaurant owners can choose from (files in client/public/images/food,
 * credits in CREDITS.md there). Owners pick from this list instead of uploading: uploads would be lost on
 * every restart of a free host, and a fixed list means no untrusted files are ever served.
 */
export interface Photo {
  path: string;
  label: string;
}

const photo = (file: string, label: string): Photo => ({ path: `/images/food/${file}.webp`, label });

export const PHOTO_LIBRARY: readonly Photo[] = [
  photo('chicken-biryani', 'Chicken biryani'),
  photo('pulao', 'Pulao'),
  photo('thali', 'Thali'),
  photo('thali-2', 'Thali (second)'),
  photo('thali-steel', 'Thali on steel plate'),
  photo('south-indian-meal', 'South Indian meal'),
  photo('dosa', 'Masala dosa'),
  photo('dosa-leaf', 'Dosa on banana leaf'),
  photo('idli-coffee', 'Idli'),
  photo('pizza-margherita', 'Margherita pizza'),
  photo('pizza-loaded', 'Loaded pizza'),
  photo('pizza-table', 'Pizzas on a table'),
  photo('burger', 'Burger'),
  photo('noodles', 'Noodles'),
  photo('noodles-veg', 'Veg noodles'),
  photo('momos', 'Momos'),
  photo('momos-2', 'Momos (second)'),
  photo('paneer-tikka', 'Paneer tikka'),
  photo('paneer-naan', 'Paneer with naan'),
  photo('chicken-curry', 'Chicken curry'),
  photo('chicken-naan', 'Chicken curry with naan'),
  photo('samosa', 'Samosa'),
  photo('samosa-2', 'Samosa (second)'),
  photo('salad', 'Salad'),
  photo('salad-bowl', 'Salad bowl'),
  photo('cake', 'Chocolate cake'),
  photo('cake-slice', 'Cake slice'),
  photo('sweets', 'Indian sweets'),
  photo('dining', 'Dining room'),
];

export const PHOTO_PATHS = PHOTO_LIBRARY.map((p) => p.path) as [string, ...string[]];
