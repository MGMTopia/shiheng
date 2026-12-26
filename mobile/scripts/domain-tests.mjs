import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const sourceRoot = pathToFileURL(`${process.cwd()}/src/`).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      return { shortCircuit: true, url: `${sourceRoot}${specifier.slice(2)}.ts` };
    }
    return nextResolve(specifier, context);
  },
});

const nutrition = await import('../src/domain/nutrition.ts');
const validation = await import('../src/domain/food-validation.ts');
const { foods, foodsById } = await import('../src/data/foods.ts');
const catalog = await import('../src/data/catalog.ts');

function closeTo(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 0.0001, `${message}: expected ${expected}, received ${actual}`);
}

const tomatoEgg = foodsById['tomato-egg'];
assert.ok(tomatoEgg, '番茄炒蛋样例应存在');

const serving = nutrition.nutrientsForServing(tomatoEgg, 1.5);
// Dish values come from its composition, so check the serving maths rather than a pinned number.
const servingFactor = tomatoEgg.servingGrams * 1.5 / 100;
closeTo(serving.energyKcal, tomatoEgg.nutrientsPer100g.energyKcal * servingFactor, '份量能量计算');
closeTo(serving.proteinG, tomatoEgg.nutrientsPer100g.proteinG * servingFactor, '份量蛋白质计算');

const combined = nutrition.addNutrients(nutrition.emptyNutrients(), serving);
assert.deepEqual(combined, serving, '空营养值相加不应改变结果');
assert.equal(nutrition.percent(50, 100), 50, '目标进度计算');
assert.equal(nutrition.percent(200, 100), 100, '目标进度应封顶');
assert.equal(nutrition.percent(5, 0), 0, '无效目标应返回零');

const targets = { energyKcal: 2000, proteinG: 90, fibreG: 30, sodiumMg: 2000, vegetableServes: 5, grainServes: 6, proteinServes: 3 };
assert.match(nutrition.nextMealSuggestion({ ...nutrition.emptyNutrients(), fibreG: 5 }, targets), /膳食纤维/);
assert.match(nutrition.nextMealSuggestion({ ...nutrition.emptyNutrients(), fibreG: 20, proteinG: 20 }, targets), /蛋白质/);
assert.match(nutrition.nextMealSuggestion({ ...nutrition.emptyNutrients(), fibreG: 20, proteinG: 60, sodiumMg: 1800 }, targets), /钠/);
assert.match(nutrition.nextMealSuggestion({ ...nutrition.emptyNutrients(), fibreG: 20, proteinG: 60 }, targets, { vegetableServes: 1, grainServes: 2, proteinServes: 2 }), /蔬菜/);

const sharedEntry = { id: '1', foodId: 'tomato-egg', servings: 1, meal: 'dinner', recordedAt: '2026-09-03T10:00:00.000Z', sharedWith: 3, portionShare: 1 / 3 };
const wholeDish = nutrition.nutrientsForServing(tomatoEgg, 1);
const myShare = nutrition.entryIntake(tomatoEgg, sharedEntry);
closeTo(myShare.energyKcal, wholeDish.energyKcal / 3, '合菜三分之一应按整盘折算，而不是记整盘');
assert.ok(Math.abs(myShare.energyKcal - wholeDish.energyKcal) > 10, '个人份额必须明显小于整盘');

const restaurant = nutrition.entryIntake(tomatoEgg, { ...sharedEntry, oilLevel: 'restaurant', portionShare: 1, sharedWith: 1 });
assert.ok(restaurant.energyKcal > wholeDish.energyKcal, '餐馆用油应提高能量');
assert.ok(restaurant.fatG > wholeDish.fatG, '餐馆用油应提高脂肪');

const apple = foodsById.apple;
const appleOiled = nutrition.entryIntake(apple, { id: '2', foodId: 'apple', servings: 1, meal: 'snack', recordedAt: '', oilLevel: 'restaurant', portionShare: 1 });
closeTo(appleOiled.energyKcal, nutrition.nutrientsForServing(apple, 1).energyKcal, '水果不应套用油量系数');
assert.equal(nutrition.foodSupportsOilLevel(tomatoEgg), true);
assert.equal(nutrition.foodSupportsOilLevel(apple), false);
assert.equal(nutrition.foodSupportsOilLevel(foodsById['milk-tea']), false, '珍珠奶茶不应出现用油选项');
assert.equal(nutrition.foodSupportsOilLevel(foodsById['flat-white']), false, '咖啡不应出现用油选项');
assert.equal(nutrition.foodSupportsOilLevel(foodsById['steamed-egg']), false, '蒸蛋构成不含食用油');

const mealTotal = nutrition.totalForEntries([
  { id: 'a', foodId: 'tomato-egg', servings: 1, meal: 'dinner', recordedAt: '2026-09-03T10:00:00.000Z', portionShare: 0.5, mealGroupId: 'g1' },
  { id: 'b', foodId: 'white-rice-cooked', servings: 1, meal: 'dinner', recordedAt: '2026-09-03T10:00:00.000Z', mealGroupId: 'g1' },
], foodsById);
const expectedMeal = nutrition.addNutrients(
  nutrition.scaleNutrients(nutrition.nutrientsForServing(tomatoEgg, 1), 0.5),
  nutrition.nutrientsForServing(foodsById['white-rice-cooked'], 1),
);
closeTo(mealTotal.energyKcal, expectedMeal.energyKcal, '一餐等于各道菜个人份额之和');

const cards = nutrition.mealCardsForDate([
  { id: 'a', foodId: 'tomato-egg', servings: 1, meal: 'dinner', recordedAt: '2026-09-03T10:00:00.000Z', mealGroupId: 'g1' },
  { id: 'b', foodId: 'white-rice-cooked', servings: 1, meal: 'dinner', recordedAt: '2026-09-03T10:00:00.000Z', mealGroupId: 'g1' },
], '2026-09-03');
assert.equal(cards.length, 1, '同一 mealGroup 应合成一餐');
assert.equal(cards[0].entries.length, 2, '一餐可包含多道菜');

closeTo(nutrition.kcalToKj(100), 418.4, 'kcal 转 kJ');
assert.match(nutrition.formatEnergy(100, 'kj'), /kJ/);
assert.equal(tomatoEgg.source.type, 'recipe');
assert.equal(tomatoEgg.source.confidence, 'estimate');
assert.ok(foodsById['ausnut-29101001'].source.dataset === 'fsanz-ausnut', 'FSANZ 来源应写在 Food.source.dataset');

const recipes = await import('../src/data/recipes.ts');
const homeDinner = recipes.findRecipe('recipe-home-dinner');
assert.ok(homeDinner, '应有家常晚饭套餐');
assert.ok(homeDinner.items.length >= 3, '菜谱是多道菜模板');
assert.equal('nutrientsPer100g' in homeDinner, false, '菜谱不是自定义食品模型');
assert.ok('nutrientsPer100g' in tomatoEgg, '目录食品才有每100g营养');
assert.ok(nutrition.recipeEnergyPerServe(homeDinner, foodsById) > 200, '套餐应能汇总能量');
closeTo(nutrition.foodGroupServes([{ id: 'v', foodId: 'bok-choy-stir-fry', servings: 1, meal: 'dinner', recordedAt: '' }], foodsById).vegetableServes, 1, '青菜计入蔬菜份');
closeTo(nutrition.foodGroupServes([{ id: 'f', foodId: 'apple', servings: 1, meal: 'snack', recordedAt: '' }], foodsById).fruitServes, 1, '苹果计入水果份');
assert.deepEqual(nutrition.frequentFoodIds([
  { id: '1', foodId: 'apple', servings: 1, meal: 'snack', recordedAt: '' },
  { id: '2', foodId: 'apple', servings: 1, meal: 'snack', recordedAt: '' },
  { id: '3', foodId: 'banana', servings: 1, meal: 'snack', recordedAt: '' },
], 1), ['apple']);
assert.equal(nutrition.servingMassUnit(foodsById['black-coffee']), 'ml');
assert.equal(nutrition.servingsFromMass(foodsById.apple, 360), 2);
assert.match(nutrition.nextMealSuggestion({ ...nutrition.emptyNutrients(), fibreG: 20, proteinG: 60 }, targets, { vegetableServes: 5, grainServes: 2, proteinServes: 2, fruitServes: 0 }), /水果/);
assert.doesNotMatch(nutrition.nextMealSuggestion({ ...nutrition.emptyNutrients(), fibreG: null, proteinG: 60, sodiumMg: 400 }, targets, { vegetableServes: 5, grainServes: 4, proteinServes: 3, fruitServes: 2 }), /膳食纤维/);
assert.match(nutrition.nextMealSuggestion({ ...nutrition.emptyNutrients(), fibreG: null, proteinG: 60, sodiumMg: 400 }, targets, { vegetableServes: 5, grainServes: 4, proteinServes: 3, fruitServes: 2 }), /缺失/);

const invalid = validation.validateFoodDraft({
  nameZh: '', category: 'mixed', servingLabel: '', servingGrams: -1, nutrientsPer100g: { energyKcal: -2 },
});
assert.equal(invalid.valid, false, '无效自定义食品应被拒绝');

const valid = validation.validateFoodDraft({
  nameZh: '测试食品', nameEn: 'Test food', category: 'mixed', servingLabel: '1份', servingGrams: 100,
  nutrientsPer100g: { energyKcal: 120, proteinG: 5, carbsG: 20, fatG: 3, fibreG: 2, sodiumMg: 100 },
});
assert.equal(valid.valid, true, '有效自定义食品应通过');
if (valid.valid) {
  assert.equal(valid.food.source.confidence, 'estimate');
  assert.equal(valid.food.nutrientsPer100g.sugarG, null);
}

assert.ok(foods.length >= 4000, '导入后的随包目录应包含 FSANZ 与 USDA 对照');
assert.ok(foodsById['ausnut-29101001'], '应包含 AUSNUT 官方条目');
assert.ok(foods.some((food) => food.source.dataset === 'fsanz-afcd'), '应包含 AFCD 补充条目');
assert.ok(foods.some((food) => food.source.dataset === 'usda-fdc'), '应包含 USDA 海外对照');
assert.ok(foods.filter((food) => food.tags.includes('overseas')).length >= 800, 'USDA 对照应包含 Foundation、SR Legacy 与筛选后的 FNDDS');
assert.ok(foods.some((food) => food.tags.includes('usda-sr-legacy')), '应包含 USDA SR Legacy');
assert.ok(foods.some((food) => food.tags.includes('usda-fndds')), '应包含筛选后的 USDA FNDDS');
assert.ok(foodsById['ausnut-29101001'].nutrientsPer100g.fibreG < 5, '啤酒纤维不应被能量列误映射');
assert.ok(catalog.searchCatalog({}).length < 200, '空白搜索只应返回常用食物');
assert.ok(catalog.searchCatalog({ officialOnly: true }).length <= catalog.SEARCH_PAGE_SIZE, '官方库搜索应分页');
assert.ok(catalog.searchCatalog({ query: 'milk' }).some((food) => food.tags.includes('fsanz')), 'milk 应命中 FSANZ 条目');
assert.ok(foodsById['char-siu-rice'], '应包含叉烧饭');
assert.ok(foodsById['egg-boiled'], '应包含水煮蛋');
assert.ok(foodsById['milk-full-cream'], '应包含全脂牛奶');
assert.ok(nutrition.matchesFoodQuery(foodsById['char-siu-rice'], '叉烧'), '中文别名应可搜索');
assert.ok(foodsById['off-woolworths-milk'], '应包含 Woolworths 包装牛奶');
assert.ok(foodsById['off-coles-milk'], '应包含 Coles 包装牛奶');
assert.ok(nutrition.matchesFoodQuery(foodsById['off-weet-bix'], '9300652010794'), '条码应可搜索');
assert.ok(nutrition.matchesFoodQuery(foodsById['off-coles-almond-butter'], 'coles'), '超市品牌应可搜索');
assert.ok(nutrition.matchesFoodQuery(foodsById['off-woolworths-milk'], 'woolies'), 'Woolies 别称应可搜索');
assert.ok(!nutrition.matchesFoodQuery(foodsById['off-woolworths-milk'], 'coles'), 'Woolworths 自有品牌不应被 Coles 关键词命中');
assert.ok(nutrition.matchesFoodQuery(foodsById['off-weet-bix'], '超市'), '超市关键词应命中包装食品');
assert.ok(foods.filter((food) => food.tags.includes('supermarket')).length >= 15, '应包含一小批超市包装食品');
assert.ok(catalog.searchCatalog({ query: '酱油' }).some((food) => food.id === 'soy-sauce' || food.alternateSources?.some((item) => item.foodId === 'soy-sauce')), '酱油应能搜到生抽');
assert.ok(catalog.searchCatalog({ query: '方便面' }).some((food) => food.id === 'instant-noodles-cooked' || food.alternateSources?.some((item) => item.foodId === 'instant-noodles-cooked')), '方便面应能搜到煮熟方便面');
const weetBarcodeHits = catalog.searchCatalog({ query: '9300652010794' });
assert.ok(weetBarcodeHits[0]?.id === 'off-weet-bix' || weetBarcodeHits[0]?.alternateSources?.some((item) => item.foodId === 'off-weet-bix'), '条码应把对应包装食品排到前面');
assert.ok(foods.filter((food) => food.source.dataset === 'open-food-facts').length >= 15, '应包含超市包装食品');
assert.ok(foods.filter((food) => food.id.startsWith('off-gen-')).length >= 500, '应导入一批澳洲 Open Food Facts 包装食品');
assert.ok(!foods.some((food) => food.source.dataset === 'user-entry' && food.tags.includes('fsanz')), '用户录入不得并进官方来源标记');

const groups = await import('../src/domain/catalog-groups.ts');
assert.equal(groups.sameCatalogItem(foodsById['egg-boiled'], foodsById['ausnut-17101003']), true, '水煮蛋应与澳洲官方硬煮蛋合并');
assert.equal(groups.sameCatalogItem(foodsById['egg-boiled'], foods.find((food) => /wheat with egg, boiled/i.test(food.nameEn))), false, '水煮蛋不得与蛋面合并');
assert.equal(groups.sameCatalogItem(foodsById['milk-full-cream'], foodsById['ausnut-19101002']), true, '全脂牛奶应与澳洲官方常规脂肪牛奶合并');
assert.ok(!groups.sameCatalogItem(foodsById['milk-full-cream'], foods.find((food) => /coconut, milk/i.test(food.nameEn))), '全脂牛奶不得与椰奶合并');
assert.ok(!foods.some((food) => food.id.startsWith('ausnut-') && food.nameZh === '低脂牛奶' && /coconut/i.test(food.nameEn)), '椰奶不得继承低脂牛奶中文名');
assert.ok(!foods.some((food) => /wheat with egg, boiled/i.test(food.nameEn) && food.nameZh === '水煮蛋'), '蛋面不得继承水煮蛋中文名');

const eggHits = catalog.searchCatalog({ query: '水煮蛋' });
assert.ok(eggHits.some((food) => food.id === 'egg-boiled' || food.alternateSources?.some((item) => item.foodId === 'egg-boiled')), '水煮蛋搜索应覆盖家常条目');
assert.equal(eggHits.filter((food) => food.id === 'egg-boiled' || food.alternateSources?.some((item) => item.foodId === 'egg-boiled')).length, 1, '水煮蛋同类来源应合并为一条');
assert.equal(eggHits[0].source.confidence, 'high', '水煮蛋预览应优先最高可信度');
assert.ok((eggHits[0].alternateSources?.length ?? 0) >= 1, '点进前预览应能看出有多个来源');

const weetHits = catalog.searchCatalog({ query: 'Weet-Bix' });
assert.equal(weetHits.length, 1, 'Weet-Bix 家常与超市包装应合并');
assert.ok(weetHits[0].id === 'weet-bix' || weetHits[0].alternateSources?.some((item) => item.foodId === 'weet-bix'), 'Weet-Bix 合并后仍能回到原条目');

const milkHits = catalog.searchCatalog({ query: '全脂牛奶' });
assert.ok(milkHits[0].source.dataset === 'fsanz-ausnut' || milkHits[0].source.dataset === 'fsanz-afcd', '全脂牛奶预览应优先澳洲官方');
assert.ok(milkHits[0].alternateSources?.some((item) => item.foodId === 'off-coles-milk') || milkHits[0].id === 'off-coles-milk', '全脂牛奶详情应能看到超市包装来源');

const fuji = foods.find((food) => /apple, fuji/i.test(food.nameEn));
assert.ok(fuji, '应保留富士苹果官方条目');
assert.equal(groups.familyKey(foodsById.apple), groups.familyKey(fuji), '富士苹果应与苹果同类');
assert.match(fuji.nameZh, /苹果/, '富士苹果应显示中文名');
assert.ok(catalog.foodCluster('apple').some((food) => /fuji/i.test(food.nameEn)), '苹果详情应能切换到富士苹果来源');
assert.ok(!catalog.foodCluster('apple').some((food) => /juice/i.test(food.nameEn)), '苹果汁不得并进苹果');
const appleHits = catalog.searchCatalog({ query: '苹果' });
assert.equal(appleHits.filter((food) => food.nameZh === '苹果' || food.id === 'apple' || food.alternateSources?.some((item) => item.foodId === 'apple')).length, 1, '苹果同类品种应合并为一条');
assert.equal(nutrition.displayFoodName(appleHits[0]), '苹果', '预览标题应使用中文');
assert.ok(appleHits[0].nameEn !== appleHits[0].nameZh, '预览副标题应保留英文');

const englishOnly = foods.filter((food) => food.source.dataset !== 'open-food-facts' && food.source.dataset !== 'usda-fdc' && food.nameEn.includes(',') && (!/[\u4e00-\u9fff]/.test(food.nameZh) || food.nameZh === food.nameEn));
assert.ok(englishOnly.length < 450, `官方条目应补中文名，当前纯英文 ${englishOnly.length} 条`);
for (const query of ['chicken', 'beef', 'bread', 'apple', 'milk']) {
  const untitled = catalog.searchCatalog({ query }).filter((food) => !/[\u4e00-\u9fff]/.test(food.nameZh) && food.source.dataset !== 'open-food-facts' && food.source.dataset !== 'usda-fdc');
  assert.ok(untitled.length <= 2, `${query} 搜索不应出现一堆纯英文标题，当前 ${untitled.length} 条`);
}
const chickenStir = foods.find((food) => /stir-fry, commercial, chicken$/i.test(food.nameEn));
assert.ok(/[\u4e00-\u9fff]/.test(chickenStir.nameZh), '鸡炒应有中文名');
assert.notEqual(chickenStir.nameZh, '番茄炒蛋', '鸡炒中文名不得写成番茄炒蛋');
const appleJuice = foods.find((food) => /^apple juice/i.test(food.nameEn) && food.source.dataset !== 'open-food-facts');
assert.ok(appleJuice && /苹果/.test(appleJuice.nameZh), '苹果汁应显示中文');
const custardApple = foods.find((food) => /^custard apple/i.test(food.nameEn) && food.source.dataset !== 'open-food-facts');
assert.ok(custardApple && custardApple.nameZh.includes('番荔枝'), '番荔枝不得显示成苹果');

const tomatoEggHits = catalog.searchCatalog({ query: '番茄炒蛋' });
assert.ok(tomatoEggHits.some((food) => food.id === 'tomato-egg'), '番茄炒蛋应命中家常条目');
assert.equal(foods.filter((food) => food.nameZh === '番茄炒蛋').length, 1, '官方库不得把炒菜批量标成番茄炒蛋');
assert.ok(tomatoEggHits.every((food) => food.id === 'tomato-egg' || (/tomato/i.test(food.nameEn) && /egg/i.test(food.nameEn))), '番茄炒蛋搜索不得带出鸡炒、鱼炒等无关菜');
const chickenStirFry = foods.find((food) => /stir-fry, commercial, chicken$/i.test(food.nameEn));
assert.ok(chickenStirFry, '应保留澳洲商业鸡炒条目');
assert.notEqual(chickenStirFry.nameZh, '番茄炒蛋', '鸡炒不得借用番茄炒蛋中文名');
assert.ok(!nutrition.matchesFoodQuery(chickenStirFry, '番茄炒蛋'), '鸡炒不应被番茄炒蛋关键词命中');

assert.ok(nutrition.matchesFoodQuery(tomatoEgg, '西红柿鸡蛋'), '同义词西红柿鸡蛋应命中番茄炒蛋');
assert.ok(nutrition.matchesFoodQuery(tomatoEgg, '鸡蛋西红柿'), '食材顺序不同仍应命中番茄炒蛋');
assert.ok(!nutrition.matchesFoodQuery(chickenStirFry, '西红柿鸡蛋'), '鸡炒不应被西红柿鸡蛋命中');
const tomatoAliasHits = catalog.searchCatalog({ query: '西红柿鸡蛋' });
assert.ok(tomatoAliasHits.some((food) => food.id === 'tomato-egg'), '西红柿鸡蛋应搜到番茄炒蛋');
assert.equal(tomatoAliasHits[0].id, 'tomato-egg', '西红柿鸡蛋应优先返回番茄炒蛋');
assert.ok(tomatoAliasHits.every((food) => food.id === 'tomato-egg' || (/tomato/i.test(food.nameEn) && /egg/i.test(food.nameEn))), '同义词搜索不得带出鸡炒等无关菜');

const tomatoEstimate = nutrition.compositionEstimate(tomatoEgg, foodsById);
assert.ok(tomatoEstimate, '番茄炒蛋应有按食材估算');
assert.ok(tomatoEstimate.ingredients.some((item) => item.nameZh === '番茄'), '番茄炒蛋构成应含番茄');
assert.ok(tomatoEstimate.ingredients.some((item) => item.nameZh === '鸡蛋' && /raw/i.test(foodsById[item.foodId].nameEn)), '番茄炒蛋用的是生鸡蛋，不是水煮蛋');
assert.ok(tomatoEstimate.oilGrams >= 8, '番茄炒蛋构成应含用油');
assert.ok(tomatoEstimate.yieldGrams >= 250 && tomatoEstimate.yieldGrams <= 350, '番茄炒蛋出锅重量应是两蛋两番茄的家常量');
assert.ok(tomatoEstimate.wholeDish.energyKcal > 180 && tomatoEstimate.wholeDish.energyKcal < 400, '按食材估算能量应落在家常份合理范围');
assert.ok(tomatoEstimate.wholeDish.fatG > 8, '按食材估算应计入用油脂肪');

const compositions = await import('../src/data/dish-compositions.ts');
const compositionIds = Object.keys(compositions.dishCompositions);
const references = await import('../src/data/dish-references.ts');
assert.ok(Object.keys(references.dishReferences).length >= 30, '应有一批家常菜对照公开数据');
assert.ok(Object.keys(references.dishReferences).every((id) => compositions.dishCompositions[id]), '对照只给有构成的菜');
assert.ok(compositionIds.length >= 80, '应收录一批高频复合菜构成');
for (const [id, composition] of Object.entries(compositions.dishCompositions)) {
  assert.ok(foodsById[id], `复合菜 ${id} 应存在于目录`);
  assert.ok(foodsById[id].composition, `复合菜 ${id} 应挂上构成`);
  for (const ingredient of composition.ingredients) {
    assert.ok(foodsById[ingredient.foodId], `${id} 的食材 ${ingredient.foodId} 应存在于目录`);
    assert.notEqual(ingredient.foodId, id, `${id} 构成不得自引用`);
    assert.ok(ingredient.label, `${id} 的食材 ${ingredient.foodId} 应有厨房叫法`);
    assert.ok(!['egg-boiled', 'egg-fried', 'pork-loin-cooked', 'beef-mince-cooked', 'chicken-thigh-cooked', 'prawns-cooked'].includes(ingredient.foodId), `${id} 不该用熟食代替生食材（${ingredient.foodId}）`);
  }
  const estimate = nutrition.compositionEstimate(foodsById[id], foodsById);
  assert.ok(estimate && estimate.wholeDish.energyKcal > 0, `${id} 应能按食材估算`);
  const ingredientWeight = composition.ingredients.reduce((sum, item) => sum + item.grams, 0);
  assert.ok(foodsById[id].servingGrams <= composition.yieldGrams, `${id} 的默认份量 ${foodsById[id].servingGrams} g 大于整道菜出锅重量 ${composition.yieldGrams} g`);
  // Cooking loses water; a dish only weighs more than its ingredients when water or broth is added.
  assert.ok(composition.yieldGrams <= ingredientWeight * 1.03 || /汤|水|蒸/.test(composition.note ?? ''), `${id} 出锅重量 ${composition.yieldGrams} g 大于食材合计 ${ingredientWeight} g，且没有说明加了水或汤`);
  const logged = foodsById[id].nutrientsPer100g;
  // One estimate per dish: what goes into the diary is what the ingredient breakdown adds up to.
  assert.ok(Math.abs(logged.energyKcal - estimate.per100g.energyKcal) <= 1, `${id} 入账能量应等于按食材估算（${logged.energyKcal} vs ${estimate.per100g.energyKcal}）`);
  assert.ok(Math.abs((logged.sodiumMg ?? 0) - (estimate.per100g.sodiumMg ?? 0)) <= 1, `${id} 入账钠应等于按食材估算`);
  assert.ok(Math.abs((logged.fatG ?? 0) - (estimate.per100g.fatG ?? 0)) <= 0.1, `${id} 入账脂肪应等于按食材估算`);
  // Plausibility bands for cooked dishes per 100 g; a value outside one is usually a wrong ingredient or yield.
  assert.ok(logged.energyKcal >= 20 && logged.energyKcal <= 450, `${id} 每 100 g 能量 ${logged.energyKcal} 超出家常菜合理范围`);
  const sweetOrWestern = ['yoghurt-oats', 'mango-yoghurt', 'banana-oats', 'chicken-salad', 'avocado-toast', 'tuna-sandwich', 'cheese-toast'];
  if (!sweetOrWestern.includes(id)) {
    assert.ok((logged.sodiumMg ?? 0) >= 100 && (logged.sodiumMg ?? 0) <= 800, `${id} 每 100 g 钠 ${logged.sodiumMg} mg 超出咸味家常菜合理范围`);
    assert.ok(composition.ingredients.some((item) => ['ausnut-31301002', 'soy-sauce', 'oyster-sauce', 'ausnut-25201008', 'chilli-sauce', 'ausnut-18603005', 'canned-tuna', 'ausnut-12402005'].includes(item.foodId)), `${id} 是咸味菜，构成里应有盐或咸味调料`);
  }
  const referenceIds = references.dishReferences[id] ?? [];
  if (referenceIds.length) {
    const refValues = referenceIds.map((refId) => {
      const value = references.dishReferenceValue(refId, foodsById);
      assert.ok(value, `${id} 的对照 ${refId} 应存在于目录或台湾食药署摘录`);
      return value;
    });
    const refEnergy = refValues.reduce((sum, value) => sum + value.energyKcal, 0) / refValues.length;
    const ratio = logged.energyKcal / refEnergy;
    assert.ok(ratio <= 1 + references.DISH_REFERENCE_TOLERANCE && ratio >= 1 / (1 + references.DISH_REFERENCE_TOLERANCE), `${id} 每 100 g ${logged.energyKcal} kcal 与公开同类菜 ${Math.round(refEnergy)} kcal 相差过大`);
    const salted = refValues.map((value) => value.sodiumMg ?? 0).filter((value) => value >= references.SALTED_REFERENCE_MIN_SODIUM_MG);
    if (salted.length) {
      const refSodium = salted.reduce((sum, value) => sum + value, 0) / salted.length;
      const sodiumRatio = (logged.sodiumMg ?? 0) / refSodium;
      const [low, high] = references.SODIUM_REFERENCE_RANGE;
      assert.ok(sodiumRatio >= low && sodiumRatio <= high, `${id} 每 100 g 钠 ${logged.sodiumMg} mg 与调过味的同类菜 ${Math.round(refSodium)} mg 相差过大`);
    }
  }
  assert.ok(composition.ingredients.every((item) => item.foodId !== 'chilli-sauce' || !/豆瓣|黄豆酱|辣椒油|咖喱/.test(item.label ?? '')), `${id} 豆瓣酱、辣椒油、咖喱块不应再用辣椒酱代替`);
}

assert.ok(recipes.starterRecipes.every((recipe) => recipe.items.length >= 2), '套餐应包含不止一道菜');
assert.ok(!('composition' in recipes.starterRecipes[0]), '套餐不是单道复合菜');
assert.ok(catalog.searchCatalog({ source: 'official' }).length <= catalog.SEARCH_PAGE_SIZE, '来源筛选澳洲官方应分页');
assert.ok(catalog.searchCatalog({ source: 'common' }).length < 200, '常用来源空白搜索只返回常用食物');

const { existsSync, readFileSync } = await import('node:fs');
const { DatabaseSync } = await import('node:sqlite');
const { createHash } = await import('node:crypto');
const { createSqliteFoodRepository } = await import('../src/data/sqlite-food-repository.ts');
const catalogDbPath = fileURLToPath(new URL('../assets/catalog/foods.db', import.meta.url));
assert.ok(existsSync(catalogDbPath), '应生成预计算 SQLite 目录库');
const catalogDb = new DatabaseSync(catalogDbPath, { readOnly: true });
const sqliteFoods = createSqliteFoodRepository({
  all: (sql, params = []) => {
    const statement = catalogDb.prepare(sql);
    return params.length ? statement.all(...params) : statement.all();
  },
  first: (sql, params = []) => {
    const statement = catalogDb.prepare(sql);
    return params.length ? statement.get(...params) : statement.get();
  },
});
assert.ok(sqliteFoods.search({}).length < 200, 'SQLite 空白搜索只应返回常用食物');
assert.ok(sqliteFoods.search({ officialOnly: true }).length <= catalog.SEARCH_PAGE_SIZE, 'SQLite 官方库搜索应分页');
assert.ok(sqliteFoods.search({ query: 'milk' }).some((food) => food.tags.includes('fsanz')), 'SQLite milk 应命中 FSANZ 条目');
const sqliteEggHits = sqliteFoods.search({ query: '水煮蛋' });
assert.ok(sqliteEggHits.some((food) => food.id === 'egg-boiled' || food.alternateSources?.some((item) => item.foodId === 'egg-boiled')), 'SQLite 水煮蛋搜索应覆盖家常条目');
assert.equal(sqliteEggHits.filter((food) => food.id === 'egg-boiled' || food.alternateSources?.some((item) => item.foodId === 'egg-boiled')).length, 1, 'SQLite 水煮蛋同类来源应合并为一条');
assert.equal(sqliteEggHits[0].id, eggHits[0].id, 'SQLite 与内存目录的水煮蛋预览应一致');
const sqliteMilkHits = sqliteFoods.search({ query: '全脂牛奶' });
assert.ok(sqliteMilkHits[0].source.dataset === 'fsanz-ausnut' || sqliteMilkHits[0].source.dataset === 'fsanz-afcd', 'SQLite 全脂牛奶预览应优先澳洲官方');
const sqliteAppleHits = sqliteFoods.search({ query: '苹果' });
assert.equal(sqliteAppleHits.filter((food) => food.nameZh === '苹果' || food.id === 'apple' || food.alternateSources?.some((item) => item.foodId === 'apple')).length, 1, 'SQLite 苹果同类品种应合并为一条');
assert.ok(sqliteFoods.cluster('apple').some((food) => /fuji/i.test(food.nameEn)), 'SQLite 苹果详情应能切换到富士苹果来源');
assert.ok(sqliteFoods.search({ query: '酱油' }).some((food) => food.id === 'soy-sauce' || food.alternateSources?.some((item) => item.foodId === 'soy-sauce')), 'SQLite 酱油应能搜到生抽');
assert.ok(sqliteFoods.search({ query: '方便面' }).some((food) => food.id === 'instant-noodles-cooked' || food.alternateSources?.some((item) => item.foodId === 'instant-noodles-cooked')), 'SQLite 方便面应能搜到煮熟方便面');
assert.ok(sqliteFoods.search({ query: '9300652010794' })[0]?.id === 'off-weet-bix' || sqliteFoods.search({ query: '9300652010794' })[0]?.alternateSources?.some((item) => item.foodId === 'off-weet-bix'), 'SQLite 条码应优先对应包装食品');
assert.ok(sqliteFoods.getById('egg-boiled')?.nameZh, 'SQLite 应按 id 取食物');
assert.equal(sqliteFoods.getByBarcode('9300652010794')?.id, 'off-weet-bix', 'SQLite 应按条码取包装食品');
assert.ok(sqliteFoods.search({ query: '番茄炒蛋' })[0]?.id === 'tomato-egg', 'SQLite 精确中文名应优先命中家常菜');
assert.ok(sqliteFoods.search({ query: 'milk', source: 'supermarket' }).length > 0, 'SQLite 超市筛选应在候选阶段生效');
assert.ok(sqliteFoods.search({ query: 'milk', source: 'supermarket' }).every((food) => food.tags.includes('supermarket') || (food.alternateSources?.length ?? 0) > 0), '超市筛选结果应是包装或同类来源');
assert.ok(sqliteFoods.listCompositeDishes().some((food) => food.id === 'tomato-egg'), 'SQLite 应列出复合菜');
assert.ok(sqliteFoods.listCompositeDishes().some((food) => food.id === 'prawn-fried-rice'), 'SQLite 应包含新增家常菜');

{
  const { parseMealLocally } = await import('../src/domain/local-meal.ts');
  const { matchQuickLogFood } = await import('../src/domain/ai-match.ts');
  for (const [text, language] of [
    ['我中午吃了火锅和牛肉', 'zh'],
    ['I had hot pot and some beef for lunch.', 'en'],
    ['我中午吃了火锅，里面有100克牛肉', 'zh'],
    ['For lunch I ate hotpot with 100 grams of beef', 'en'],
    ['我中午吃了 hot pot 和 beef', 'zh'],
  ]) {
    const draft = parseMealLocally(text, language);
    assert.equal(draft.meal, 'lunch', text);
    assert.deepEqual(draft.items.map((item) => item.nameZh), ['火锅', '牛肉'], text);
    if (text.includes('100')) assert.equal(draft.items[1].grams, 100, text);
    for (const repository of [
      sqliteFoods,
      { search: catalog.searchCatalog, getById: (id) => foodsById[id] },
    ]) {
      const match = (item) => matchQuickLogFood(item, (query) => repository.search({ query, source: 'all', limit: 4 }),
        (id) => repository.getById(id));
      assert.deepEqual(match(draft.items[0]), { candidates: [], ingredientsNeeded: true }, '火锅未指明食材时需要确认，不能当成芝士火锅');
      const beef = match(draft.items[1]);
      assert.equal(beef.best?.source.dataset, 'fsanz-ausnut');
      assert.deepEqual(beef.candidates.map((food) => food.id), ['ausnut-18101036', 'ausnut-18101040'], '牛肉应提供熟的肥瘦参考');
    }
  }
  assert.equal(parseMealLocally('我中午吃了一碗牛肉火锅').items[0].nameZh, '火锅', '整碗重量不能当作牛肉重量');
  assert.equal(parseMealLocally('I had a bowl of beef hot pot for lunch', 'en').items[0].nameZh, '火锅');
  assert.equal(parseMealLocally('午餐吃了牛肉面').items[0].nameZh, '牛肉面', '牛肉面不能误识别成单独牛肉');
  const fromSpeech = [
    ['火锅牛肉羊肉毛肚', 'zh', ['火锅', '牛肉', '羊肉', '毛肚']],
    ['hot pot beef lamb prong chicken', 'en', ['火锅', '牛肉', '羊肉', 'prong', '鸡肉']],
    ['午餐火锅 100克牛肉 50克羊肉 毛肚', 'zh', ['火锅', '牛肉', '羊肉', '毛肚']],
    ['Lunch: hot pot 100 grams of beef 50 g lamb tofu', 'en', ['火锅', '牛肉', '羊肉', 'tofu']],
    ['火锅牛肉100克羊肉50克', 'zh', ['火锅', '牛肉', '羊肉']],
  ];
  for (const [text, language, names] of fromSpeech) {
    const items = parseMealLocally(text, language).items;
    assert.deepEqual(items.map((item) => item.nameZh), names, text);
    if (text.includes('100')) assert.deepEqual(items.slice(1, 3).map((item) => item.grams), [100, 50], text);
    const lookup = (id) => sqliteFoods.getById(id);
    const search = (query) => sqliteFoods.search({ query, source: 'all', limit: 4 });
    for (const item of items.filter((item) => ['羊肉', '毛肚', '鸡肉', 'prong'].includes(item.nameZh))) {
      const match = matchQuickLogFood(item, search, lookup);
      const id = { 羊肉: 'ausnut-18102004', 毛肚: 'ausnut-18403008', 鸡肉: 'ausnut-18301038', prong: 'ausnut-15201016' }[item.nameZh];
      assert.equal(match.candidates[0]?.id, id);
      if (item.nameZh === 'prong') {
        assert.equal(match.best, undefined, '听写疑似虾时必须手动确认');
        assert.equal(match.uncertainTranscript, true);
      } else {
        assert.equal(match.best?.id, id);
      }
    }
  }
  assert.deepEqual(parseMealLocally('beef noodles', 'en').items.map((item) => item.nameEn), ['beef noodles']);
  assert.deepEqual(parseMealLocally('火锅牛肉羊肉自创配菜').items.map((item) => item.nameZh), ['火锅', '牛肉', '羊肉', '自创配菜']);
}

{
  const { readMealText } = await import('../src/domain/system-meal.ts');
  const { matchQuickLogFood } = await import('../src/domain/ai-match.ts');
  const { quickLogPortion } = await import('../src/domain/quick-log.ts');
  const match = (item) => matchQuickLogFood(item, (query) => sqliteFoods.search({ query, source: 'all', limit: 4 }),
    (id) => sqliteFoods.getById(id));
  const item = (heard, zh, en, mass = null, scope = 'personal') => ({ heard, zh, en, mass, scope });
  const system = (meal, items) => async () => ({ status: 'ready', text: JSON.stringify({ meal, items }) });

  // Synthetic transcripts and model responses, with the same catalog used by Android.
  const hotPot = '晚饭涮了火锅牛肉75克鸡肉40克毛肚不要蘸料';
  const hotPotDraft = await readMealText(hotPot, 'zh', async (prompt) => {
    assert.ok(prompt.includes(JSON.stringify(hotPot)));
    return system('dinner', [item('牛肉75克', '牛肉', 'Beef', 75), item('鸡肉40克', '鸡肉', 'Chicken', 40), item('毛肚', '毛肚', 'Tripe')])();
  });
  assert.equal(hotPotDraft.source, 'system');
  assert.deepEqual(hotPotDraft.result.items.map((food) => match(food).best?.id), ['ausnut-18101036', 'ausnut-18301038', 'ausnut-18403008']);
  assert.deepEqual(hotPotDraft.result.items.map(({ grams, estimatedAmount }) => [grams, Boolean(estimatedAmount)]), [[75, false], [40, false], [150, true]]);

  const takeaway = await readMealText('I skipped the chips. Lunch was 125 g beef noodles and a boiled egg.', 'en',
    system('lunch', [item('125 g beef noodles', '牛肉面', 'Beef noodles', 125), item('a boiled egg', '水煮蛋', 'Boiled egg')]));
  assert.equal(takeaway.source, 'system');
  assert.deepEqual(takeaway.result.items.map(({ nameEn, grams }) => [nameEn, grams]), [['Beef noodles', 125], ['Boiled egg', 150]]);
  assert.notEqual(match(takeaway.result.items[0]).best?.id, 'ausnut-18101036', '牛肉面不可当成单独的牛肉');
  assert.ok(match(takeaway.result.items[1]).best);

  const family = await readMealText('晚餐整盘番茄炒蛋240克，四个人分，我另吃了85克白米饭。', 'zh',
    system('dinner', [item('整盘番茄炒蛋240克', '番茄炒蛋', 'Tomato and egg stir-fry', 240, 'whole'), item('85克白米饭', '白米饭', 'Cooked white rice', 85)]));
  const [sharedDish, personalRice] = family.result.items;
  assert.equal(sharedDish.amountScope, 'whole');
  assert.equal(personalRice.amountScope, 'personal');
  assert.deepEqual(family.result.items.map((food, index) => {
    const chosen = match(food).best;
    assert.ok(chosen);
    const record = quickLogPortion(chosen, food.grams, index === 0 ? 0.25 : 1, 4);
    return record.servings * chosen.servingGrams * record.portionShare;
  }), [60, 85]);

  const drink = await readMealText('For brekkie I drank 180 mL full cream milk, plus a small apple.', 'en',
    system('breakfast', [item('180 mL full cream milk', '全脂牛奶', 'Full cream milk', 180), item('a small apple', '苹果', 'Apple', 42)]));
  assert.equal(drink.result.meal, 'breakfast');
  assert.equal(drink.result.items[0].liquid, true);
  assert.equal(drink.result.items[0].grams, 180);
  assert.equal(drink.result.items[1].estimatedAmount, true, '没有明说的克数不可当成实测');

  const unknown = await readMealText('夜宵只吃了朋友做的星云莓冻。', 'zh',
    system('snack', [{ ...item('星云莓冻', '星云莓冻', 'Nebula berry jelly'), per100g: { energyKcal: 850 } }]));
  assert.equal(unknown.source, 'system');
  assert.equal(match(unknown.result.items[0]).best, undefined);
  assert.equal(unknown.result.items[0].placeholder, true);
  assert.equal(unknown.result.items[0].per100g.energyKcal, 0, '系统模型返回的营养数值不可进入草稿');

  const nothing = await readMealText('I planned a sausage roll for breakfast but ended up skipping breakfast altogether.', 'en', system('breakfast', []));
  assert.equal(nothing.source, 'system');
  assert.deepEqual(nothing.result.items, []);

  const legacy = await readMealText('午饭100克白米饭，水煮蛋一个。', 'zh');
  assert.equal(legacy.source, 'offline');
  assert.equal(legacy.status, 'unavailable');
  assert.equal(legacy.result.items[0].grams, 100);

  const flight = await readMealText('Dinner on the plane: 90 g chicken, 110 g rice.', 'en', async () => ({ status: 'downloadable' }));
  assert.equal(flight.source, 'offline');
  assert.equal(flight.status, 'downloadable');
  assert.deepEqual(flight.result.items.slice(-2).map(({ grams }) => grams), [90, 110]);
  assert.equal(match(flight.result.items[0]).best, undefined, '离线回退中的地点短语不可匹配到食物');

  const corrupt = await readMealText('午饭160克牛肉加35克硬豆腐', 'zh', system('lunch', [item('卤蛋', '卤蛋', 'Braised egg')]));
  assert.equal(corrupt.source, 'offline', '模型输出与原话对不上时应离线回退');
  assert.equal(corrupt.status, 'failed');
  assert.deepEqual(corrupt.result.items.map(({ grams }) => grams), [160, 35]);

  const expired = await readMealText('Snack: 27 grams of almonds and 160 ml milk.', 'en', async () => { throw Error('inference timed out'); });
  assert.equal(expired.source, 'offline');
  assert.equal(expired.status, 'failed');
  assert.deepEqual(expired.result.items.map(({ grams }) => grams), [27, 160]);

  console.log('System meal regression: 10 new Chinese and English transcripts passed with simulated model responses and the bundled SQLite catalog');
}

{
  const { createMemoryFoodRepository } = await import('../src/data/memory-food-repository.ts');
  const { readMealText } = await import('../src/domain/system-meal.ts');
  const { matchQuickLogFood } = await import('../src/domain/ai-match.ts');
  const cases = [
    ['zh', '我想吃牛排鸡蛋泡面麦当劳巨无霸奶茶', ['牛排', '鸡蛋', '泡面', '麦当劳巨无霸', '奶茶']],
    ['zh', '早餐白米饭西兰花水煮蛋', ['白米饭', '西兰花', '水煮蛋']],
    ['zh', '晚饭牛排120克白米饭85克', ['牛排', '白米饭'], [120, 85]],
    ['zh', '午餐番茄炒蛋白米饭', ['番茄炒蛋', '白米饭']],
    // Unknown text is kept as its own item next to known foods (prefer extra items over lost ones).
    ['zh', '午餐星云莓冻牛排', ['星云莓冻', '牛排']],
    // Find X8 Ultra beta.5 reports: a leading verb or command word must not stop the split.
    ['zh', '我吃牛排西红柿炒鸡蛋奶茶咖啡蛋糕', ['牛排', '西红柿炒鸡蛋', '奶茶', '咖啡蛋糕']],
    ['zh', '我吃牛排和西红柿炒鸡蛋奶茶咖啡蛋糕', ['牛排', '西红柿炒鸡蛋', '奶茶', '咖啡蛋糕']],
    ['en', 'add cake coffee latte sandwich Big Mac steak hot pot', ['cake', 'coffee', 'latte', 'sandwich', 'Big Mac', '牛排', '火锅']],
    ['zh', '早上喝了杯豆浆吃了俩油条', ['豆浆', '油条']],
    ['zh', '吃了牛排蛋糕炒鸡蛋', ['牛排', '蛋糕', '炒鸡蛋']],
    ['zh', '番茄炒鸡蛋', ['番茄炒鸡蛋']],
    ['zh', '中午整了碗牛肉面和一杯奶茶', ['牛肉面', '奶茶']],
    ['zh', '晚上搞了个汉堡薯条', ['汉堡', '薯条']],
    ['en', 'grabbed a flat white and a couple of croissants', ['flat white', 'croissants']],
    ['en', 'ordered pad thai, snacked on chips', ['pad thai', 'chips']],
    ['en', 'beans on toast', ['beans on toast']],
    ['zh', '青椒炒肉丝米饭', ['青椒炒肉丝', '米饭']],
    ['zh', '面包烤鸡翅', ['面包', '烤鸡翅']],
    ['zh', '今天中午食堂打了个宫保鸡丁还有个酸辣土豆丝外加一碗饭', ['宫保鸡丁', '酸辣土豆丝', '饭']],
    ['zh', '晚饭点了麻辣香锅，米饭没吃，喝了一罐雪碧', ['麻辣香锅', '雪碧']],
    ['zh', '孩子吃了薯条，我只吃了个汉堡', ['汉堡']],
    ['zh', '吃货套餐', ['吃货套餐']],
    ['en', 'I skipped the chips. Lunch was 125 g beef noodles and a boiled egg.', ['beef noodles', 'boiled egg']],
    ['en', 'Dinner steak instant noodles boiled egg bubble milk tea Big Mac', ['牛排', 'instant noodles', 'boiled egg', 'bubble milk tea', 'Big Mac']],
    ['en', 'Lunch 90 g steak 80 g white rice', ['牛排', '白米饭'], [90, 80]],
    ['en', 'I want to log steak bubble milk tea Big Mac', ['牛排', 'bubble milk tea', 'Big Mac']],
    ['en', 'Lunch chicken fried rice', ['chicken fried rice']],
    ['en', 'I had a chicken sandwich', ['chicken sandwich']],
  ];
  for (const repository of [sqliteFoods, createMemoryFoodRepository()]) {
    for (const [language, text, names, grams] of cases) {
      const draft = await readMealText(text, language, async () => ({ status: 'unavailable' }), repository.mealTerms);
      assert.equal(draft.source, 'offline', text);
      assert.deepEqual(draft.result.items.map((item) => item.nameZh), names, text);
      if (grams) assert.deepEqual(draft.result.items.map((item) => item.grams), grams, text);
      const match = (food) => matchQuickLogFood(food, (query) => repository.search({ query, source: 'all', limit: 4 }),
        (id) => repository.getById(id));
      if (text.includes('星云')) assert.equal(match(draft.result.items[0]).best, undefined);
      if (names.length === 5) {
        const matches = draft.result.items.map(match);
        assert.ok(matches.every((result) => result.best || (result.ambiguous && result.candidates.length > 1)), text);
        const ambiguous = match(draft.result.items.find((food) => ['奶茶', 'instant noodles'].includes(food.nameZh)));
        assert.equal(ambiguous.best, undefined);
        assert.ok(ambiguous.candidates.length >= 2, '歧义项需要给出多个候选');
        assert.equal(match(draft.result.items.find((food) => /巨无霸|Big Mac/.test(food.nameZh))).best?.id, 'chain-mcdonalds-big-mac');
      }
      if (text.includes('sandwich')) {
        const uncertain = match(draft.result.items[0]);
        assert.equal(uncertain.best, undefined, '只包含部分菜名的候选不能自动入账');
        assert.ok(uncertain.candidates.length >= 2);
      }
    }
    const breakfast = 'Breakfast: 80 g apple and 150 ml full cream milk';
    const draft = await readMealText(breakfast, 'en', undefined, repository.mealTerms);
    assert.deepEqual(draft.result.items.map((food) => [food.nameEn, food.grams]), [['apple', 80], ['full cream milk', 150]],
      'A catalog alias for cream or milk must not add a second drink');
  }
  console.log('Offline meal regression: 10 Chinese and English cases and a compound-name guard passed against SQLite and the Web catalog');
}

const customMilk = {
  ...foodsById['milk-full-cream'],
  id: 'custom-test-milk',
  nameZh: '我手抄的牛奶',
  custom: true,
  tags: ['custom'],
  source: { ...foodsById['milk-full-cream'].source, dataset: 'user-entry', confidence: 'estimate', type: 'label', label: '用户录入' },
};
for (const id of ['milk-full-cream', 'apple', 'egg-boiled']) {
  const members = sqliteFoods.cluster(id, [customMilk]);
  assert.ok(members.some((food) => food.id === id), `有自定义食品时 ${id} 官方聚类仍应包含自身`);
  assert.ok(members.filter((food) => food.tags.includes('fsanz') || food.id === id).length >= 1, `有自定义食品时 ${id} 应保留官方条目`);
}
assert.ok(sqliteFoods.cluster('milk-full-cream', [customMilk]).some((food) => food.id === 'custom-test-milk' || food.id === 'milk-full-cream'), '自定义牛奶只应作为额外来源');
const appleCluster = sqliteFoods.cluster('apple', [customMilk]);
assert.ok(appleCluster.every((food) => food.id !== 'custom-test-milk') || appleCluster.some((food) => food.id === 'apple'), '不相关自定义食品不得挤掉苹果官方条目');
assert.ok(appleCluster.some((food) => food.id === 'apple'), '苹果官方条目必须保留');
assert.ok(!appleCluster.some((food) => food.id === 'custom-test-milk'), '不相关自定义食品不得并进苹果');
assert.ok(catalog.foodCluster('milk-full-cream', [customMilk]).some((food) => food.id === 'milk-full-cream'), '内存目录在有自定义食品时仍应保留官方牛奶');
assert.ok(catalog.foodCluster('egg-boiled', [customMilk]).some((food) => food.id === 'egg-boiled'), '内存目录在有自定义食品时仍应保留官方鸡蛋');

const bulkUserMilk = {
  ...foodsById['milk-full-cream'],
  id: 'user-bulk-milk',
  barcode: '11111111111119',
  tags: ['custom', 'user-label'],
  source: { ...foodsById['milk-full-cream'].source, dataset: 'user-entry', type: 'label', label: '用户录入', confidence: 'estimate' },
};
const withUserLabel = [...foods, bulkUserMilk];
const userLabelIndex = groups.buildClusterIndex(withUserLabel);
assert.ok(!groups.clusterMembers(withUserLabel, userLabelIndex, 'milk-full-cream').some((food) => food.id === 'user-bulk-milk'), '用户批量标签不得自动并进官方牛奶');
assert.ok(groups.clusterMembers(withUserLabel, userLabelIndex, 'user-bulk-milk').every((food) => food.id === 'user-bulk-milk' || food.source.dataset === 'user-entry'), '用户批量标签应保持独立来源');
// catalogDb stays open for food-pack merge tests below

const bokChoyNamed = foods.filter((food) => food.nameZh === '清炒小白菜');
assert.ok(bokChoyNamed.length >= 1 && bokChoyNamed.length <= 8, '清炒小白菜应只覆盖小白菜/bok choy');
assert.ok(bokChoyNamed.every((food) => food.id === 'bok-choy-stir-fry' || /bok choy|pak choy/i.test(food.nameEn)), '清炒小白菜不得套到普通蔬菜炒菜');
assert.equal(nutrition.catalogStatus('apple', ['apple'], []), 'logged');
assert.equal(nutrition.catalogStatus('apple', ['apple'], ['apple']), 'verified');
assert.equal(nutrition.catalogStatus('banana', ['apple'], []), 'unseen');

assert.deepEqual(validation.validateFoodCatalog(foods), [], '开发食品目录应通过基础质量检查');

const persist = await import('../src/domain/persisted-state.ts');
assert.equal(persist.parsePersistedState(null).snapshot.entries.length, 0, '空存储应得到默认快照');
assert.equal(persist.parsePersistedState(null).status, 'empty', '没有历史数据应标记为空');
assert.equal(persist.parsePersistedState(null).writable, true, '首次使用允许写入');
assert.equal(persist.parsePersistedState('{').error, 'invalid-json', '损坏 JSON 应标记恢复');
assert.equal(persist.parsePersistedState('{').writable, false, '读取失败时不得写入空状态');
assert.equal(persist.parsePersistedState('[]').error, 'not-object', '非对象 JSON 应标记恢复');
assert.equal(persist.parsePersistedState('[]').writable, false, '非对象 JSON 不得覆盖原存储');

const legacy = persist.parsePersistedState(JSON.stringify({
  entries: [
    { id: 'ok', foodId: 'apple', servings: 1, meal: 'lunch', recordedAt: '2026-09-06T00:00:00.000Z' },
    { id: 'bad', foodId: 'apple', servings: '1', meal: 'lunch' },
  ],
  profile: { firstName: ' 李 ', energyUnit: 'kcal', targets: { energyKcal: 1800 } },
  favouriteFoodIds: ['apple', '', 3],
}));
assert.equal(legacy.migratedFrom, 0, '缺版本号应按 v0 迁移');
assert.equal(legacy.snapshot.stateVersion, persist.STATE_VERSION, '恢复后应写成当前版本');
assert.equal(legacy.snapshot.entries.length, 1, '无效日记条目应丢弃');
assert.equal(legacy.dropped.entries, 1, '应记录丢弃的日记条数');
assert.equal(legacy.snapshot.profile.firstName, '李', '资料应清洗空白');
assert.equal(legacy.snapshot.profile.energyUnit, 'kcal', '旧资料能量单位应保留');
assert.equal(legacy.snapshot.profile.targets.vegetableServes, 5, '缺份数目标应补默认值');
assert.deepEqual(legacy.snapshot.favouriteFoodIds, ['apple'], '无效收藏 id 应丢弃');
assert.equal(legacy.dropped.ids, 2, '应记录丢弃的 id 数量');

const current = persist.parsePersistedState(persist.serializePersistedState(legacy.snapshot));
assert.equal(current.migratedFrom, persist.STATE_VERSION, '当前版本再读不应当旧数据迁移');
assert.equal(current.snapshot.entries[0].foodId, 'apple');

let released;
const gate = new Promise((resolve) => { released = resolve; });
let startedFirst;
const started = new Promise((resolve) => { startedFirst = resolve; });
const writes = [];
const writer = persist.createSerialWriter(async (value) => {
  if (value === 'one') {
    startedFirst();
    await gate;
  }
  writes.push(value);
  if (value === 'fail') throw new Error('disk full');
});
const firstWrite = writer.enqueue('one');
await started;
void writer.enqueue('two');
const lastWrite = writer.enqueue('three');
released();
await lastWrite;
await firstWrite;
assert.deepEqual(writes, ['one', 'three'], '连续写入应串行且只保留最新快照');

await assert.rejects(() => writer.enqueue('fail'), /disk full/, '写入失败应暴露给调用方');
await writer.enqueue('recovered');
assert.equal(writes.at(-1), 'recovered', '失败后队列应能继续写入');

const split = persist.parseSplitPersistedState({
  diary: persist.serializePersistedSlices(legacy.snapshot).diary,
  profile: persist.serializePersistedSlices(legacy.snapshot).profile,
  personalFoods: persist.serializePersistedSlices(legacy.snapshot).personalFoods,
  recipes: persist.serializePersistedSlices(legacy.snapshot).recipes,
});
assert.equal(split.snapshot.entries[0].foodId, 'apple', '拆分存储应能读回日记');
assert.equal(split.snapshot.profile.firstName, '李', '拆分存储应能读回资料');
assert.deepEqual(split.snapshot.favouriteFoodIds, ['apple'], '拆分存储应能读回收藏');
assert.equal(persist.parseSplitPersistedState({
  legacy: persist.serializePersistedState(legacy.snapshot),
}).snapshot.entries[0].foodId, 'apple', '没有拆分键时应回退到旧单键');
assert.equal(persist.parseSplitPersistedState({ diary: '{' }).writable, false, '拆分键损坏时不得覆盖');

{
  // 单个分区损坏：其余分区照常读出，只重置损坏的分区，并原样存下它的内容。
  const full = persist.emptySnapshot();
  full.entries = [{ id: 'e1', foodId: 'apple', servings: 1, meal: 'snack', recordedAt: '2026-12-01T00:00:00.000Z' }];
  full.portionMemory = { apple: { servings: 2, meal: 'snack' } };
  full.profile = { ...persist.defaultProfile, firstName: '李', language: 'en' };
  full.favouriteFoodIds = ['apple'];
  full.recipes = [{ id: 'r1', nameZh: '早餐', items: [{ foodId: 'apple', servings: 1 }], kind: 'household', createdAt: '2026-12-01T00:00:00.000Z', loggedCount: 0 }];
  full.mealPreps = [{ id: 'm1', nameZh: '鸡胸饭', foodId: 'apple', boxesTotal: 3, boxesLeft: 2, createdAt: '2026-12-01T00:00:00.000Z' }];
  const good = persist.serializePersistedSlices(full);
  const keep = {
    diary: (s) => assert.equal(s.entries[0]?.id, 'e1', '日记应保留'),
    profile: (s) => assert.equal(s.profile.firstName, '李', '资料应保留'),
    personalFoods: (s) => assert.deepEqual(s.favouriteFoodIds, ['apple'], '收藏应保留'),
    recipes: (s) => assert.equal(s.recipes[0]?.id, 'r1', '菜谱应保留'),
    kitchen: (s) => assert.equal(s.mealPreps[0]?.id, 'm1', '厨房应保留'),
  };
  const reset = {
    diary: (s) => { assert.equal(s.entries.length, 0); assert.deepEqual(s.portionMemory, {}); },
    profile: (s) => assert.equal(s.profile, persist.defaultProfile),
    personalFoods: (s) => assert.deepEqual(s.favouriteFoodIds, []),
    recipes: (s) => assert.equal(s.recipes.length, 0),
    kitchen: (s) => assert.equal(s.mealPreps.length, 0),
  };
  const keyOf = {
    diary: persist.DIARY_STORAGE_KEY,
    profile: persist.PROFILE_STORAGE_KEY,
    personalFoods: persist.PERSONAL_FOODS_STORAGE_KEY,
    recipes: persist.RECIPES_STORAGE_KEY,
    kitchen: persist.KITCHEN_STORAGE_KEY,
  };
  for (const broken of Object.keys(keep)) {
    const raw = `{"stateVersion":6,"broken-${broken}"`;
    const restored = persist.parseSplitPersistedState({ ...good, [broken]: raw, migrationComplete: true });
    assert.equal(restored.writable, false, `${broken} 损坏时应暂停自动保存`);
    assert.equal(restored.error, 'invalid-json');
    assert.deepEqual(restored.corrupt, [{ part: broken, key: keyOf[broken], error: 'invalid-json', raw }], `${broken} 损坏时应记下原始内容`);
    for (const [name, check] of Object.entries(keep)) {
      if (name === broken) reset[name](restored.snapshot);
      else check(restored.snapshot);
    }
    const plan = persist.planFreshStart(restored, null, '2026-12-22T00:00:00.000Z');
    assert.ok(plan, `${broken} 损坏时应能只重置该分区`);
    for (const [name, check] of Object.entries(keep)) {
      if (name !== broken) check(plan.snapshot);
    }
    const archive = JSON.parse(plan.archive);
    assert.equal(archive.version, 2);
    assert.equal(archive.records.length, 1);
    assert.equal(archive.records[0].parts[0].raw, raw, `${broken} 的损坏副本应保存原文而不是空快照`);
    assert.equal(archive.records[0].parts[0].key, keyOf[broken]);
  }

  // 非对象 JSON 也算损坏，错误类型保留。
  const notObject = persist.parseSplitPersistedState({ ...good, recipes: '[1,2]', migrationComplete: true });
  assert.equal(notObject.corrupt?.[0].error, 'not-object');
  keep.diary(notObject.snapshot);

  // 两个分区同时损坏，两份原文都要保存。
  const two = persist.parseSplitPersistedState({ ...good, diary: '{', kitchen: 'x', migrationComplete: true });
  assert.deepEqual(two.corrupt?.map((part) => part.part), ['diary', 'kitchen']);
  keep.profile(two.snapshot);
  keep.recipes(two.snapshot);

  // 已有损坏副本时追加记录，不覆盖旧内容；旧版单字符串副本保留为 previous。
  const first = persist.appendCorruptArchive('{"legacy":"old"}', [{ part: 'diary', key: persist.DIARY_STORAGE_KEY, error: 'invalid-json', raw: '{' }], '2026-12-21T00:00:00.000Z');
  const second = JSON.parse(persist.appendCorruptArchive(first, [{ part: 'kitchen', key: persist.KITCHEN_STORAGE_KEY, error: 'invalid-json', raw: 'x' }], '2026-12-22T00:00:00.000Z'));
  assert.deepEqual(second.records.map((record) => record.parts[0].part), ['previous', 'diary', 'kitchen'], '损坏副本应累积保存');
  assert.equal(second.records[0].parts[0].raw, '{"legacy":"old"}');

  // 没有损坏时不生成重置计划。
  assert.equal(persist.planFreshStart(persist.parseSplitPersistedState({ ...good, migrationComplete: true }), null, 'now'), null);

  // 只有旧版整包且损坏：原文进副本。
  const legacyOnly = persist.parseSplitPersistedState({ legacy: '{oops' });
  assert.equal(legacyOnly.writable, false);
  assert.equal(legacyOnly.corrupt?.[0].part, 'legacy');
  assert.equal(JSON.parse(persist.planFreshStart(legacyOnly, null, 'now').archive).records[0].parts[0].raw, '{oops');

  // 迁移中断且旧整包损坏：已迁出的分区不能被空数据挡掉。
  const interruptedBroken = persist.parseSplitPersistedState({ legacy: '{oops', diary: good.diary, migrationComplete: false });
  assert.equal(interruptedBroken.writable, false);
  assert.equal(interruptedBroken.corrupt?.[0].part, 'legacy');
  keep.diary(interruptedBroken.snapshot);
}

const backup = await import('../src/domain/backup.ts');
const exported = backup.serializeBackupFile(legacy.snapshot, '2026-09-06T00:00:00.000Z');
const inspected = backup.inspectBackup(exported);
assert.equal(inspected.ok, true, '当前快照应能做成备份');
if (inspected.ok) {
  assert.equal(inspected.snapshot.entries[0].foodId, 'apple');
  assert.match(backup.describeBackupPreview(inspected.preview), /饮食记录 1 条/);
  const csv = backup.diaryToCsv(inspected.snapshot.entries, foodsById);
  assert.match(csv, /apple/);
  assert.match(csv, /date,meal,foodId/);
}
assert.equal(backup.inspectBackup('{').ok, false, '损坏备份应被拒绝');
assert.equal(backup.inspectBackup('[]').ok, false, '非对象备份应被拒绝');

const trends = await import('../src/domain/trends.ts');
const emptyWeek = trends.periodSummary([], foodsById, targets, 7, '2026-09-06');
assert.equal(emptyWeek.loggedDays, 0, '没有记录时 7 天完整度应为 0');
assert.equal(trends.actionableAdvice(nutrition.emptyNutrients(), nutrition.emptyFoodGroups(), emptyWeek, targets, false).length, 1, '无记录时仍给一条提示');
const sodiumEntries = [];
for (let i = 0; i < 4; i++) {
  const key = nutrition.shiftDateKey('2026-09-06', -i);
  sodiumEntries.push(
    { id: `l${i}`, foodId: 'instant-noodles-cooked', servings: 2, meal: 'lunch', recordedAt: nutrition.dateKeyToRecordedAt(key) },
    { id: `d${i}`, foodId: 'soy-sauce', servings: 1, meal: 'dinner', recordedAt: nutrition.dateKeyToRecordedAt(key) },
  );
}
const saltyWeek = trends.periodSummary(sodiumEntries, foodsById, targets, 7, '2026-09-06');
assert.equal(saltyWeek.loggedDays, 4, '应统计有记录的天数');
assert.ok(saltyWeek.completeDays >= 4, '两顿正餐应算较完整');
assert.ok(saltyWeek.highSodiumDays >= 3, '应识别重复高钠天');
assert.ok(trends.actionableAdvice(nutrition.emptyNutrients(), nutrition.emptyFoodGroups(), saltyWeek, targets, false).some((item) => /钠/.test(item.title)), '应给出减少高钠食物的建议');
assert.match(trends.weekSummaryCsv(sodiumEntries, foodsById, 7, '2026-09-06'), /date,logged,complete/);

const foodPack = await import('../src/domain/food-pack.ts');
const { createMergedFoodRepository } = await import('../src/data/merged-food-repository.ts');

// --- Acceptance criteria for optional food packs (AC1–AC7) ---

// AC4: Wrong sha256 → enable rejected
assert.equal(foodPack.acceptPackEnable('abc', 'abc').ok, true, 'AC4: 相同 sha256 允许启用');
assert.equal(foodPack.acceptPackEnable('abc', 'ABC').ok, true, 'AC4: sha256 比较忽略大小写');
assert.equal(foodPack.acceptPackEnable('abc', 'def').ok, false, 'AC4: sha256 不符应拒绝启用');
assert.equal(foodPack.acceptPackEnable('abc', 'def').reason, 'sha256-mismatch');
assert.equal(foodPack.acceptPackEnable('abc', '').ok, false, 'AC4: 缺少 hash 应拒绝启用');
assert.equal(foodPack.acceptPackEnable('abc', undefined).reason, 'missing-hash');

const packManifestPath = fileURLToPath(new URL('../packs/pack-au-supermarket/manifest.json', import.meta.url));
assert.ok(existsSync(packManifestPath), '应提交 pack-au-supermarket/manifest.json');
const packManifest = foodPack.parseFoodPackManifest(readFileSync(packManifestPath, 'utf8'));
assert.ok(packManifest, 'manifest 应可解析');
assert.equal(packManifest.id, 'pack-au-supermarket');
assert.ok(packManifest.foodCount >= 500 && packManifest.foodCount <= 4000, '资料包规模应在 500–4000');
assert.ok(packManifest.sha256['foods.db'], 'manifest 应含 foods.db sha256');
assert.match(packManifest.licence, /ODbL/i);
assert.match(packManifest.attribution, /Open Food Facts/i);
assert.match(packManifest.downloadUrlPattern, /releases\/download/);

const resolvedFoodsUrl = foodPack.resolvePackAssetUrl(packManifest, 'foods.db');
assert.equal(typeof resolvedFoodsUrl, 'string', 'resolvePackAssetUrl 必须返回字符串');
assert.match(resolvedFoodsUrl, /^https:\/\//, '资料包下载 URL 必须是 https 字符串');
assert.equal(
  resolvedFoodsUrl,
  `https://github.com/MGMTopia/shiheng/releases/download/pack-au-supermarket-v${packManifest.version}/foods.db`,
);
assert.equal(foodPack.assertHttpUrl(resolvedFoodsUrl), resolvedFoodsUrl);
assert.throws(() => foodPack.assertHttpUrl({ url: resolvedFoodsUrl }), /资料包下载地址无效/);
assert.throws(() => foodPack.assertHttpUrl('ftp://example.com/x'), /资料包下载地址无效/);

assert.equal(
  foodPack.toAbsoluteFileUri('/data/user/0/com.example/files/SQLite'),
  'file:///data/user/0/com.example/files/SQLite',
  '裸绝对路径应转为 file:// URI（避免 Android URI is not absolute）',
);
assert.equal(
  foodPack.toAbsoluteFileUri('file:///data/user/0/com.example/files/SQLite'),
  'file:///data/user/0/com.example/files/SQLite',
  '已有 file:// 的路径应原样保留',
);
assert.throws(() => foodPack.toAbsoluteFileUri('relative/path'), /not absolute/);

const packDbPath = fileURLToPath(new URL('../packs/pack-au-supermarket/foods.db', import.meta.url));
assert.ok(existsSync(packDbPath), '应提交 pack foods.db 产物');
const actualPackSha = createHash('sha256').update(readFileSync(packDbPath)).digest('hex');
assert.equal(actualPackSha, packManifest.sha256['foods.db'], '提交的 foods.db 应与 manifest sha256 一致');
assert.equal(foodPack.acceptPackEnable('0'.repeat(64), packManifest.sha256['foods.db']).ok, false, 'AC4: 错误 foods.db 哈希不得启用');

const packDb = new DatabaseSync(packDbPath, { readOnly: true });
const packRepo = createSqliteFoodRepository({
  all: (sql, params = []) => {
    const statement = packDb.prepare(sql);
    return params.length ? statement.all(...params) : statement.all();
  },
  first: (sql, params = []) => {
    const statement = packDb.prepare(sql);
    return params.length ? statement.get(...params) : statement.get();
  },
});
const packSample = packDb.prepare('SELECT id, json FROM foods LIMIT 1').get();
assert.match(packSample.id, /^au:gtin:\d{8,}$/, '资料包食品 id 应为 au:gtin:<barcode>');
const packFood = JSON.parse(packSample.json);
assert.ok(packFood.barcode, '资料包行应含条码');

// AC1: No pack installed → behavior unchanged vs main catalog
const mainOnly = createMergedFoodRepository(sqliteFoods, []);
assert.equal(mainOnly.getByBarcode('9300652010794')?.id, sqliteFoods.getByBarcode('9300652010794')?.id, 'AC1: 无资料包时条码查找与主库一致');
assert.equal(mainOnly.getById('egg-boiled')?.id, sqliteFoods.getById('egg-boiled')?.id, 'AC1: 无资料包时 getById 与主库一致');
assert.deepEqual(
  mainOnly.search({ query: '番茄炒蛋' }).map((food) => food.id),
  sqliteFoods.search({ query: '番茄炒蛋' }).map((food) => food.id),
  'AC1: 无资料包时搜索结果与主库一致',
);

// AC2: After install+enable, in-pack barcode resolves to pack food (scan → /food/[id])
const merged = createMergedFoodRepository(sqliteFoods, [packRepo]);
const scanHit = merged.getByBarcode(packFood.barcode);
assert.equal(scanHit?.id, packFood.id, 'AC2: 启用后资料包条码应命中资料包食品（打开详情用该 id）');
assert.equal(merged.getById(scanHit.id)?.barcode, packFood.barcode, 'AC2: 详情页按 id 可取回同一条包装食品');

// AC3: Search/scan fully offline after install (local SQLite merge only)
assert.ok(
  merged.search({ query: packFood.barcode }).some((food) => food.id === packFood.id),
  'AC3: 启用后离线条码搜索应命中资料包',
);
assert.ok(
  merged.search({ query: packFood.nameEn.slice(0, Math.min(16, packFood.nameEn.length)) }).some((food) => food.id === packFood.id)
    || merged.search({ query: packFood.barcode, source: 'supermarket' }).some((food) => food.id === packFood.id),
  'AC3: 启用后离线名称/超市筛选搜索应能命中资料包',
);
assert.equal(merged.getById('egg-boiled')?.id, 'egg-boiled', 'AC3: 启用资料包后主库仍可离线查询');

// AC7: Same barcode — custom food wins over pack
const customOverride = {
  ...packFood,
  id: packFood.id,
  nameZh: '我手抄的同条码食品',
  custom: true,
  tags: ['custom'],
  source: { ...packFood.source, dataset: 'user-entry', type: 'label', label: '用户录入', confidence: 'estimate' },
};
assert.equal(merged.getById(packFood.id, [customOverride])?.nameZh, '我手抄的同条码食品', 'AC7: 自定义同 id 覆盖资料包');
assert.equal(merged.getByBarcode(packFood.barcode, [customOverride])?.nameZh, '我手抄的同条码食品', 'AC7: 自定义同条码覆盖资料包');

// AC5: Uninstall → only main + custom for lookups; diary entries untouched
const diaryBeforeUninstall = [
  { id: 'd1', foodId: packFood.id, servings: 1, meal: 'snack', recordedAt: '2026-09-09T00:00:00.000Z' },
  { id: 'd2', foodId: 'egg-boiled', servings: 1, meal: 'breakfast', recordedAt: '2026-09-09T01:00:00.000Z' },
];
const diarySnapshot = JSON.stringify(diaryBeforeUninstall);
const afterUninstall = createMergedFoodRepository(sqliteFoods, []);
assert.equal(afterUninstall.getById(packFood.id), undefined, 'AC5: 卸载后资料包 id 不再可查');
assert.notEqual(afterUninstall.getByBarcode(packFood.barcode)?.id, packFood.id, 'AC5: 卸载后条码不再走资料包');
assert.equal(afterUninstall.getById('egg-boiled')?.id, 'egg-boiled', 'AC5: 卸载后主库仍可查');
assert.equal(afterUninstall.getById(packFood.id, [customOverride])?.nameZh, '我手抄的同条码食品', 'AC5: 卸载后自定义仍可查');
assert.equal(JSON.stringify(diaryBeforeUninstall), diarySnapshot, 'AC5: 卸载资料包不得改动日记条目数组');
assert.equal(diaryBeforeUninstall[0].foodId, packFood.id, 'AC5: 日记仍可保留已卸载资料包的 foodId 引用');

packDb.close();
catalogDb.close();

// AC6: ODbL / Open Food Facts attribution visible when pack enabled
let packState = foodPack.emptyFoodPackInstallState();
assert.deepEqual(foodPack.enabledPackAttributions(packState), [], 'AC6: 未启用时不展示署名');
packState = foodPack.upsertPackRecord(packState, {
  id: 'pack-au-supermarket',
  version: '1.0.0',
  enabled: true,
  installedAt: '2026-09-09T00:00:00.000Z',
  foodsDbSha256: actualPackSha,
  foodCount: packManifest.foodCount,
  attribution: packManifest.attribution,
  licence: packManifest.licence,
  title: packManifest.title,
});
const attrs = foodPack.enabledPackAttributions(packState);
assert.equal(attrs.length, 1, 'AC6: 启用后应展示署名');
assert.match(attrs[0].attribution, /Open Food Facts/i, 'AC6: 署名含 Open Food Facts');
assert.match(attrs[0].licence, /ODbL/i, 'AC6: 署名含 ODbL');
assert.match(attrs[0].attribution, /ODbL/i, 'AC6: 署名正文含 ODbL');
packState = foodPack.setPackEnabled(packState, 'pack-au-supermarket', false);
assert.deepEqual(foodPack.enabledPackAttributions(packState), [], 'AC6: 停用后隐藏署名');
assert.deepEqual(foodPack.enabledPackIds(packState), []);
packState = foodPack.removePackRecord(packState, 'pack-au-supermarket');
assert.equal(packState.packs.length, 0, '卸载应移除安装记录');

assert.equal(foodPack.comparePackVersions('1.0.0', '1.0.0'), 0);
assert.equal(foodPack.comparePackVersions('1.0.0', '1.0.1'), -1, 'AC8: 更高版本视为可更新');
assert.equal(foodPack.comparePackVersions('1.0.2', '1.0.1'), 1);
assert.equal(foodPack.classifyPackRemote({ installedVersion: packManifest.version, remote: packManifest }).status, 'current');
assert.equal(foodPack.classifyPackRemote({
  installedVersion: '1.0.0',
  remote: { ...packManifest, version: '1.0.1' },
}).status, 'update', 'AC8: 远程版本更高时应提示更新');
assert.equal(foodPack.classifyPackRemote({
  installedVersion: '1.0.0',
  installedSha256: 'aa',
  remote: { ...packManifest, version: '1.0.0', sha256: { ...packManifest.sha256, 'foods.db': 'bb' } },
}).status, 'replaced', 'AC8: 同版本哈希变化应提示重新下载');
assert.match(foodPack.packCatalogManifestUrl('pack-au-supermarket'), /raw\.githubusercontent\.com\/MGMTopia\/shiheng\/main\/mobile\/packs\/pack-au-supermarket\/manifest\.json/);
assert.ok(foodPack.packManifestLookupUrls('pack-au-supermarket', packManifest).includes(foodPack.packCatalogManifestUrl('pack-au-supermarket')));
const privacySource = readFileSync(fileURLToPath(new URL('../src/i18n/messages.ts', import.meta.url)), 'utf8');
assert.match(privacySource, /不会静默自动更新资料包|资料包更新/);
assert.match(privacySource, /手动检查 GitHub/);
assert.match(privacySource, /Wi‑Fi 下于启动时向 Expo 查询/);
assert.match(privacySource, /Overpass/);


// ---------- 2.0: units, barcodes, AI output, online lookup, fun ----------
const units = await import('../src/domain/units.ts');
const gtin = await import('../src/domain/gtin.ts');
const aiSchema = await import('../src/domain/ai-schema.ts');
const offProduct = await import('../src/domain/off-product.ts');
const aiMatch = await import('../src/domain/ai-match.ts');
const fun = await import('../src/domain/fun.ts');

const base = { tags: [], category: 'staple' };
assert.equal(units.describeServing({ ...base, servingLabel: 'oz', servingGrams: 28.35 }).full, '1 份（28 g）', 'oz 显示为 1 份 + 克');
assert.equal(units.describeServing({ ...base, servingLabel: '8 fl oz', servingGrams: 240, tags: ['drink'] }).full, '1 份（240 ml）', 'fl oz 不应显示成 8 杯');
assert.equal(units.describeServing({ ...base, servingLabel: 'cup (8 fl oz)', servingGrams: 244, category: 'dairy' }).label, '1 杯');
assert.equal(units.describeServing({ ...base, servingLabel: '2 tablespoon', servingGrams: 30 }).label, '2 汤匙');
assert.equal(units.describeServing({ ...base, servingLabel: 'RACC', servingGrams: 55 }).label, '1 份');
assert.equal(units.describeServing({ ...base, servingLabel: 'Quantity not specified', servingGrams: 100 }).label, '1 份');
assert.equal(units.describeServing({ ...base, servingLabel: '1 碗', servingGrams: 180 }, 1.5).full, '1.5 碗（180 g）'.replace('180', '270'));
assert.equal(units.describeServing({ ...base, servingLabel: '1 slice', servingGrams: 36 }, 2).label, '2 片');
assert.equal(units.describeServing({ ...base, servingLabel: '1 杯', servingGrams: 250, category: 'drink' }, 0.5).label, '半 杯');
assert.equal(units.describeServing({ ...base, servingLabel: '1 cup', servingGrams: 190 }, 0.5, 'en').label, '½ cup', '英文半杯不用复数');
assert.equal(units.describeServing({ ...base, servingLabel: '1 cup', servingGrams: 190 }, 2, 'en').label, '2 cups', '英文两杯用复数');
assert.equal(units.describeServing({ ...base, servingLabel: '100 g', servingGrams: 100 }).label, '1 份');

assert.ok(gtin.sameGtin('012345678905', '0012345678905'), 'UPC-A 与带前导 0 的 EAN-13 是同一商品');
assert.ok(!gtin.sameGtin('9300652010794', '9300652010795'));
assert.ok(gtin.validGtin('9300652010794') || !gtin.validGtin('9300652010795'), '校验位函数可用');
assert.ok(gtin.validGtin('4006381333931'), 'EAN-13 校验位');
assert.ok(!gtin.validGtin('4006381333932'));

assert.deepEqual(aiSchema.extractJsonObject('好的：```json\n{"a":1}\n```'), { a: 1 }, '能从 markdown 代码块取出 JSON');
assert.equal(aiSchema.extractJsonObject('没有 JSON'), null);
const meal = aiSchema.normalizeMealResult({
  meal: 'lunch', summary: '咖喱饭加奶茶',
  items: [
    { nameZh: '咖喱鸡饭', nameEn: 'Chicken curry rice', grams: '450', category: 'mixed', searchTerms: ['咖喱鸡', 'curry rice'], per100g: { energyKcal: 160, proteinG: 7, sodiumMg: 380, fibreG: null } },
    { nameZh: '珍珠奶茶', grams: 99999, liquid: true, category: 'nope', per100g: { energyKj: 300, proteinG: -3 } },
    { nameEn: '' },
  ],
});
assert.equal(meal.items.length, 2, '无名条目应被丢弃');
assert.equal(meal.meal, 'lunch');
assert.equal(meal.items[0].grams, 450, '字符串克数应解析');
assert.equal(meal.items[0].per100g.fibreG, null, '未知营养素保持 null，不当成 0');
assert.equal(meal.items[1].grams, 3000, '克数应封顶');
assert.equal(meal.items[1].category, 'mixed', '未知分类回退 mixed');
assert.ok(Math.abs(meal.items[1].per100g.energyKcal - 71.7) < 0.1, 'kJ 自动换算 kcal');
assert.equal(meal.items[1].per100g.proteinG, null, '负数视为缺失');
assert.equal(aiSchema.normalizeLabelResult({ nameZh: '', per100g: {} }), null, '读不出营养表返回 null');
const label = aiSchema.normalizeLabelResult({ nameZh: '原味薯片', nameEn: 'Original Chips', servingGrams: 27, barcode: '9 300 000 000 001', per100g: { energyKcal: 530, sodiumMg: 520 } });
assert.equal(label.barcode, '9300000000001');
const dishes = aiSchema.normalizeDishes({ dishes: [{ nameZh: '番茄炒蛋', servings: 2, minutes: 15, ingredients: [{ name: '鸡蛋', grams: 120 }, { name: '' }], steps: ['打蛋', '炒'], perServingGrams: 220, per100g: { energyKcal: 120 }, tags: ['快手'] }] });
assert.equal(dishes.dishes[0].ingredients.length, 1);
assert.equal(dishes.dishes[0].perServingGrams, 220);

const offDraft = offProduct.offProductToDraft('9300652010794', {
  product_name: 'Weet-Bix', brands: 'Sanitarium, Other', serving_size: '2 biscuits (30 g)', serving_quantity: 30,
  categories_tags: ['en:breakfast-cereals'], nutriments: { 'energy-kj_100g': 1500, proteins_100g: 12.5, salt_100g: 0.7, fiber_100g: 11 },
});
assert.ok(offDraft, 'OFF 商品应转换为草稿');
assert.equal(offDraft.brand, 'Sanitarium');
assert.equal(offDraft.servingGrams, 30);
assert.equal(offDraft.nutrientsPer100g.sodiumMg, 280, '盐换算钠 mg');
assert.ok(Math.abs(offDraft.nutrientsPer100g.energyKcal - 358.5) < 0.2);
assert.equal(offProduct.offProductToDraft('1', { product_name: 'x', nutriments: {} }), null, '无营养数据不建档');

const curryItem = meal.items[0];
const fakeCatalog = [
  { ...foodsById['tomato-egg'], id: 'curry-powder', nameZh: '咖喱粉', nameEn: 'Curry powder', aliases: [] },
  { ...foodsById['tomato-egg'], id: 'curry-rice', nameZh: '咖喱鸡饭', nameEn: 'Chicken curry rice', aliases: [] },
];
const strong = aiMatch.matchCatalog(curryItem, (q) => fakeCatalog.filter((f) => f.nameZh.includes(q.slice(0, 2)) || f.nameEn.toLowerCase().includes(q.toLowerCase())));
assert.equal(strong.best?.id, 'curry-rice', '同名菜应自动匹配库');
const weak = aiMatch.matchCatalog(curryItem, () => [fakeCatalog[0]]);
assert.equal(weak.best, undefined, '只有咖喱粉时不能自动替换成咖喱粉');
assert.equal(weak.candidates.length, 1);
assert.equal(aiMatch.draftFromAiItem(curryItem, 300).servingGrams, 300);
assert.equal(aiMatch.aiSource().dataset, 'ai-estimate');

const today = nutrition.localDateKey();
const mk = (foodId, daysAgo) => ({ id: `${foodId}-${daysAgo}`, foodId, servings: 1, meal: 'lunch', recordedAt: nutrition.dateKeyToRecordedAt(nutrition.shiftDateKey(today, -daysAgo)) });
const vegFood = { ...foodsById['tomato-egg'], id: 'v1', nameZh: '西兰花', nameEn: 'Broccoli', category: 'vegetable' };
const fruitFood = { ...foodsById['tomato-egg'], id: 'f1', nameZh: '蓝莓', nameEn: 'Blueberries', category: 'fruit' };
const riceFood = { ...foodsById['tomato-egg'], id: 'r1', nameZh: '白米饭', nameEn: 'White rice', category: 'staple' };
const funIndex = { v1: vegFood, f1: fruitFood, r1: riceFood };
const variety = fun.weeklyVariety([mk('v1', 0), mk('f1', 2), mk('r1', 1), mk('v1', 3), mk('r1', 20)], funIndex, today);
assert.equal(variety.plants.length, 2, '植物多样性按种类去重');
assert.ok(variety.colours.includes('green') && variety.colours.includes('purple'));
assert.ok(!variety.newThisWeek.includes('白米饭'), '以前吃过的不算新尝试');
const dishVariety = fun.weeklyVariety([mk('tomato-egg', 0)], { 'tomato-egg': foodsById['tomato-egg'] }, today, (id) => foodsById[id]);
assert.ok(dishVariety.plants.some((name) => name.includes('番茄')), '番茄炒蛋里的番茄要算进植物多样性');
assert.ok(!dishVariety.plants.some((name) => /油/.test(name)), '少量用油不算一种植物');
assert.equal(fun.walkMinutes(400), 100);
assert.equal(fun.daysSinceLastEntry([mk('v1', 3)], today), 3);
assert.match(fun.comebackMessage(3), /没关系/);
assert.equal(fun.comebackMessage(1), null);
const emptyTitle = fun.weeklyTitle({ loggedDays: 0, completeDays: 0, days: 7, averageEnergyKcal: null, averageProteinG: null, averageFibreG: null, averageSodiumMg: null, groupsAverage: { vegetableServes: 0, grainServes: 0, proteinServes: 0, fruitServes: 0 }, highSodiumDays: 0, lowFibreDays: 0, lowVegDays: 0, lowFruitDays: 0 }, targets, variety);
assert.equal(emptyTitle.title, '神秘食客');

const overlay = await import('../src/domain/overlay.ts');
const drinks = await import('../src/domain/drinks.ts');
const shopping = await import('../src/domain/shopping.ts');
const prepRecipeBase = { nameZh: '测试', nameEn: 'Test', createdAt: '2026-12-19T00:00:00.000Z', loggedCount: 0, kind: 'household', source: foodsById['tomato-egg'].source };
const sodium = await import('../src/domain/sodium.ts');
const compare = await import('../src/domain/compare.ts');
const mealPrep = await import('../src/domain/meal-prep.ts');
const drinkTemplates = await import('../src/data/drink-templates.ts');

const painted = overlay.applyOverlay(tomatoEgg, { foodId: 'tomato-egg', nameZh: '家里的番茄炒蛋', nutrientsPer100g: { energyKcal: 90 }, updatedAt: '2026-12-19T00:00:00.000Z' });
assert.equal(painted.nameZh, '家里的番茄炒蛋');
assert.equal(painted.nutrientsPer100g.energyKcal, 90);
assert.equal(overlay.applyOverlay(tomatoEgg, null).nameZh, tomatoEgg.nameZh);

const milkTea = drinkTemplates.DRINK_TEMPLATES[0];
const noSugar = drinks.adjustDrink(milkTea, '0', []);
const fullSugar = drinks.adjustDrink(milkTea, '100', ['pearls']);
assert.ok(fullSugar.nutrients.energyKcal > noSugar.nutrients.energyKcal, '全糖加珍珠应高于无糖');
assert.ok(drinks.drinkDraft(milkTea, '30', []).servingGrams === 500);

const plan = shopping.upsertPlanSlot(shopping.emptyWeekPlan(), { weekday: 1, meal: 'dinner', recipeId: 'missing', label: '测试' });
assert.equal(plan.slots.length, 1);
assert.equal(shopping.buildShoppingList(plan, [], {}).length, 0);
const dishPlan = shopping.upsertPlanSlot(shopping.emptyWeekPlan(), { weekday: 2, meal: 'dinner', recipeId: 'te', label: '番茄炒蛋' });
const dishList = shopping.buildShoppingList(dishPlan, [{ ...prepRecipeBase, id: 'te', items: [{ foodId: 'tomato-egg', servings: 1 }] }], foodsById);
assert.ok(!dishList.some((item) => item.key === 'tomato-egg'), '购物清单不该出现成品菜');
assert.ok(dishList.some((item) => item.nameZh === '番茄') && dishList.some((item) => item.nameZh === '鸡蛋'), '购物清单要拆成番茄和鸡蛋');

const sodiumView = sodium.sodiumBreakdown(
  [{ id: 's1', foodId: 'tomato-egg', servings: 1, meal: 'dinner', recordedAt: '2026-12-19T10:00:00.000Z' }],
  { 'tomato-egg': tomatoEgg },
);
assert.ok(sodiumView.totalMg >= 0);
assert.ok(compare.compareFoods(tomatoEgg, tomatoEgg, 'kcal').lines.length >= 3);

const prepRecipe = { id: 'household-prep', nameZh: '番茄炒蛋', nameEn: 'Tomato egg', items: [{ foodId: 'tomato-egg', servings: 4 }], createdAt: '2026-12-19T00:00:00.000Z', loggedCount: 0, kind: 'household', source: tomatoEgg.source };
// A recipe is one plate: 4 portions in 4 boxes = one plate per box; 8 portions in 4 boxes = two plates per box.
const prepPlateKcal = mealPrep.recipeNutrients(prepRecipe, { 'tomato-egg': tomatoEgg }).energyKcal;
const boxKcal = (draft) => draft.nutrientsPer100g.energyKcal * draft.servingGrams / 100;
const prepDraft = mealPrep.mealPrepDraft(prepRecipe, { 'tomato-egg': tomatoEgg }, 4);
assert.ok(prepDraft && prepDraft.servingLabel.startsWith('1 盒'));
assert.ok(Math.abs(boxKcal(prepDraft) - prepPlateKcal) / prepPlateKcal < 0.01, 'one portion per box should equal one recipe plate');
const bigPot = mealPrep.mealPrepDraft(prepRecipe, { 'tomato-egg': tomatoEgg }, 4, 8);
assert.ok(Math.abs(boxKcal(bigPot) - 2 * prepPlateKcal) / prepPlateKcal < 0.01, '8 portions in 4 boxes should be two plates per box');
const unknownSugar = { ...tomatoEgg, id: 'no-sugar', nutrientsPer100g: { ...tomatoEgg.nutrientsPer100g, sugarG: null } };
const prepUnknown = mealPrep.mealPrepDraft({ ...prepRecipe, items: [{ foodId: 'no-sugar', servings: 1 }] }, { 'no-sugar': unknownSugar }, 2);
assert.equal(prepUnknown.nutrientsPer100g.sugarG, null, 'unknown nutrients stay unknown in a meal-prep box');

// Local meal parsing never invents nutrition, and portion guesses stay realistic.
const localMeal = await import('../src/domain/local-meal.ts');
const parsedMeal = localMeal.parseMealLocally('午饭一碗米饭，番茄炒蛋，一杯珍珠奶茶，一杯牛奶');
const parsedMealEn = localMeal.parseMealLocally('Lunch: a bowl of rice, tomato egg, and a cup of pearl milk tea', 'en');
assert.equal(parsedMealEn.meal, 'lunch', '英文无模型拆句应识别午餐');
assert.ok(parsedMealEn.items.length >= 3, '英文无模型拆句应拆出多项');
const eggsRice = localMeal.parseMealLocally('I had two eggs and a bowl of rice for lunch', 'en');
assert.equal(eggsRice.meal, 'lunch');
assert.equal(eggsRice.items.find((item) => /egg/i.test(item.nameEn))?.nameEn, 'eggs');
assert.equal(eggsRice.items.find((item) => /egg/i.test(item.nameEn))?.grams, 120);
assert.equal(eggsRice.items.find((item) => /rice/i.test(item.nameEn))?.nameEn, 'rice');
assert.equal(eggsRice.items.find((item) => /rice/i.test(item.nameEn))?.grams, 200);
const almonds = localMeal.parseMealLocally('a pack of almonds', 'en');
assert.equal(almonds.items[0]?.nameEn, 'almonds');
const yoghurt = localMeal.parseMealLocally('one serve of yoghurt', 'en');
assert.equal(yoghurt.items[0]?.nameEn, 'yoghurt');
assert.match(parsedMealEn.summary ?? '', /Split on this device/, '英文无模型拆句摘要应为英文');
assert.equal(parsedMeal.meal, 'lunch');
assert.ok(parsedMeal.items.every((item) => item.placeholder === true), 'local items are placeholders until matched to the catalog');
assert.equal(parsedMeal.items.find((item) => item.nameZh.includes('米饭')).grams, 200);
assert.equal(parsedMeal.items.find((item) => item.nameZh.includes('奶茶')).grams, 500);
assert.equal(parsedMeal.items.find((item) => item.nameZh.includes('牛奶')).grams, 250);

// Official-name translation never invents a main word, and qualifiers read as Chinese.
const enZh = await import('../src/domain/en-zh.ts');
assert.equal(enZh.translateOfficialName('Rice crackers'), '米饼', 'rice crackers are not rice');
assert.equal(enZh.translateOfficialName('Rice qwertyish'), undefined, 'an unknown head word keeps the English name');
assert.equal(enZh.translateOfficialNameDetailed('Rice qwertyish').searchAlias, '米饭');
assert.ok(!foods.some((food) => food.nameZh === '米饭' && /cracker/i.test(food.nameEn)), 'rice crackers must not show as 米饭');
assert.equal(enZh.translateOfficialName('Cheese, brie'), '奶酪（布里）');
const qualified = enZh.translateOfficialNameDetailed('Cheese, qwertyish, raw');
assert.ok(!/qwertyish/.test(qualified.name ?? ''), 'an unknown qualifier word is left out of the display name');
assert.match(qualified.nameWithEnglish ?? '', /qwertyish/, 'and kept for telling colliding foods apart');
assert.match(enZh.translateOfficialName('Beer, full strength (alcohol 4-4.9% v/v)') ?? '', /4~4\.9%/, 'ranges stay one range');
assert.match(enZh.translateOfficialName('Beef, rib, separable lean only, trimmed to 1/8" fat, cooked') ?? '', /纯瘦.*1\/8/);
// A brand or variety in English is fine ("土豆（Desiree）"); leftover lowercase English phrases
// from word-by-word translation ("奶酪（use sandwiches）") are not.
const leftoverEnglish = foods.filter((food) => /[\u4e00-\u9fff]/.test(food.nameZh) && /\b[a-z]{3,} [a-z]{3,}\b/.test(food.nameZh));
assert.ok(leftoverEnglish.length < 40, `leftover English phrases in Chinese names, now ${leftoverEnglish.length}: ${leftoverEnglish.slice(0, 5).map((food) => food.nameZh).join(' / ')}`);
const reviewedFoods = foods.filter((food) => food.source.dataset === 'usda-fdc' || food.source.dataset?.startsWith('fsanz'));
const reviewedWithChinese = reviewedFoods.filter((food) => /[\u4e00-\u9fff]{2}/.test(food.nameZh)).length;
assert.ok(reviewedWithChinese / reviewedFoods.length > 0.97, `official foods should almost all have a Chinese name, now ${reviewedWithChinese}/${reviewedFoods.length}`);
assert.equal(foodsById['ausnut-11202006']?.aliases.includes('米饭') ?? false, false, 'guessed Chinese aliases from the old import are dropped');
assert.notEqual(
  enZh.translateOfficialName('Beef, ground, 70% lean meat / 30% fat, raw'),
  enZh.translateOfficialName('Beef, ground, 95% lean meat / 5% fat, raw'),
  'different fat levels keep different names',
);

const links = await import('../src/domain/external-links.ts');
assert.match(links.woolworthsSearchUrl('oat milk'), /woolworths\.com\.au/);
assert.match(links.colesSearchUrl('牛奶'), /coles\.com\.au\/search\/products/);
assert.match(links.aldiSearchUrl('milk'), /aldi\.com\.au\/results/);
assert.match(links.googleMapsSearchUrl('restaurants'), /google\.com\/maps/);
assert.match(links.appleMapsSearchUrl('restaurants near Chatswood'), /maps\.apple\.com/);
assert.match(links.googleMapsDirectionsUrl('Woolworths Chatswood'), /google\.com\/maps\/dir/);
assert.equal(links.openFoodFactsProductUrl('9300 6520 10794'), 'https://world.openfoodfacts.org/product/9300652010794');
assert.equal(links.nearbyQuery('Chinese restaurant', 'Chatswood'), 'Chinese restaurant near Chatswood');
assert.match(links.nearbyMapLinks('Chatswood')[0].google, /Chatswood/);
assert.match(links.usdaFoodUrl('171906'), /food-details\/171906/);
assert.ok(links.officialSourceLinks({ dataset: 'fsanz-ausnut', barcode: '9300652010794' }).length >= 2);
assert.match(links.shoppingListShareText([{ nameZh: '牛奶', nameEn: 'milk', grams: 1000 }]), /woolworths\.com\.au/);

const localMealParser = localMeal;
const parsedLocal = localMealParser.parseMealLocally('午饭一份牛肉面，加了个卤蛋，喝了半瓶可乐');
assert.equal(parsedLocal.meal, 'lunch');
assert.ok(parsedLocal.items.length >= 3, '本机拆句应拆出多项');
assert.ok(parsedLocal.items.some((item) => item.nameZh.includes('牛肉面')));
assert.ok(parsedLocal.items.some((item) => item.liquid && item.nameZh.includes('可乐')));

const migratedKitchen = persist.parsePersistedState(JSON.stringify({ stateVersion: 5, entries: [], profile: { firstName: '朋友' } }));
assert.equal(migratedKitchen.snapshot.stateVersion, persist.STATE_VERSION);
assert.deepEqual(migratedKitchen.snapshot.overlays, []);
assert.equal(migratedKitchen.snapshot.profile.language, 'zh');

console.log('Domain checks passed: nutrition math, shared meals, recipes vs foods, sources, catalog quality, persistence, backup, trends, food packs (AC1–AC7), remote pack updates (AC8), units, barcodes, AI output validation, online lookup, weekly fun, overlays, drinks, shopping, sodium, compare and meal prep.');

// Community labels that disagree with themselves stay out of the catalog.
const labelCheck = await import('../src/domain/food-validation.ts');
assert.equal(labelCheck.labelEnergyConsistent({ energyKcal: 123.6, proteinG: 0, carbsG: 0, fatG: 91.6, fibreG: null }), false, 'olive oil at 124 kcal with 92 g fat is a typo');
assert.equal(labelCheck.labelEnergyConsistent({ energyKcal: 884, proteinG: 0, carbsG: 0, fatG: 100, fibreG: null }), true);
assert.equal(labelCheck.labelEnergyConsistent({ energyKcal: 50, proteinG: null, carbsG: 10, fatG: 1, fibreG: null }), true, 'rows that cannot be checked pass');
assert.ok(!foods.some((food) => food.nameEn === 'Australian Extra Virgin Olive Oil' && food.nutrientsPer100g.energyKcal < 500), 'inconsistent label rows are filtered out');
console.log('Label consistency checks passed.');

// State labels sit beside the Chinese name instead of inside it.
const foodState = await import('../src/domain/food-state.ts');
assert.deepEqual(foodState.foodStateTags('Beef, rib, separable lean only, cooked, broiled'), ['烤']);
assert.deepEqual(foodState.foodStateTags('Salmon, baked, roasted, fried, grilled or BBQ\'d, no added fat'), ['熟', '无油'], 'any-method foods just say cooked');
assert.deepEqual(foodState.foodStateTags('Sardine, canned in water, drained'), ['罐头', '沥干']);
assert.deepEqual(foodState.foodStateTags('Rice, white, uncooked'), ['生']);
assert.deepEqual(foodState.visibleStateTags({ nameZh: '生菜', nameEn: 'Lettuce, raw' }), [], 'a label the name already says is not repeated');

// Week menu: auto-fill respects what the household does not eat, never repeats a dish, and scales the shopping list.
{
  const plan = await import('../src/domain/shopping.ts');
  const dishes = foods.filter((food) => food.composition);
  assert.deepEqual(plan.dishAvoidTags(dishes.find((food) => food.nameZh === '番茄炒蛋')), [], 'tomato and egg contains no meat');
  assert.ok(plan.dishAvoidTags(dishes.find((food) => food.nameZh === '麻婆豆腐')).includes('spicy'));
  const slots = plan.autofillWeek({ slots: [], avoid: ['beef', 'pork'] }, dishes, 42);
  assert.equal(slots.length, 14, 'fills lunch and dinner every day');
  assert.equal(new Set(slots.map((slot) => slot.foodId)).size, 14, 'no dish twice a week');
  for (const slot of slots) {
    const dish = dishes.find((food) => food.id === slot.foodId);
    assert.ok(!plan.dishAvoidTags(dish).some((tag) => tag === 'beef' || tag === 'pork'), `${dish.nameZh} should be skipped for no beef/pork`);
  }
  const index = Object.fromEntries(foods.map((food) => [food.id, food]));
  const one = plan.buildShoppingList({ slots: slots.slice(0, 2) }, [], index, (id) => index[id]);
  const three = plan.buildShoppingList({ slots: slots.slice(0, 2), people: 3 }, [], index, (id) => index[id]);
  const sum = (list) => list.reduce((total, item) => total + item.grams, 0);
  assert.ok(Math.abs(sum(three) - sum(one) * 3) <= three.length, 'three people buy three times as much');
}

// Every food lands on one of five source marks.
{
  const { sourceKind } = await import('../src/domain/source-kind.ts');
  const tomatoEgg = foods.find((food) => food.nameZh === '番茄炒蛋');
  assert.equal(sourceKind(tomatoEgg), 'estimate');
  assert.equal(sourceKind(foods.find((food) => food.id === 'ausnut-24601002')), 'official');
  assert.equal(sourceKind({ ...tomatoEgg, custom: true, barcode: '9300650658615', source: { ...tomatoEgg.source, dataset: 'user-entry' } }), 'packaged');
  assert.equal(sourceKind({ ...tomatoEgg, custom: true, tags: ['custom', 'restaurant'], source: { ...tomatoEgg.source, dataset: 'user-entry' } }), 'restaurant');
  assert.equal(sourceKind({ ...tomatoEgg, custom: true, barcode: undefined, source: { ...tomatoEgg.source, dataset: 'user-entry' } }), 'mine');
}
console.log('Week menu and source checks passed.');

// Nearby places, chain menus and remembered visits.
{
  const places = await import('../src/domain/places.ts');
  assert.equal(places.roundCoord(-33.868819), -33.869, 'coordinates leave the phone rounded to about 100 m');
  assert.ok(places.overpassQuery(-33.868819, 151.209295).includes('around:1200,-33.869,151.209'));
  const parsed = places.parseOverpass({ elements: [
    { type: 'node', id: 1, lat: -33.87, lon: 151.21, tags: { amenity: 'fast_food', name: "McDonald's", brand: "McDonald's" } },
    { type: 'way', id: 2, center: { lat: -33.869, lon: 151.209 }, tags: { amenity: 'restaurant', name: '老成都', cuisine: 'chinese;sichuan' } },
    { type: 'node', id: 3, lat: -33.87, lon: 151.21, tags: { amenity: 'bench', name: 'x' } },
    { type: 'node', id: 4, lat: -33.87, lon: 151.21, tags: { amenity: 'cafe' } },
  ] }, -33.869, 151.209);
  assert.equal(parsed.length, 2, 'only named eating places');
  assert.equal(parsed[0].name, '老成都', 'nearest first');
  assert.equal(places.cuisineIdForPlace(parsed[0]), 'sichuan', 'sichuan wins over plain chinese');
  assert.equal(places.chainIdForPlace(parsed[1]), 'mcdonalds');
  assert.equal(places.chainIdForPlace({ name: 'KFC Town Hall' }), 'kfc');
  assert.equal(places.chainIdForPlace({ name: 'Subway Central' }), 'subway');
  assert.equal(places.cuisineIdForPlace({ name: '兰州拉面', cuisines: [], amenity: 'restaurant' }), 'noodles');

  const t0 = new Date('2026-12-20T12:00:00Z');
  let visits = places.recordVisit([], { placeId: 'osm-node-1', name: "McDonald's", chainId: 'mcdonalds' }, 'a', 1, t0);
  visits = places.recordVisit(visits, { placeId: 'osm-node-1', name: "McDonald's", chainId: 'mcdonalds' }, 'b', 1, new Date('2026-12-20T12:10:00Z'));
  assert.equal(visits[0].count, 1, 'two dishes at one meal are one visit');
  visits = places.recordVisit(visits, { placeId: 'osm-node-1', name: "McDonald's", chainId: 'mcdonalds' }, 'a', 2, new Date('2026-12-22T12:00:00Z'));
  assert.equal(visits[0].count, 2);
  assert.deepEqual(visits[0].foods.find((food) => food.foodId === 'a'), { foodId: 'a', servings: 2, count: 2 }, 'keeps the last portion and how often');
  assert.equal(places.rankPlaces(parsed, visits)[0].name, "McDonald's", 'visited places come first');

  const chains = await import('../src/data/chain-foods.ts');
  assert.equal(chains.CHAINS.length, 5);
  const bigMac = foods.find((food) => food.id === chains.chainFoodId('mcdonalds', 'Big Mac'));
  assert.ok(bigMac, 'chain items are in the library');
  assert.equal(bigMac.nameZh, '麦当劳巨无霸');
  assert.ok(Math.abs(nutrition.nutrientsForServing(bigMac, 1).energyKcal * 4.184 - 2600) < 1, 'a serve is the published kJ');
  const whopper = foods.find((food) => food.id === chains.chainFoodId('hungry-jacks', 'Whopper'));
  assert.equal(whopper.source.confidence, 'medium', 'published energy that disagrees with its own macros is marked');
  assert.equal(bigMac.source.confidence, 'high');
  assert.equal(chains.chainDishName(chains.CHAINS[0], bigMac.nameZh), '巨无霸');

  const state = await import('../src/domain/persisted-state.ts');
  const saved = state.serializePersistedSlices({ ...state.emptySnapshot(), placeVisits: visits });
  const restored = state.parseSplitPersistedState({ kitchen: saved.kitchen });
  assert.equal(restored.snapshot.placeVisits[0].placeId, 'osm-node-1', 'visits survive a restart');
  assert.equal('lat' in restored.snapshot.placeVisits[0], false, 'no coordinates are stored');
}
console.log('Nearby place, chain menu and visit checks passed.');

{
  const i18n = await import('../src/i18n/messages.ts');
  assert.deepEqual(i18n.assertMessageCatalog(), [], '中英文资源键和占位符应一致');
  assert.equal(i18n.t('en', 'today'), 'Today');
  assert.equal(i18n.t('zh', 'today'), '今天');
  assert.equal(i18n.t('en', 'foodAdd', { meal: 'Lunch' }), 'Add to Lunch');

  const quality = await import('../src/domain/nutrient-quality.ts');
  const coffee = quality.sanitizePackagedNutrients({
    energyKcal: 129.8, proteinG: 1, carbsG: 10, fatG: 8, fibreG: 0, sodiumMg: 217424, saturatedFatG: 1, sugarG: 8,
  });
  assert.equal(coffee.nutrients.sodiumMg, null, '条码 0813636020676 这类异常钠应标为未知');
  assert.equal(coffee.reject, false, '仅钠异常时保留食品，不把钠计入统计');
  const cheese = quality.sanitizePackagedNutrients({
    energyKcal: 271, proteinG: 20, carbsG: 2, fatG: 20, fibreG: 0, sodiumMg: 940000, saturatedFatG: 12, sugarG: 1,
  });
  assert.equal(cheese.nutrients.sodiumMg, null, '条码 9066085111001 的异常钠应标为未知');
  const macros = quality.sanitizePackagedNutrients({
    energyKcal: 400, proteinG: 20, carbsG: 126, fatG: 12, fibreG: 0, sodiumMg: 100, saturatedFatG: 2, sugarG: 4,
  });
  assert.equal(macros.reject, true, '宏量营养素合计超过 105 g 应隔离');

  const persist = await import('../src/domain/persisted-state.ts');
  const legacySnapshot = persist.emptySnapshot();
  legacySnapshot.entries = [{ id: 'keep', foodId: 'apple', servings: 1, meal: 'snack', recordedAt: '2026-09-06T00:00:00.000Z' }];
  const interrupted = persist.parseSplitPersistedState({
    legacy: persist.serializePersistedState(legacySnapshot),
    diary: persist.serializePersistedSlices(legacySnapshot).diary,
    migrationComplete: false,
  });
  assert.equal(interrupted.snapshot.entries[0].id, 'keep', '迁移未完成时应继续使用旧快照');
  const finished = persist.parseSplitPersistedState({
    legacy: persist.serializePersistedState(legacySnapshot),
    diary: persist.serializePersistedSlices({ ...legacySnapshot, entries: [] }).diary,
    profile: persist.serializePersistedSlices(legacySnapshot).profile,
    personalFoods: persist.serializePersistedSlices(legacySnapshot).personalFoods,
    recipes: persist.serializePersistedSlices(legacySnapshot).recipes,
    kitchen: persist.serializePersistedSlices(legacySnapshot).kitchen,
    migrationComplete: true,
  });
  assert.equal(finished.snapshot.entries.length, 0, '迁移完成后以分区数据为准');

  const writes = persist.createSliceWriteStatus();
  writes.markFailure('diary');
  writes.markSuccess('profile');
  assert.equal(writes.hasFailure(), true, '一个分区失败后，其他分区成功不得清除失败状态');
  writes.markSuccess('diary');
  assert.equal(writes.hasFailure(), false, '失败分区重试成功后才清除提示');

  const aiSettings = await import('../src/domain/ai-settings-policy.ts');
  assert.equal(aiSettings.resolveOnlineBarcodeLookup(null), false, '没有保存过设置时扫码联网保持关闭');
  assert.equal(aiSettings.resolveOnlineBarcodeLookup({}), false, '缺字段时不得把完成引导当成已开启');
  assert.equal(aiSettings.resolveOnlineBarcodeLookup({ onlineBarcodeLookup: true }), true, '明确开启后应保留');
  assert.equal(aiSettings.resolveOnlineBarcodeLookup({ onlineBarcodeLookup: false }), false, '明确关闭后应保留');
  assert.equal(aiSettings.nativeSettingsPayload({
    provider: 'groq', baseUrl: 'https://example', apiKey: 'secret', model: 'm', onlineBarcodeLookup: false,
  }).apiKey, '', '原生持久化不得写入明文 Key');

  const sliceKeys = persist.SLICE_STORAGE_KEYS;
  for (const failedKey of sliceKeys) {
    const memory = new Map();
    const failing = new Set([failedKey]);
    const writer = persist.createKeyedSerialWriter(async (key, value) => {
      if (failing.has(key)) throw new Error(`fail ${key}`);
      memory.set(key, value);
    });
    const status = persist.createSliceWriteStatus();
    for (const key of sliceKeys) {
      try {
        await writer.enqueue(key, `${key}-value`);
        status.markSuccess(key);
      } catch {
        status.markFailure(key);
      }
    }
    assert.equal(status.hasFailure(), true, `${failedKey} 写入失败后应保持失败状态`);
    assert.equal(memory.has(failedKey), false, `${failedKey} 失败时不得假装已写入`);
    failing.delete(failedKey);
    await writer.enqueue(failedKey, `${failedKey}-retry`);
    status.markSuccess(failedKey);
    assert.equal(status.hasFailure(), false, `${failedKey} 重试成功后才清除失败状态`);
    assert.equal(memory.get(failedKey), `${failedKey}-retry`);
  }

  const stored = [];
  await assert.rejects(() => aiSettings.persistAiSettingsRecord({
    settings: { provider: 'groq', baseUrl: 'https://example', apiKey: 'secret', model: 'm', onlineBarcodeLookup: false },
    native: true,
    writeSecureKey: async () => false,
    writeStoredSettings: async (payload) => { stored.push(payload); },
  }), /secure storage/);
  assert.equal(stored.length, 0, 'SecureStore 失败时不得写入 AsyncStorage');
  await aiSettings.persistAiSettingsRecord({
    settings: { provider: 'groq', baseUrl: 'https://example', apiKey: 'secret', model: 'm', onlineBarcodeLookup: false },
    native: true,
    writeSecureKey: async () => true,
    writeStoredSettings: async (payload) => { stored.push(payload); },
  });
  assert.equal(JSON.parse(stored[0]).apiKey, '', 'SecureStore 成功后 AsyncStorage 只保留空 Key');
}
console.log('i18n, nutrient quality and migration checks passed.');
{
  const chains = await import('../src/data/chain-foods.ts');
  const bigMac = foods.find((food) => food.id === chains.chainFoodId('mcdonalds', 'Big Mac'));
  assert.equal(nutrition.foodSupportsOilLevel(bigMac), false, 'published chain data already includes the oil');
}

{
  const repeat = await import('../src/domain/repeat-meal.ts');
  const sourceCopy = await import('../src/domain/source-copy.ts');
  const rice = foodsById['white-rice-cooked'];
  assert.ok(rice, '复用样例需要白米饭');
  const source = [
    { id: 'src-egg', foodId: tomatoEgg.id, servings: 1, meal: 'dinner', recordedAt: '2026-12-21T12:00:00.000Z', sharedWith: 3, portionShare: 1 / 3, oilLevel: 'normal' },
    { id: 'src-rice', foodId: rice.id, servings: 1, meal: 'dinner', recordedAt: '2026-12-21T12:10:00.000Z', portionShare: 1 },
    { id: 'src-missing', foodId: 'missing-food', servings: 1, meal: 'dinner', recordedAt: '2026-12-21T12:20:00.000Z' },
  ];
  const foodIndex = { [tomatoEgg.id]: tomatoEgg, [rice.id]: rice };
  const draft = repeat.draftRepeatMeal(source, foodIndex);
  assert.equal(draft[0].portionShare, 1 / 3, '复用应保留上次个人份额');
  assert.equal(draft[0].oilLevel, 'normal', '复用应保留已知用油');
  assert.equal(draft[2].missing, true, '缺失食品应标出，不能静默替换');
  assert.equal(draft[2].included, false, '缺失食品默认不记入');
  const changed = draft.map((item) => item.foodId === rice.id ? { ...item, servings: 0.5 } : item);
  assert.equal(repeat.writableRepeatItems(changed).length, 2, '改一点后只记入仍在库且未去掉的项');
  assert.equal(changed.find((item) => item.foodId === rice.id)?.servings, 0.5, '米饭可改成半份');
  assert.equal(repeat.sourceMealUnchanged(source, source), true, '改草稿不得改写来源餐次数组');
  assert.match(sourceCopy.describeLoggedSource(tomatoEgg, source[0], 'zh'), /你选了约 33%/);
  assert.match(sourceCopy.describeLoggedSource(tomatoEgg, source[0], 'en'), /your share 33%/);
  assert.doesNotMatch(sourceCopy.localizedShortSource(tomatoEgg, 'en'), /[\u4e00-\u9fff]/, '英文来源说明不应留下中文');
  assert.match(sourceCopy.describeLoggedSource(undefined, source[2], 'en'), /missing from the library/);
  console.log('repeat meal and source copy checks passed.');
}

{
  const { draftFromAiItem, aiSource } = await import('../src/domain/ai-match.ts');
  const { normalizeMealResult } = await import('../src/domain/ai-schema.ts');
  const { parseMealLocally } = await import('../src/domain/local-meal.ts');
  const { quickLogPortion } = await import('../src/domain/quick-log.ts');
  const repeat = await import('../src/domain/repeat-meal.ts');
  const state = await import('../src/domain/persisted-state.ts');
  const rice = foodsById['white-rice-cooked'];
  const [aiItem] = normalizeMealResult({ items: [{
    nameZh: '测试合菜', nameEn: 'Test dish', grams: 200, amountScope: 'whole', per100g: rice.nutrientsPer100g,
  }] }).items;
  const estimate = { ...draftFromAiItem(aiItem), id: 'custom-test-estimate', source: aiSource(), custom: true, createdAt: '2026-12-22T10:00:00.000Z' };
  const meal = 'dinner';
  const dateKey = '2026-12-22';
  const justAfterMidnight = new Date(2026, 11, 23, 0, 3);
  const recordedAt = nutrition.dateKeyToRecordedAt(dateKey, justAfterMidnight);

  assert.equal(aiItem.amountScope, 'whole');
  assert.equal(normalizeMealResult({ items: [{ nameEn: 'Rice', grams: 80, amountScope: 'personal' }] }).items[0].amountScope, 'personal');
  assert.deepEqual(parseMealLocally('整盘200克番茄炒蛋，我吃了100克白米饭').items.map(({ nameZh, grams, amountScope }) => [nameZh, grams, amountScope]), [
    ['番茄炒蛋', 200, 'whole'], ['白米饭', 100, undefined],
  ]);
  assert.equal(parseMealLocally('I ate 2.5 grams of salt', 'en').items.length, 1);

  for (const food of [rice, estimate]) {
    const foodIndex = { [food.id]: food };
    for (const [grams, share, people, expected] of [
      [200, 0.5, 2, 100], [200, 1, 1, 200], [200, 1 / 3, 3, 200 / 3], [80, 1, 3, 80],
    ]) {
      const portion = quickLogPortion(food, grams, share, people);
      const entry = { ...portion, id: 'entry', meal, recordedAt };
      const nutrientForMass = (mass) => food.nutrientsPer100g.energyKcal * mass / 100;
      closeTo(portion.servings * food.servingGrams, grams, `${food.id}: ingredient amount is unscaled`);
      closeTo(nutrition.entryIntake(food, entry).energyKcal, nutrientForMass(expected), 'preview uses personal intake once');
      const saved = state.serializePersistedSlices({
        ...state.emptySnapshot(), entries: [entry], customFoods: food.custom ? [food] : [],
        portionMemory: { [food.id]: { ...portion, meal } },
      });
      const restored = state.parseSplitPersistedState({ ...saved, migrationComplete: true }).snapshot;
      const day = nutrition.entriesForDate(restored.entries, dateKey);
      assert.equal(day.length, 1, 'a draft saved after midnight stays on its confirmed date');
      closeTo(nutrition.totalForEntries(day, foodIndex).energyKcal, nutrientForMass(expected), 'daily total survives storage reload');
      const [copy] = repeat.writableRepeatItems(repeat.draftRepeatMeal(day, foodIndex));
      closeTo(nutrition.entryIntake(food, { ...entry, ...copy }).energyKcal, nutrientForMass(expected), 'repeat keeps original share');
      const memory = restored.portionMemory[food.id];
      closeTo(nutrition.entryIntake(food, { ...entry, ...memory }).energyKcal, nutrientForMass(expected), 'remembered share uses the same amount');
    }
  }

  const pork = foods.find((food) => food.nameZh === '红烧肉') ?? estimate;
  const foodsForDinner = { [rice.id]: rice, [tomatoEgg.id]: tomatoEgg, [pork.id]: pork };
  const dinner = [
    quickLogPortion(tomatoEgg, 450, 1 / 3, 3, 'light'),
    quickLogPortion(pork, 400, 0.25, 3),
    quickLogPortion(rice, 200, 1, 3),
  ].map((portion, index) => ({ ...portion, id: `dinner-${index}`, meal, recordedAt }));
  const normalOil = nutrition.nutrientsForServing(tomatoEgg, 150 / tomatoEgg.servingGrams);
  closeTo(nutrition.entryIntake(tomatoEgg, dinner[0]).energyKcal, nutrition.applyOilLevel(normalOil, 'light', true).energyKcal, '150 g personal share of the lower-oil dish');
  closeTo(dinner[1].servings * pork.servingGrams * dinner[1].portionShare, 100, '100 g personal share of the second dish');
  closeTo(dinner[2].servings * rice.servingGrams * dinner[2].portionShare, 200, 'rice remains a single personal bowl');
  const dinnerCopy = repeat.draftRepeatMeal(dinner, foodsForDinner).map((item) => ({
    ...item, id: item.key, meal, recordedAt, servings: item.foodId === rice.id ? item.servings / 2 : item.servings,
  }));
  closeTo(nutrition.totalForEntries(dinner, foodsForDinner).energyKcal - nutrition.totalForEntries(dinnerCopy, foodsForDinner).energyKcal,
    rice.nutrientsPer100g.energyKcal, 'editing a repeat only reduces rice by 100 g');
  assert.equal(dinner[2].servings, 200 / rice.servingGrams, 'source dinner remains unchanged');
  console.log('Quick-log share, saved totals, reload, portion memory and dinner repeat checks passed.');
}

{
  // Confirm-screen merge and split: the user fixes a wrong split by hand, and the result is not split again.
  const { joinItemNames, splitItemChoices } = await import('../src/domain/quick-log.ts');
  const { mealItemFromText } = await import('../src/domain/local-meal.ts');
  assert.equal(joinItemNames('蛋糕炒', '鸡蛋'), '蛋糕炒鸡蛋');
  assert.equal(joinItemNames('chicken', 'sandwich'), 'chicken sandwich');
  assert.equal(joinItemNames('Big', 'Mac'), 'Big Mac');
  assert.equal(joinItemNames('麦当劳', 'Big Mac'), '麦当劳 Big Mac');
  assert.deepEqual(splitItemChoices('蛋糕炒鸡蛋'), [['蛋', '糕炒鸡蛋'], ['蛋糕', '炒鸡蛋'], ['蛋糕炒', '鸡蛋'], ['蛋糕炒鸡', '蛋']]);
  assert.deepEqual(splitItemChoices('chicken sandwich latte'), [['chicken', 'sandwich latte'], ['chicken sandwich', 'latte']]);
  assert.deepEqual(splitItemChoices('Big Mac套餐'), [['Big', 'Mac套餐'], ['Big Mac', '套餐'], ['Big Mac套', '餐']]);
  assert.deepEqual(splitItemChoices('牛排'), [['牛', '排']]);
  assert.deepEqual(splitItemChoices('latte'), []);
  const merged = mealItemFromText('蛋糕炒鸡蛋');
  assert.equal(merged?.nameZh, '蛋糕炒鸡蛋', 'a merged name stays one item');
  assert.equal(mealItemFromText('两个鸡蛋')?.grams, 120, 'a split piece keeps its own spoken amount');
  assert.equal(mealItemFromText('  '), undefined);
  console.log('Confirm-screen merge and split checks passed.');
}

{
  // Presets and the user's own recipes are one list: presets can be edited in place, removed and restored.
  const preset = recipes.starterRecipes[0];
  const own = { ...preset, id: 'household-test', nameZh: '我的测试菜谱', loggedCount: 0 };
  let saved = [own];
  assert.equal(recipes.mergedRecipes(saved).length, recipes.starterRecipes.length + 1, 'presets and own recipes share one list');

  saved = recipes.upsertRecipe(saved, { ...preset, nameZh: '改过的预设', items: preset.items.slice(0, 1) });
  const edited = recipes.findRecipe(preset.id, saved);
  assert.equal(edited?.nameZh, '改过的预设', 'editing a preset saves in place under its id');
  assert.equal(edited?.edited, true);
  assert.equal(recipes.mergedRecipes(saved).filter((item) => item.id === preset.id).length, 1, 'an edited preset is not listed twice');

  saved = recipes.upsertRecipe(saved, { ...own, nameZh: '改名' });
  assert.equal(recipes.findRecipe(own.id, saved)?.nameZh, '改名', 'own recipes are edited in place, not copied');
  assert.equal(saved.filter((item) => item.id === own.id).length, 1);
  assert.equal(recipes.findRecipe(own.id, saved)?.edited, undefined, 'only presets carry the edited flag');

  saved = recipes.resetPresetRecipe(saved, preset.id);
  assert.equal(recipes.findRecipe(preset.id, saved)?.nameZh, preset.nameZh, 'restore preset drops the edit');

  saved = recipes.removeRecipe(saved, preset.id);
  assert.equal(recipes.findRecipe(preset.id, saved), undefined, 'a removed preset leaves the list');
  assert.equal(recipes.hiddenPresetCount(saved), 1);
  saved = recipes.removeRecipe(saved, own.id);
  assert.equal(saved.some((item) => item.id === own.id), false, 'removing an own recipe deletes it');

  const reread = persist.parsePersistedState(persist.serializePersistedState({ ...persist.emptySnapshot(), recipes: saved }));
  assert.equal(reread.snapshot.recipes.find((item) => item.id === preset.id)?.hidden, true, 'a removed preset stays removed after a restart');
  saved = recipes.restoreHiddenPresets(saved);
  assert.equal(recipes.hiddenPresetCount(saved), 0);
  assert.ok(recipes.findRecipe(preset.id, saved), 'restore brings removed presets back');

  const logged = recipes.removeRecipe([{ ...preset, loggedCount: 3 }], preset.id);
  const back = recipes.restoreHiddenPresets(logged);
  assert.equal(recipes.findRecipe(preset.id, back)?.loggedCount, 3, 'restoring keeps how often a preset was logged');
  console.log('Recipe preset checks passed.');
}

{
  const tolerance = await import('../src/domain/search-variants.ts');
  const { createMemoryFoodRepository } = await import('../src/data/memory-food-repository.ts');
  const repo = createMemoryFoodRepository();
  const top = (query) => repo.search({ query, limit: 5 }).map((food) => food.id);
  assert.equal(tolerance.toSimplified('蛋炒飯雞蛋牛肉麵'), '蛋炒饭鸡蛋牛肉面');
  assert.deepEqual(tolerance.searchQueryVariants('番茄炒蛋'), ['番茄炒蛋'], 'a simplified query is searched as typed only');
  for (const query of ['番茄炒蛋', '西红柿炒鸡蛋', '蕃茄炒蛋', 'tomato egg']) {
    assert.ok(top(query).includes('tomato-egg'), `${query} finds tomato and egg stir-fry`);
  }
  assert.deepEqual(tolerance.alternateQueries('宫爆鸡丁'), ['宫保鸡丁']);
  assert.deepEqual(tolerance.alternateQueries('a coke please'), ['a cola please'], 'English swaps match whole words');
  assert.deepEqual(tolerance.alternateQueries('chocolate'), [], 'no swap inside a longer word');
  const vocab = tolerance.buildVocabulary(['Broccoli, steamed', 'Chicken breast', 'Chicken thigh', 'Sandwich, ham']);
  assert.equal(tolerance.correctSpelling('brocoli', vocab), 'broccoli');
  assert.equal(tolerance.correctSpelling('chikcen sandwhich', vocab), 'chicken sandwich', 'transposed and swapped letters are fixed');
  assert.equal(tolerance.correctSpelling('chicken', vocab), undefined, 'known words are left alone');
  assert.equal(tolerance.correctSpelling('zzzzqq', vocab), undefined, 'unrelated words are not forced to a match');
  const calls = [];
  const fake = (options) => { calls.push(options.query); return options.query === 'broccoli' ? ['hit'] : []; };
  assert.deepEqual(tolerance.searchWithTolerance({ query: 'brocoli' }, fake, () => vocab), ['hit']);
  assert.deepEqual(calls, ['brocoli', 'broccoli'], 'the spelling fix runs only after the typed query found nothing');
  calls.length = 0;
  tolerance.searchWithTolerance({ query: 'broccoli' }, fake, () => { throw new Error('vocabulary must not load when the search already found something'); });
  assert.deepEqual(calls, ['broccoli']);
  console.log('Search tolerance checks passed.');
}

{
  const tolerance = await import('../src/domain/search-variants.ts');
  assert.deepEqual(tolerance.shorterChineseQueries('酸辣土豆丝'), ['辣土豆丝', '土豆丝', '豆丝']);
  assert.deepEqual(tolerance.shorterChineseQueries('排骨'), [], 'two characters are not shortened');
  assert.deepEqual(tolerance.shorterChineseQueries('beef pho'), [], 'English is not shortened');
  console.log('Shorter dish-name checks passed.');
}

{
  // 记录快照：记入时的数值保存下来，之后食物库更新、本机修正、资料包卸载或删除自建食品都不改变过去的总量。
  const persist = await import('../src/domain/persisted-state.ts');
  const sodiumModule = await import('../src/domain/sodium.ts');
  const backupModule = await import('../src/domain/backup.ts');
  const food = foodsById['tomato-egg'];
  const entry = { id: 'snap-1', foodId: food.id, servings: 1.5, meal: 'dinner', recordedAt: '2026-12-01T10:00:00.000Z', oilLevel: 'light', sharedWith: 3, portionShare: 0.5 };
  const live = nutrition.entryIntake(food, entry);
  const snapshot = nutrition.buildEntrySnapshot(food, entry, '2026-12-01T10:00:00.000Z');
  assert.ok(Math.abs(snapshot.nutrients.energyKcal - live.energyKcal) < 0.001, '快照应等于记入时的计算（保留三位小数）');
  assert.ok(Math.abs(snapshot.groups.vegetableServes - nutrition.foodGroupServes([entry], { [food.id]: food }).vegetableServes) < 0.001, '快照应保存食物分组份数');
  const saved = { ...entry, snapshot };

  // 食物数值变了：有快照的记录不变，没有快照的旧记录照旧按当前数值算。
  const changed = { ...food, nutrientsPer100g: { ...food.nutrientsPer100g, energyKcal: food.nutrientsPer100g.energyKcal * 2 } };
  closeTo(nutrition.totalForEntries([saved], { [food.id]: changed }).energyKcal, snapshot.nutrients.energyKcal, '有快照的记录不随食物数值变化');
  assert.ok(nutrition.totalForEntries([entry], { [food.id]: changed }).energyKcal > live.energyKcal * 1.9, '没有快照的记录按当前数值算');
  assert.equal(nutrition.snapshotIsOutdated(saved, food), false, '数值没变时不提示');
  assert.equal(nutrition.snapshotIsOutdated(saved, changed), true, '数值变了要提示');
  assert.equal(nutrition.snapshotIsOutdated(entry, changed), false, '没有快照的记录不提示');

  // 食物不在了：总量、分组、钠、CSV 和名称都靠快照。
  closeTo(nutrition.totalForEntries([saved], {}).energyKcal, snapshot.nutrients.energyKcal, '食物不在了仍按快照计入');
  assert.equal(nutrition.totalForEntries([entry], {}).energyKcal, 0, '没有快照又找不到食物时不计入');
  closeTo(nutrition.foodGroupServes([saved], {}).proteinServes, snapshot.groups.proteinServes, '食物不在了分组仍按快照');
  const index = nutrition.withSnapshotFoods({}, [saved, entry]);
  assert.equal(index[food.id].nameZh, food.nameZh, '找不到的食物用快照名称代替');
  assert.ok(index[food.id].tags.includes('snapshot'), '代替品要标明来自快照');
  const real = { [food.id]: food };
  assert.equal(nutrition.withSnapshotFoods(real, [saved]), real, '食物还在时不替换');
  closeTo(sodiumModule.sodiumBreakdown([saved], {}).totalMg, snapshot.nutrients.sodiumMg ?? 0, '钠统计用快照');
  const csv = backupModule.diaryToCsv([saved], {}, 'zh').split('\n')[1];
  assert.ok(csv.includes(food.nameZh) && csv.includes(String(snapshot.nutrients.energyKcal)), 'CSV 用快照的名称和数值');

  // 存储与备份：快照随记录保存和恢复；损坏的快照只去掉快照，记录保留；旧版记录没有快照照常读。
  const state = persist.emptySnapshot();
  state.entries = [saved, entry, { ...entry, id: 'snap-bad', snapshot: { nutrients: { energyKcal: 'x' } } }];
  const restored = persist.parsePersistedState(persist.serializePersistedState(state));
  assert.equal(restored.status, 'ok');
  assert.equal(restored.snapshot.entries.length, 3, '三条记录都应保留');
  assert.deepEqual(restored.snapshot.entries[0].snapshot, snapshot, '快照原样恢复');
  assert.equal(restored.snapshot.entries[1].snapshot, undefined, '旧记录没有快照');
  assert.equal(restored.snapshot.entries[2].snapshot, undefined, '损坏的快照被去掉');
  assert.equal(restored.dropped.entries, 0, '损坏的快照不算丢记录');
  const slices = persist.serializePersistedSlices(state);
  const split = persist.parseSplitPersistedState({ ...slices, migrationComplete: true });
  assert.deepEqual(split.snapshot.entries[0].snapshot, snapshot, '分区存储也保留快照');
  const base = { id: 'a', foodId: 'x', servings: 1, meal: 'lunch', recordedAt: '2026-12-01T00:00:00.000Z' };
  assert.equal(nutrition.entryAmountChanged(base, { ...base, meal: 'dinner', recordedAt: '2026-12-02T00:00:00.000Z' }), false, '改日期或餐次保留快照');
  assert.equal(nutrition.entryAmountChanged(base, { ...base, sharedWith: 1, portionShare: 1, oilLevel: 'normal' }), false, '编辑页填入默认值不算改动');
  assert.equal(nutrition.entryAmountChanged(base, { ...base, servings: 1.5 }), true, '改份量要重算');
  assert.equal(nutrition.entryAmountChanged(base, { ...base, oilLevel: 'light' }), true, '改用油要重算');
  assert.equal(nutrition.entryAmountChanged(base, { ...base, foodId: 'y' }), true, '换食物要重算');
  console.log('Entry snapshot checks passed.');
{
  const { draftFromManualEnergy, manualEnergySource } = await import('../src/domain/ai-match.ts');
  const item = { nameZh: '辛拉面', nameEn: 'Shin ramyun', grams: 150, category: 'mixed', searchTerms: [], per100g: { energyKcal: 0, proteinG: null, carbsG: null, fatG: null, fibreG: null, sodiumMg: null, saturatedFatG: null, sugarG: null }, placeholder: true };
  const draft = draftFromManualEnergy(item, 150, 600);
  assert.equal(draft.nutrientsPer100g.energyKcal, 400, 'typed kcal is spread over the typed grams');
  assert.equal(draft.nutrientsPer100g.proteinG, null, 'unknown nutrients stay null, not 0');
  assert.equal(draft.servingGrams, 150);
  assert.equal(manualEnergySource().dataset, 'user-entry');
  assert.equal(draftFromManualEnergy(item, 0, 100).servingGrams, 1, 'zero grams is clamped');
  console.log('Manual energy checks passed.');
}
{
  const { parseMealLocally } = await import('../src/domain/local-meal.ts');
  const { sharedPeopleFromText } = await import('../src/domain/quick-log.ts');
  const grams = (text, terms = [], lang = /[\u3400-\u9fff]/.test(text) ? 'zh' : 'en') => parseMealLocally(text, lang, terms).items.map((item) => item.grams);
  // A number is counted once: the word and the digit spelling agree.
  for (const [a, b, g] of [['2 eggs', 'two eggs', 120], ['3 eggs', 'three eggs', 180], ['4 eggs', 'four eggs', 240], ['2 bowls of rice', 'two bowls of rice', 400], ['2 slices of toast', 'two slices of toast', 60], ['2 cups of coffee', 'two cups of coffee', 500]]) {
    assert.deepEqual(grams(a), [g], `${a} is ${g} g`);
    assert.deepEqual(grams(b), [g], `${b} is ${g} g`);
  }
  assert.deepEqual(grams('两个鸡蛋'), grams('2个鸡蛋'));
  assert.deepEqual(grams('三个鸡蛋'), [180]);
  assert.deepEqual(grams('两碗米饭'), [400]);
  assert.deepEqual(grams('半碗米饭'), [100]);
  assert.deepEqual(grams('1/2碗米饭'), [100], 'a written fraction is half a bowl, not two bowls');
  assert.deepEqual(grams('half a bottle of coke'), [300]);
  // Amounts the user typed are kept as typed.
  assert.deepEqual(grams('1克盐'), [1]);
  assert.deepEqual(grams('两片吐司加了3克黄油'), [60, 3]);
  assert.deepEqual(grams('200 g raw chicken breast', ['chicken breast', 'chicken']), [200]);
  assert.deepEqual(grams('鸡胸肉一斤'), [500]);
  assert.deepEqual(grams('0.5 kg chicken'), [500]);
  assert.deepEqual(grams('0克米饭'), [], 'zero grams is not eaten');
  // A spoken correction keeps only the last amount.
  assert.deepEqual(grams('一碗饭，不对，半碗饭'), [100]);
  assert.deepEqual(grams('100g rice, sorry 50g rice'), [50]);
  // A spread on toast is a spoonful and the verb is not part of the toast.
  const breakfast = parseMealLocally('早餐两片全麦吐司抹花生酱，一杯拿铁', 'zh', ['全麦吐司', '吐司', '花生酱', '拿铁']).items;
  assert.deepEqual(breakfast.map((item) => item.nameZh), ['全麦吐司', '花生酱', '拿铁']);
  assert.equal(breakfast[1].grams, 15);
  assert.deepEqual(parseMealLocally('抹茶拿铁', 'zh', ['抹茶', '拿铁']).items.map((item) => item.nameZh), ['抹茶', '拿铁'], 'the word 抹茶 stays whole');
  // "four people" is a headcount, not four pieces.
  assert.equal(sharedPeopleFromText('晚饭四个人吃番茄炒蛋'), 4);
  assert.equal(sharedPeopleFromText('dinner for three people'), 3);
  assert.equal(sharedPeopleFromText('我吃了两个鸡蛋'), 1);
  assert.equal(parseMealLocally('晚饭四个人吃番茄炒蛋、清蒸鱼，我吃了一碗米饭', 'zh', ['番茄炒蛋', '清蒸鱼', '米饭']).items.map((item) => item.grams)[0], 150);
  console.log('Quantity and headcount checks passed.');
}
{
  const { parseMealLocally } = await import('../src/domain/local-meal.ts');
  const { matchQuickLogFood } = await import('../src/domain/ai-match.ts');
  const names = (text, terms = [], lang = /[\u3400-\u9fff]/.test(text) ? 'zh' : 'en') => parseMealLocally(text, lang, terms).items.map((item) => (lang === 'en' ? item.nameEn : item.nameZh).toLowerCase());
  // A negation drops only the food it names.
  assert.deepEqual(names('午饭不吃牛肉只吃鸡肉', ['牛肉', '鸡肉']), ['鸡肉']);
  assert.deepEqual(names('no rice just chicken', ['rice', 'chicken']), ['chicken']);
  assert.deepEqual(names('没吃米饭，只吃了两个鸡蛋', ['米饭', '鸡蛋']), ['鸡蛋']);
  assert.deepEqual(names('我不吃香菜'), []);
  assert.deepEqual(names('跳过早餐'), []);
  assert.deepEqual(names('孩子吃了薯条我只吃了个汉堡', ['薯条', '汉堡']), ['汉堡'], 'what someone else ate is not mine');
  // Drink settings and clock times are not foods.
  assert.deepEqual(names('no sugar latte', ['latte']), ['latte']);
  assert.deepEqual(names('一杯三分糖去冰珍珠奶茶', ['珍珠奶茶']), ['珍珠奶茶']);
  assert.deepEqual(names('large iced latte with less sugar', ['latte']), ['latte']);
  assert.deepEqual(names('a cup of black coffee without sugar', ['black coffee']), ['black coffee']);
  assert.deepEqual(names('昨天夜里十一点一杯牛奶', ['牛奶']), ['牛奶']);
  assert.deepEqual(names('dinner at 7 pm steak and chips', ['steak', 'chips']), ['steak', 'chips']);
  assert.ok(names('无糖豆浆250毫升', ['无糖豆浆', '豆浆'])[0].includes('无糖'), '无糖 in a product name stays');
  // Two meals in one sentence keep their own meals.
  const two = parseMealLocally('午餐一碗面，晚餐一碗饭', 'zh').items;
  assert.deepEqual(two.map((item) => [item.meal, item.grams]), [['lunch', 450], ['dinner', 200]]);
  assert.equal(parseMealLocally('午饭吃了两个鸡蛋', 'zh').items[0].meal, undefined, 'one meal: items carry no meal of their own');
  // Australian "chips" offers hot chips and crisps without picking one.
  const fries = { id: 'fries', nameZh: '薯条', nameEn: 'Hot chips', aliases: [], source: { dataset: 'fsanz-afcd' } };
  const crisps = { id: 'crisps', nameZh: '薯片', nameEn: 'Potato crisps', aliases: [], source: { dataset: 'fsanz-afcd' } };
  const chips = matchQuickLogFood(parseMealLocally('chips', 'en').items[0], (q) => (q === '薯条' ? [fries] : q === '薯片' ? [crisps] : [crisps]), () => undefined);
  assert.equal(chips.best, undefined);
  assert.deepEqual(chips.candidates.map((food) => food.id), ['fries', 'crisps']);
  console.log('Negation, drink setting and meal grouping checks passed.');
}

}
