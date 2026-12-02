/**
 * Guess a category from an expense description, so people rarely have to pick one.
 * Keywords are lower-case and matched as whole words or word prefixes.
 */
const RULES: { category: string; words: string[] }[] = [
  { category: 'Transport', words: ['grab', 'taxi', 'uber', 'bus', 'train', 'mrt', 'lrt', 'ktm', 'ets', 'ferry', 'petrol', 'fuel', 'parking', 'toll', 'flight', 'airasia', 'mas', 'car rental', 'rental car', 'gojek', 'bolt', 'airport', 'shuttle'] },
  { category: 'Accommodation', words: ['hotel', 'airbnb', 'hostel', 'resort', 'villa', 'homestay', 'agoda', 'booking.com', 'room', 'lodge', 'chalet', 'stay'] },
  { category: 'Food & Drinks', words: ['dinner', 'lunch', 'breakfast', 'brunch', 'supper', 'food', 'eat', 'cafe', 'coffee', 'kopi', 'teh', 'tea', 'drinks', 'bar', 'beer', 'mamak', 'nasi', 'mee', 'char kway', 'seafood', 'bbq', 'steamboat', 'kfc', 'mcd', 'starbucks', 'restaurant', 'snack', 'dessert', 'boba'] },
  { category: 'Groceries', words: ['grocer', 'supermarket', 'market', 'aeon', 'tesco', 'lotus', 'jaya grocer', 'mydin', '7-eleven', '7eleven', 'family mart', 'familymart', 'water'] },
  { category: 'Activities & Tours', words: ['tour', 'ticket', 'entrance', 'admission', 'cable car', 'island hopping', 'snorkel', 'diving', 'museum', 'park', 'theme park', 'zoo', 'aquarium', 'massage', 'spa', 'hike', 'boat'] },
  { category: 'Entertainment', words: ['movie', 'cinema', 'gsc', 'tgv', 'karaoke', 'ktv', 'concert', 'netflix', 'spotify', 'game', 'bowling'] },
  { category: 'Shopping', words: ['shopping', 'souvenir', 'gift', 'clothes', 'shoes', 'mall', 'duty free', 'shopee', 'lazada'] },
  { category: 'Utilities', words: ['electric', 'tnb', 'water bill', 'wifi', 'internet', 'unifi', 'phone bill', 'sim', 'data plan', 'rent', 'gas', 'bill'] },
];

export function guessCategory(description: string): string | null {
  const text = ` ${description.toLowerCase().replace(/[^a-z0-9.\- ]+/g, ' ')} `;
  if (text.trim().length < 2) return null;
  for (const rule of RULES) {
    if (rule.words.some((w) => text.includes(` ${w}`))) return rule.category;
  }
  return null;
}
