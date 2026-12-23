/**
 * Published values for the same kind of dish, used to check a home dish built from its ingredients.
 * Only dishes cooked the same way are listed: a US kung pao with celery or a plain congee is not a
 * reference for ours. Values differ by recipe, so the check is a band (see domain tests), not a match.
 * AUSNUT entries are Australian survey recipes; USDA entries are FNDDS mixed dishes.
 */
export const dishReferences: Record<string, string[]> = {
  'tomato-egg': ['ausnut-17201008'],
  'capsicum-egg': ['ausnut-17201008'],
  'egg-fried-rice': ['ausnut-13511001'],
  'yangzhou-fried-rice': ['ausnut-13511002'],
  'prawn-fried-rice': ['ausnut-13511002'],
  'chow-mein': ['usda-167677'],
  'fried-ho-fun-veg': ['usda-167677'],
  'beef-ho-fun': ['ausnut-18703003'],
  'beef-broccoli': ['usda-2706738', 'ausnut-18701010'],
  'pepper-pork': ['usda-2706747'],
  'sweet-sour-pork': ['usda-746774'],
  'sweet-sour-ribs': ['usda-167854'],
  'red-braised-pork': ['ausnut-18103011'],
  'dumplings-boiled': ['ausnut-13405002'],
  'xiaolongbao': ['ausnut-13405001'],
  'siu-mai': ['ausnut-13405001'],
  'spring-roll': ['ausnut-13406010'],
  'curry-chicken': ['ausnut-18901006', 'usda-2706437'],
  'egg-drop-soup': ['usda-174807'],
  'steamed-fish': ['ausnut-15101063'],
  'white-cut-chicken': ['usda-173635'],
  'soy-chicken': ['usda-173635'],
  'bok-choy-stir-fry': ['ausnut-24201002'],
  'garlic-broccoli': ['ausnut-24202004'],
  'spinach-garlic': ['ausnut-24803003'],
  'mushroom-greens': ['ausnut-24803003'],
  'oyster-mushrooms': ['ausnut-24703003'],
  'potato-beef-stew': ['usda-173330'],
  'tomato-beef-brisket': ['usda-173330'],
  'char-siu-rice': ['ausnut-18716002'],
  'lamb-rice': ['ausnut-18716002'],
};

/** Energy may differ from the reference average by at most this share. */
export const DISH_REFERENCE_TOLERANCE = 0.35;
