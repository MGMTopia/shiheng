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
  'white-cut-chicken': ['usda-171051'],
  'soy-chicken': ['usda-173618'],
  'hainan-chicken-rice': ['ausnut-18903005'],
  'bok-choy-stir-fry': ['ausnut-24201002'],
  'garlic-broccoli': ['ausnut-24202004'],
  'spinach-garlic': ['ausnut-24803003'],
  'mushroom-greens': ['ausnut-24803003'],
  'oyster-mushrooms': ['ausnut-24703003'],
  'potato-beef-stew': ['usda-173330'],
  'tomato-beef-brisket': ['usda-173330'],
  'char-siu-rice': ['ausnut-18716002'],
  'lamb-rice': ['ausnut-18716002'],
  'kung-pao-chicken': ['ausnut-18901011'],
  'mu-shu-pork': ['ausnut-18713003'],
  'yuxiang-pork': ['ausnut-18713003'],
  'chicken-mushroom': ['ausnut-18901010'],
  'mapo-tofu': ['ausnut-25202006'],
  'tofu-mushroom': ['ausnut-25202006'],
  'tofu-mince': ['ausnut-25202006', 'ausnut-18720005'],
  'pho-beef': ['ausnut-21601003'],
  'instant-noodles-cooked': ['ausnut-12402006'],
  'prawn-egg': ['ausnut-17201006'],
  'shredded-potato': ['ausnut-24101015'],
  'red-braised-eggplant': ['ausnut-24705024'],
  'mapo-eggplant': ['ausnut-24705024'],
  'garlic-prawns': ['usda-2706458'],
};

/** Energy may differ from the reference average by at most this share. */
export const DISH_REFERENCE_TOLERANCE = 0.35;

/**
 * Sodium is only compared with references that are seasoned (at least this many mg per 100 g):
 * plain cooked vegetables and meat in AUSNUT carry no added salt. Home salting varies a lot,
 * so ours may be half to double the reference.
 */
export const SALTED_REFERENCE_MIN_SODIUM_MG = 200;
export const SODIUM_REFERENCE_RANGE = [0.5, 2] as const;
