import type { FoodCategory } from '../types.js';

/**
 * Food categories shown on the homepage. Every menu item belongs to exactly one,
 * through menu_items.category = slug. The list is fixed in code (not a table)
 * because it changes only when we change the app.
 */
export const FOOD_CATEGORIES: readonly FoodCategory[] = [
  { slug: 'biryani', name: 'Biryani', image: '/images/food/chicken-biryani.webp' },
  { slug: 'thali', name: 'Thali', image: '/images/food/thali.webp' },
  { slug: 'pizza', name: 'Pizza', image: '/images/food/pizza-margherita.webp' },
  { slug: 'burgers', name: 'Burgers', image: '/images/food/burger.webp' },
  { slug: 'south-indian', name: 'South Indian', image: '/images/food/dosa.webp' },
  { slug: 'chinese', name: 'Chinese', image: '/images/food/noodles.webp' },
  { slug: 'momos', name: 'Momos', image: '/images/food/momos.webp' },
  { slug: 'paneer', name: 'Paneer', image: '/images/food/paneer-tikka.webp' },
  { slug: 'curries', name: 'Curries', image: '/images/food/chicken-curry.webp' },
  { slug: 'snacks', name: 'Snacks', image: '/images/food/samosa.webp' },
  { slug: 'healthy', name: 'Healthy', image: '/images/food/salad-bowl.webp' },
  { slug: 'desserts', name: 'Desserts', image: '/images/food/cake-slice.webp' },
];

export const CATEGORY_SLUGS = FOOD_CATEGORIES.map((c) => c.slug) as [string, ...string[]];
