import { scaleNutrients } from "./nutrition";
import type { Food, Nutrients } from "./types";

type FoodRow = [
  name: string,
  category: string,
  servingGrams: number,
  servingLabel: string,
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  fiber: number,
  sugar: number,
  sodium: number,
  potassium: number,
  calcium: number,
  iron: number,
  vitaminC: number,
  vitaminD: number,
];

const rows: FoodRow[] = [
  ["Banana", "Fruit", 118, "1 medium", 89, 1.1, 22.8, 0.3, 2.6, 12.2, 1, 358, 5, 0.3, 8.7, 0],
  ["Apple", "Fruit", 182, "1 medium", 52, 0.3, 13.8, 0.2, 2.4, 10.4, 1, 107, 6, 0.1, 4.6, 0],
  ["Blueberries", "Fruit", 100, "1 handful", 57, 0.7, 14.5, 0.3, 2.4, 10, 1, 77, 6, 0.3, 9.7, 0],
  ["Strawberries", "Fruit", 100, "1 cup, sliced", 32, 0.7, 7.7, 0.3, 2, 4.9, 1, 153, 16, 0.4, 58.8, 0],
  ["Orange", "Fruit", 131, "1 medium", 47, 0.9, 11.8, 0.1, 2.4, 9.4, 0, 181, 40, 0.1, 53.2, 0],
  ["Mango", "Fruit", 165, "1 cup", 60, 0.8, 15, 0.4, 1.6, 13.7, 1, 168, 11, 0.2, 36.4, 0],
  ["Grapes", "Fruit", 100, "1 handful", 69, 0.7, 18.1, 0.2, 0.9, 15.5, 2, 191, 10, 0.4, 3.2, 0],
  ["Pineapple", "Fruit", 165, "1 cup", 50, 0.5, 13.1, 0.1, 1.4, 9.9, 1, 109, 13, 0.3, 47.8, 0],
  ["Avocado", "Fruit", 100, "Half", 160, 2, 8.5, 14.7, 6.7, 0.7, 7, 485, 12, 0.6, 10, 0],
  ["Broccoli", "Vegetable", 100, "1 cup, chopped", 34, 2.8, 6.6, 0.4, 2.6, 1.7, 33, 316, 47, 0.7, 89.2, 0],
  ["Spinach", "Vegetable", 100, "2 cups, raw", 23, 2.9, 3.6, 0.4, 2.2, 0.4, 79, 558, 99, 2.7, 28.1, 0],
  ["Kale", "Vegetable", 100, "2 cups, chopped", 35, 2.9, 4.4, 1.5, 4.1, 0.8, 53, 348, 254, 1.6, 120, 0],
  ["Sweet potato", "Vegetable", 150, "1 medium, baked", 86, 1.6, 20.1, 0.1, 3, 4.2, 55, 337, 30, 0.6, 2.4, 0],
  ["Potato", "Vegetable", 170, "1 medium, boiled", 77, 2, 17, 0.1, 2.2, 0.8, 6, 421, 12, 0.8, 19.7, 0],
  ["Tomato", "Vegetable", 120, "1 medium", 18, 0.9, 3.9, 0.2, 1.2, 2.6, 5, 237, 10, 0.3, 13.7, 0],
  ["Cucumber", "Vegetable", 100, "Half", 15, 0.7, 3.6, 0.1, 0.5, 1.7, 2, 147, 16, 0.3, 2.8, 0],
  ["Bell pepper", "Vegetable", 120, "1 medium", 26, 1, 6, 0.3, 2.1, 4.2, 3, 211, 10, 0.4, 127.7, 0],
  ["Carrot", "Vegetable", 60, "1 medium", 41, 0.9, 9.6, 0.2, 2.8, 4.7, 69, 320, 33, 0.3, 5.9, 0],
  ["Edamame", "Vegetable", 155, "1 cup", 121, 11.9, 8.9, 5.2, 5.2, 2.2, 6, 436, 63, 2.3, 9.2, 0],
  ["Sauerkraut", "Vegetable", 75, "Half cup", 19, 0.9, 4.3, 0.1, 2.9, 1.8, 661, 170, 30, 0.9, 0, 0],
  ["Kimchi", "Vegetable", 75, "Half cup", 15, 1.1, 2.4, 0.5, 1.6, 1.1, 498, 151, 33, 0.5, 0, 0],
  ["Chicken breast", "Protein", 170, "1 breast, cooked", 165, 31, 0, 3.6, 0, 0, 74, 256, 15, 1, 0, 0.1],
  ["Chicken thigh", "Protein", 110, "1 thigh, cooked", 209, 26, 0, 10.9, 0, 0, 88, 263, 13, 1.3, 0, 0.2],
  ["Turkey breast", "Protein", 85, "3 slices", 135, 29, 0, 1.5, 0, 0, 500, 250, 10, 0.9, 0, 0.1],
  ["Salmon", "Protein", 150, "1 fillet", 208, 20, 0, 13, 0, 0, 59, 363, 9, 0.3, 0, 11],
  ["Cod", "Protein", 180, "1 fillet", 82, 18, 0, 0.7, 0, 0, 54, 413, 16, 0.3, 0, 1],
  ["Tuna, canned", "Protein", 142, "1 can, drained", 132, 28, 0, 1.3, 0, 0, 247, 237, 10, 0.7, 0, 1.7],
  ["Sardines", "Protein", 90, "1 tin", 208, 24.6, 0, 11.5, 0, 0, 505, 397, 382, 2.9, 0, 4.8],
  ["Shrimp", "Protein", 100, "8 large, cooked", 99, 24, 0, 0.3, 0, 0, 111, 259, 70, 0.5, 0, 0.1],
  ["Sirloin steak", "Protein", 200, "1 steak, cooked", 271, 25, 0, 19, 0, 0, 58, 318, 20, 2.9, 0, 0.1],
  ["Ground beef, 85%", "Protein", 113, "1 patty, cooked", 250, 26, 0, 15, 0, 0, 75, 318, 18, 2.6, 0, 0.1],
  ["Egg", "Protein", 50, "1 large", 143, 12.6, 0.7, 9.5, 0, 0.4, 142, 126, 56, 1.8, 0, 2],
  ["Tofu, firm", "Protein", 100, "Half block", 144, 17.3, 2.8, 8.7, 2.3, 0.6, 14, 237, 683, 2.7, 0, 0],
  ["Tempeh", "Protein", 100, "Half block", 195, 20.3, 7.6, 11.4, 5.2, 0, 9, 412, 111, 2.7, 0, 0],
  ["Lentils, cooked", "Protein", 198, "1 cup", 116, 9, 20.1, 0.4, 7.9, 1.8, 2, 369, 19, 3.3, 1.5, 0],
  ["Black beans, cooked", "Protein", 172, "1 cup", 132, 8.9, 23.7, 0.5, 8.7, 0.3, 1, 355, 27, 2.1, 0, 0],
  ["Chickpeas, cooked", "Protein", 164, "1 cup", 164, 8.9, 27.4, 2.6, 7.6, 4.8, 7, 291, 49, 2.9, 1.3, 0],
  ["Greek yogurt, 2%", "Dairy", 245, "1 cup", 73, 10, 3.9, 1.9, 0, 3.2, 34, 141, 110, 0.1, 0, 0.1],
  ["Skyr", "Dairy", 200, "1 cup", 63, 11, 4, 0, 0, 4, 45, 150, 100, 0.1, 0, 0],
  ["Cottage cheese, 2%", "Dairy", 226, "1 cup", 84, 11, 4.3, 2.3, 0, 4.1, 321, 125, 83, 0.1, 0, 0.1],
  ["Cheddar", "Dairy", 28, "1 slice", 403, 25, 1.3, 33, 0, 0.5, 653, 98, 721, 0.7, 0, 0.3],
  ["Whole milk", "Dairy", 244, "1 cup", 61, 3.2, 4.8, 3.3, 0, 5.1, 43, 132, 113, 0.1, 0, 1.3],
  ["Oat milk", "Dairy", 240, "1 cup", 45, 1, 6.6, 1.5, 0.8, 3.3, 47, 120, 120, 0.2, 0, 1.1],
  ["Whey protein", "Protein", 30, "1 scoop", 400, 80, 10, 6, 1, 4, 300, 500, 400, 1, 0, 0],
  ["Oats", "Grains", 40, "Half cup, dry", 389, 16.9, 66.3, 6.9, 10.6, 1, 2, 429, 54, 4.7, 0, 0],
  ["White rice, cooked", "Grains", 158, "1 cup", 130, 2.7, 28.2, 0.3, 0.4, 0.1, 1, 35, 10, 0.2, 0, 0],
  ["Brown rice, cooked", "Grains", 195, "1 cup", 123, 2.7, 25.6, 1, 0.8, 0.2, 4, 86, 3, 0.5, 0, 0],
  ["Pasta, cooked", "Grains", 140, "1 cup", 158, 5.8, 30.9, 0.9, 1.8, 0.6, 1, 44, 7, 0.5, 0, 0],
  ["Sourdough", "Grains", 50, "1 slice", 289, 11.7, 56.4, 1.7, 2.4, 3.6, 602, 117, 30, 3.5, 0, 0],
  ["Flour tortilla", "Grains", 49, "1 tortilla", 304, 8.2, 50.6, 7.9, 3.5, 3.1, 654, 162, 137, 3.6, 0, 0],
  ["Quinoa, cooked", "Grains", 185, "1 cup", 120, 4.4, 21.3, 1.9, 2.8, 0.9, 7, 172, 17, 1.5, 0, 0],
  ["Couscous, cooked", "Grains", 157, "1 cup", 112, 3.8, 23.2, 0.2, 1.4, 0.1, 5, 58, 8, 0.4, 0, 0],
  ["Rice cakes", "Grains", 18, "2 cakes", 387, 8.2, 81.5, 2.8, 4.2, 0.7, 300, 180, 11, 1.5, 0, 0],
  ["Granola", "Grains", 60, "Half cup", 471, 10.3, 64.2, 20, 6, 24, 26, 429, 76, 3.4, 0, 0],
  ["Olive oil", "Fats", 14, "1 tbsp", 884, 0, 0, 100, 0, 0, 2, 1, 1, 0.6, 0, 0],
  ["Butter", "Fats", 14, "1 tbsp", 717, 0.9, 0.1, 81.1, 0, 0.1, 11, 24, 24, 0, 0, 1.5],
  ["Peanut butter", "Fats", 32, "2 tbsp", 588, 25.1, 20, 50, 6, 9, 429, 649, 43, 1.9, 0, 0],
  ["Almonds", "Fats", 28, "1 handful", 579, 21.2, 21.6, 49.9, 12.5, 4.4, 1, 733, 269, 3.7, 0, 0],
  ["Walnuts", "Fats", 28, "1 handful", 654, 15.2, 13.7, 65.2, 6.7, 2.6, 2, 441, 98, 2.9, 1.3, 0],
  ["Mayonnaise", "Fats", 14, "1 tbsp", 680, 1, 1.3, 74.8, 0, 0.6, 635, 20, 8, 0.2, 0, 0.1],
  ["Hummus", "Pantry", 30, "2 tbsp", 166, 7.9, 14.3, 9.6, 6, 1.4, 379, 228, 38, 2.4, 0, 0],
  ["Soy sauce", "Pantry", 16, "1 tbsp", 53, 8.1, 4.9, 0.6, 0.8, 0.4, 5493, 435, 33, 1.5, 0, 0],
  ["Honey", "Pantry", 21, "1 tbsp", 304, 0.3, 82.4, 0, 0.2, 82.1, 4, 52, 6, 0.4, 0, 0],
  ["Dark chocolate, 70%", "Pantry", 20, "2 squares", 598, 7.8, 45.9, 42.6, 10.9, 24, 20, 715, 73, 11.9, 0, 0],
  ["Ketchup", "Pantry", 17, "1 tbsp", 101, 1.2, 25.8, 0.1, 0.3, 21.8, 907, 382, 15, 0.3, 4.1, 0],
  ["Protein bar", "Pantry", 60, "1 bar", 380, 30, 40, 12, 8, 8, 250, 350, 300, 4, 0, 0],
  ["Margherita pizza", "Dish", 220, "2 slices", 266, 11, 33, 9.7, 2.3, 3.6, 598, 172, 188, 2.3, 3, 0],
  ["Cheeseburger", "Dish", 200, "1 burger", 263, 13.2, 25.1, 12.5, 1.5, 4.8, 495, 210, 120, 2.2, 1, 0],
  ["Caesar salad", "Dish", 300, "1 bowl", 176, 8.6, 3.4, 14.6, 1.2, 1.2, 420, 250, 120, 1.1, 6, 0],
  ["Ramen bowl", "Dish", 500, "1 bowl", 104, 6.2, 12.7, 3, 1.2, 1.5, 430, 180, 25, 0.8, 2, 0],
  ["Salmon avocado roll", "Dish", 250, "8 pieces", 135, 5.4, 18.4, 4.4, 1.4, 2.8, 280, 190, 15, 0.5, 4, 2],
  ["Chicken curry with rice", "Dish", 400, "1 plate", 140, 7.4, 17, 4.4, 1.3, 2, 340, 190, 30, 0.9, 3, 0],
  ["Oatmeal with milk", "Dish", 300, "1 bowl", 95, 3.7, 15.3, 2.3, 1.8, 3.6, 50, 120, 65, 1, 0, 0.4],
  ["Chicken burrito", "Dish", 350, "1 burrito", 185, 10.4, 20.2, 7, 2.4, 2, 380, 250, 80, 1.6, 3, 0],
  ["Salmon nigiri", "Dish", 80, "2 pieces", 173, 9.7, 23.2, 4.2, 0.3, 3.5, 250, 150, 10, 0.4, 1, 4],
  ["Minestrone", "Dish", 350, "1 bowl", 43, 2.1, 6.6, 1, 1.5, 1.9, 280, 220, 40, 0.8, 5, 0],
  ["Poke bowl", "Dish", 400, "1 bowl", 158, 8, 20, 5, 1.5, 3, 330, 300, 30, 1, 5, 0],
  ["Chicken caesar wrap", "Dish", 250, "1 wrap", 220, 12, 18, 11, 1.4, 2, 480, 220, 80, 1.8, 4, 0],
  ["French fries", "Dish", 117, "1 medium", 312, 3.4, 41.4, 14.7, 3.8, 0.3, 210, 579, 20, 0.4, 6, 0],
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[%]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function nutrientsFrom(row: FoodRow): Nutrients {
  return {
    calories: row[4],
    protein: row[5],
    carbs: row[6],
    fat: row[7],
    fiber: row[8],
    sugar: row[9],
    sodium: row[10],
    potassium: row[11],
    calcium: row[12],
    iron: row[13],
    vitaminC: row[14],
    vitaminD: row[15],
  };
}

export const foods: Food[] = rows.map((row) => ({
  id: slugify(row[0]),
  name: row[0],
  category: row[1],
  servingGrams: row[2],
  servingLabel: row[3],
  nutrients: nutrientsFrom(row),
}));

export const foodById = new Map(foods.map((food) => [food.id, food]));

export const commonFoodIds = [
  "egg",
  "oats",
  "banana",
  "greek-yogurt-2",
  "chicken-breast",
  "white-rice-cooked",
  "avocado",
  "salmon",
];

export function foodServing(food: Food, grams: number): Nutrients {
  return scaleNutrients(food.nutrients, grams / 100);
}

export function searchFoods(query: string, limit = 30): Food[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return foods.slice(0, limit);
  const terms = normalized.split(/\s+/).filter(Boolean);
  return foods
    .map((food) => {
      const name = food.name.toLowerCase();
      const category = food.category.toLowerCase();
      let score = 100;
      if (name === normalized) score = 0;
      else if (name.startsWith(normalized)) score = 1;
      else if (name.includes(normalized)) score = 2;
      else if (terms.every((term) => name.includes(term))) score = 3;
      else if (category.includes(normalized)) score = 5;
      else score = 99;
      return { food, score };
    })
    .filter((item) => item.score < 99)
    .sort((a, b) => a.score - b.score || a.food.name.localeCompare(b.food.name))
    .slice(0, limit)
    .map((item) => item.food);
}

export function groupCommonFoods(ids: string[]): Food[] {
  return ids.map((id) => foodById.get(id)).filter((food): food is Food => Boolean(food));
}
