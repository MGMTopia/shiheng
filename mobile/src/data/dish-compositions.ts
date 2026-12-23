import type { DishComposition, DishIngredient } from '@/types/nutrition';

/**
 * Home-style dish = raw ingredients as they go into the wok + cooked yield.
 * This is the only source of a dish's numbers: foods.ts derives its per-100 g values from it.
 * Salt is listed where a cook would add it; soy, oyster and bean sauces bring their own sodium.
 * Grams are raw (as bought / as prepped); nutrients add up and are spread over the cooked weight.
 * `label` is how a cook names the ingredient (鸡蛋, not 水煮蛋); the food id only supplies numbers.
 */
type Part = [foodId: string, grams: number, label?: string];

function mix(parts: Part[], yieldGrams: number, note?: string): DishComposition {
  const ingredients: DishIngredient[] = parts.map(([foodId, grams, label]) => (label ? { foodId, grams, label } : { foodId, grams }));
  return note ? { ingredients, yieldGrams, note } : { ingredients, yieldGrams };
}

// Raw ingredients from the official catalog (AUSNUT / AFCD), named the way a cook would.
const egg = (g: number, label = '鸡蛋'): Part => ['ausnut-17101001', g, label];
const tomato = (g: number): Part => ['ausnut-24601002', g, '番茄'];
const bokChoy = (g: number): Part => ['ausnut-24201001', g, '小白菜'];
const choySum = (g: number): Part => ['ausnut-24201009', g, '菜心'];
const wombok = (g: number): Part => ['ausnut-24201007', g, '大白菜'];
const cabbage = (g: number): Part => ['cabbage', g, '包菜'];
const broccoli = (g: number): Part => ['ausnut-24202001', g, '西兰花'];
const spinach = (g: number): Part => ['ausnut-24401018', g, '菠菜'];
const eggplant = (g: number): Part => ['ausnut-24705022', g, '茄子'];
const potato = (g: number): Part => ['ausnut-24101013', g, '土豆'];
const greenPepper = (g: number): Part => ['ausnut-24705003', g, '青椒'];
const carrot = (g: number): Part => ['ausnut-24301001', g, '胡萝卜'];
const mushroom = (g: number): Part => ['ausnut-24703001', g, '蘑菇'];
const onion = (g: number): Part => ['ausnut-24802008', g, '洋葱'];
const scallion = (g: number): Part => ['ausnut-24802012', g, '葱'];
const ginger = (g: number): Part => ['ausnut-24302014', g, '姜'];
const garlic = (g: number): Part => ['garlic', g, '蒜'];
const beanSprout = (g: number): Part => ['ausnut-24503002', g, '豆芽'];
const cucumber = (g: number): Part => ['cucumber', g, '黄瓜'];
const lettuce = (g: number): Part => ['lettuce', g, '生菜'];
const corn = (g: number): Part => ['corn-cob', g, '玉米'];
const edamame = (g: number): Part => ['edamame', g, '毛豆'];
const avocado = (g: number): Part => ['avocado', g, '牛油果'];
const firmTofu = (g: number): Part => ['ausnut-20601003', g, '老豆腐'];
const silkenTofu = (g: number): Part => ['ausnut-20601005', g, '嫩豆腐'];
const porkLean = (g: number, label = '猪里脊'): Part => ['afcd-f006899', g, label];
const porkMince = (g: number): Part => ['ausnut-18103025', g, '猪肉末'];
const porkBelly = (g: number): Part => ['ausnut-18103010', g, '五花肉'];
const spareRibs = (g: number): Part => ['afcd-f007117', g, '猪肋排'];
const beefStrips = (g: number): Part => ['ausnut-18101006', g, '牛肉片'];
const beefMince = (g: number): Part => ['ausnut-18101012', g, '牛肉末'];
const beefStew = (g: number, label = '牛腩'): Part => ['afcd-f000518', g, label];
const chickenThigh = (g: number): Part => ['ausnut-18301022', g, '去皮鸡腿肉'];
const chickenWithSkin = (g: number, label = '鸡腿（带皮）'): Part => ['ausnut-18301026', g, label];
const wholeChicken = (g: number, label = '整鸡'): Part => ['ausnut-18301034', g, label];
const chickenBreast = (g: number): Part => ['ausnut-18301009', g, '鸡胸肉'];
const roastDuck = (g: number): Part => ['ausnut-18302009', g, '烧鸭'];
const whiteFish = (g: number): Part => ['ausnut-15101060', g, '鱼'];
const salmon = (g: number): Part => ['salmon-baked', g, '三文鱼'];
const prawn = (g: number): Part => ['ausnut-15201013', g, '虾仁'];
const lamb = (g: number): Part => ['ausnut-18102024', g, '羊肉'];
const tuna = (g: number): Part => ['canned-tuna', g, '水浸金枪鱼'];
const rice = (g: number): Part => ['white-rice-cooked', g, '米饭'];
const congee = (g: number): Part => ['congee-plain', g, '白粥'];
const noodles = (g: number): Part => ['wheat-noodles-cooked', g, '面条（煮熟）'];
const riceNoodles = (g: number): Part => ['rice-noodles-cooked', g, '河粉（煮熟）'];
const wrapper = (g: number, label = '饺子皮'): Part => ['dumpling-wrapper', g, label];
const peanuts = (g: number): Part => ['peanuts-unsalted', g, '花生'];
const oil = (g: number): Part => ['cooking-oil', g, '油'];
const sesameOil = (g: number): Part => ['sesame-oil', g, '香油'];
const soy = (g: number): Part => ['soy-sauce', g, '生抽'];
const oyster = (g: number): Part => ['oyster-sauce', g, '蚝油'];
const chilli = (g: number, label = '辣椒酱'): Part => ['chilli-sauce', g, label];
const sugar = (g: number): Part => ['white-sugar', g, '糖'];
const vinegar = (g: number): Part => ['ausnut-23305002', g, '醋'];
const starch = (g: number): Part => ['ausnut-24102025', g, '淀粉'];
const salt = (g: number): Part => ['ausnut-31301002', g, '盐'];
const porkShoulder = (g: number, label = '叉烧（梅头肉）'): Part => ['ausnut-18103028', g, label];
const lapCheong = (g: number): Part => ['ausnut-18603005', g, '腊肠'];
const duckEgg = (g: number, label = '皮蛋'): Part => ['ausnut-17102001', g, label];
const beanPaste = (g: number, label = '豆瓣酱'): Part => ['ausnut-25201008', g, label];
const chilliOil = (g: number): Part => ['cooking-oil', g, '辣椒油'];
const sesamePaste = (g: number): Part => ['ausnut-22102004', g, '芝麻酱'];

/** High-frequency Chinese mixed dishes. 套餐 stay in recipes.ts; these are single dishes. */
export const dishCompositions: Record<string, DishComposition> = {
  'tomato-egg': mix([tomato(250), egg(110), oil(12), sugar(5), scallion(5), salt(2)], 300, '2 个鸡蛋 + 2 个番茄的家常量'),
  'beef-broccoli': mix([beefStrips(150), broccoli(150), oil(12), oyster(10), soy(6), starch(5), garlic(5), salt(1)], 300),
  'bok-choy-stir-fry': mix([bokChoy(220), oil(10), garlic(5), salt(2)], 180),
  'egg-fried-rice': mix([rice(250), egg(55), oil(12), scallion(5), soy(4), salt(1.5)], 320),
  'yangzhou-fried-rice': mix([rice(250), egg(55), prawn(40), porkShoulder(30, '叉烧'), edamame(15), carrot(15), oil(14), soy(4), salt(1.5)], 380),
  'chow-mein': mix([noodles(240), cabbage(50), beanSprout(40), carrot(20), oil(15), soy(10), oyster(6), salt(1)], 360),
  'beef-ho-fun': mix([riceNoodles(250), beefStrips(80), beanSprout(50), scallion(10), oil(18), soy(12), salt(1)], 400),
  'wonton-noodles': mix([noodles(180), porkMince(50), prawn(20), wrapper(40, '云吞皮'), choySum(40), soy(6), salt(2.5)], 480, '清汤按无能量计，汤里的盐计入'),
  'dumplings-boiled': mix([wrapper(90), porkMince(80), wombok(50), scallion(5), sesameOil(3), soy(4), salt(2)], 240, '约 12 个'),
  'xiaolongbao': mix([wrapper(60, '面皮'), porkMince(80), ginger(3), soy(5), sugar(2), salt(1)], 155, '约 6 个'),
  'char-siu-rice': mix([rice(250), porkShoulder(120), sugar(10), soy(8), oyster(6), salt(1.5), oil(5), choySum(40)], 400, '叉烧烤后失水，按出锅重量算；腌料的盐计入'),
  'roast-duck-rice': mix([rice(250), roastDuck(150), soy(8), salt(1), choySum(40)], 445),
  'hainan-chicken-rice': mix([rice(250), wholeChicken(170, '白切鸡'), cucumber(40), oil(8), ginger(5), soy(6), salt(2.5)], 480, '鸡油饭按米饭加少量油估算；煮鸡和煮饭的盐计入'),
  'claypot-rice': mix([rice(260), chickenThigh(100), lapCheong(30), choySum(40), soy(12), oil(10)], 450),
  'mapo-tofu': mix([silkenTofu(300), beefMince(50), beanPaste(15), oil(15), starch(5), scallion(5), salt(1)], 330, '豆瓣酱以味噌近似，另加盐补足咸度'),
  'yuxiang-eggplant': mix([eggplant(300), porkMince(30), oil(25), beanPaste(10), sugar(8), vinegar(8), garlic(6), salt(1)], 300, '茄子吸油，油量取家常偏多'),
  'kung-pao-chicken': mix([chickenThigh(200), peanuts(25), scallion(20), oil(15), soy(10), sugar(8), vinegar(6), starch(5), salt(1)], 260),
  'sweet-sour-pork': mix([porkLean(180), starch(25), oil(20), sugar(20), vinegar(12), soy(4), salt(1)], 260, '挂糊油炸后的吸油量按 20 g 估'),
  'steamed-fish': mix([whiteFish(300), scallion(10), ginger(8), soy(12), oil(8)], 260, '按可食部分（去骨）估'),
  'garlic-broccoli': mix([broccoli(220), garlic(10), oil(10), salt(2)], 200),
  'shredded-potato': mix([potato(250), greenPepper(30), oil(12), vinegar(10), salt(2)], 230),
  'pepper-pork': mix([porkLean(150), greenPepper(150), oil(12), soy(8), starch(4), salt(1)], 270),
  'tomato-beef-brisket': mix([beefStew(200), tomato(250), potato(80), onion(30), oil(8), soy(8), sugar(5), salt(2)], 450),
  'curry-chicken': mix([chickenThigh(200), potato(120), carrot(50), onion(50), oil(10), ['cooking-oil', 8, '咖喱块（油脂）'], ['ausnut-24102025', 10, '咖喱块（面粉淀粉）'], ['ausnut-31301002', 2.5, '咖喱块（盐）']], 420, '一块约 25 g 的咖喱块按油、淀粉和盐折算'),
  'pho-beef': mix([riceNoodles(200), beefStrips(80), beanSprout(40), onion(10), salt(3)], 600, '清汤按无能量计，汤里的盐计入'),
  'red-braised-pork': mix([porkBelly(250), soy(15), sugar(12), ginger(5), scallion(5)], 200, '部分油脂炖出，按全部计入（偏高）'),
  'congee-pork-egg': mix([congee(300), porkLean(40), duckEgg(30), ginger(3), salt(2)], 340, '皮蛋以鸭蛋近似，腌制带来的钠未计'),
  'spring-roll': mix([wrapper(30, '春卷皮'), cabbage(25), carrot(10), porkMince(15), oil(12), salt(0.5)], 80, '约 2 条，油炸'),
  'siu-mai': mix([wrapper(30, '烧卖皮'), porkMince(70), prawn(20), mushroom(10), soy(4), salt(0.5)], 130, '约 4 个'),
  'rice-roll': mix([['rice-noodles-cooked', 200, '肠粉皮'], soy(15), oil(6), sugar(4)], 220),
  'steamed-egg': mix([egg(110), soy(4), sesameOil(2), salt(1)], 260, '蛋液加温水蒸，出锅重量大于蛋液'),
  'cucumber-salad': mix([cucumber(250), garlic(8), vinegar(10), soy(8), sesameOil(4), sugar(3), salt(1)], 260),
  'garlic-lettuce': mix([lettuce(250), oyster(12), garlic(6), oil(6)], 200),
  'spinach-garlic': mix([spinach(250), garlic(8), oil(10), salt(2)], 180),
  'tomato-egg-soup': mix([tomato(150), egg(55), starch(5), sesameOil(2), salt(2)], 450, '汤水按无能量计'),
  'egg-drop-soup': mix([egg(55), starch(6), scallion(4), sesameOil(2), salt(2)], 350, '汤水按无能量计'),
  'cold-tofu': mix([silkenTofu(250), duckEgg(50), soy(8), sesameOil(4), scallion(4)], 300, '皮蛋以鸭蛋近似，腌制带来的钠未计'),
  'capsicum-egg': mix([greenPepper(150), egg(110), oil(12), salt(2)], 240),
  'prawn-egg': mix([prawn(100), egg(165), oil(12), scallion(5), starch(3), salt(2)], 260),
  'mu-shu-pork': mix([porkLean(100), egg(55), cabbage(60), carrot(20), mushroom(20), oil(14), soy(8), salt(1)], 260, '木耳以蘑菇近似'),
  'yuxiang-pork': mix([porkLean(150), carrot(50), greenPepper(40), oil(14), beanPaste(10), sugar(8), vinegar(8), starch(4), salt(1)], 280, '木耳以蘑菇近似'),
  'twice-cooked-pork': mix([porkBelly(150), greenPepper(60), cabbage(60), oil(8), beanPaste(12), salt(1)], 250),
  'garlic-pork': mix([porkBelly(150), garlic(12), soy(10), chilliOil(6), sugar(4)], 170),
  'soy-chicken': mix([chickenWithSkin(250, '鸡腿'), soy(20), sugar(8), ginger(5)], 220, '按可食部分估'),
  'white-cut-chicken': mix([wholeChicken(250), ginger(10), scallion(10), oil(8), soy(6), salt(2)], 230, '按可食部分估；姜葱油蘸料和煮鸡的盐算入'),
  'sweet-sour-ribs': mix([spareRibs(250), sugar(20), vinegar(15), soy(8), oil(8), salt(1)], 210, '按可食部分估'),
  'potato-beef-stew': mix([beefStew(200, '牛肉块'), potato(150), carrot(60), onion(30), oil(8), soy(10), salt(1)], 450),
  'mapo-eggplant': mix([eggplant(300), porkMince(40), beanPaste(12), oil(20), garlic(5), salt(1)], 300),
  'red-braised-eggplant': mix([eggplant(300), oil(20), soy(10), sugar(6), garlic(6)], 280),
  'di-san-xian': mix([potato(120), eggplant(150), greenPepper(60), oil(25), soy(10), sugar(4), garlic(5), salt(1)], 300, '传统过油做法会更油'),
  'cabbage-stir': mix([wombok(300), vinegar(10), oil(10), sugar(3), salt(2)], 260),
  'tofu-mince': mix([firmTofu(250), porkMince(60), oil(10), soy(10), scallion(5)], 300),
  'chicken-mushroom': mix([chickenThigh(200), mushroom(100), oil(10), soy(10), ginger(4), salt(1)], 280, '香菇以蘑菇近似'),
  'pork-cabbage': mix([porkLean(100, '五花/里脊'), cabbage(250), oil(12), soy(8), garlic(5), salt(1)], 300),
  'beef-tomato-stir': mix([beefStrips(150), tomato(200), onion(30), oil(10), soy(6), sugar(4), salt(1)], 330),
  'scallion-oil-noodles': mix([noodles(250), scallion(20), oil(15), soy(12), sugar(4)], 290),
  'zhajiang-noodles': mix([noodles(250), porkMince(60), cucumber(50), beanPaste(25, '黄豆酱'), oil(10), sugar(4)], 400),
  'dandan-noodles': mix([noodles(220), porkMince(50), choySum(40), chilliOil(12), sesamePaste(10), soy(10), sesameOil(5), salt(1)], 345),
  'tomato-egg-noodles': mix([noodles(220), tomato(150), egg(55), oil(8), scallion(5), salt(2.5)], 450),
  'fried-ho-fun-veg': mix([riceNoodles(250), cabbage(60), beanSprout(40), carrot(30), oil(15), soy(12), salt(1)], 380),
  'chicken-congee': mix([congee(300), chickenThigh(60), ginger(3), scallion(3), salt(2)], 360),
  'tuna-rice': mix([rice(220), tuna(90), cucumber(30), soy(6)], 350),
  'chicken-rice-bowl': mix([rice(220), chickenBreast(150), cucumber(30), oil(5), soy(6)], 380),
  'egg-rice-bowl': mix([rice(220), egg(55), oil(6), soy(6)], 280),
  'tofu-cabbage-soup': mix([firmTofu(100), wombok(120), soy(6), salt(2)], 450, '汤水按无能量计，汤里的盐计入'),
  'instant-noodles-cooked': mix([['ausnut-12402005', 200, '方便面（煮熟）'], soy(10)], 450, '连汤计；调料包以酱油近似，钠可能更高'),
  'prawn-fried-rice': mix([rice(250), prawn(80), egg(55), oil(12), scallion(5), soy(4), salt(1.5)], 380),
  'garlic-prawns': mix([prawn(200), garlic(15), oil(10), soy(6)], 190),
  'oyster-mushrooms': mix([mushroom(250), oyster(12), oil(12)], 170, '蘑菇炒后出水，出锅约为生重的七成'),
  'edamame-stir': mix([edamame(150), oil(8), soy(6), garlic(4), salt(1)], 150),
  'mushroom-greens': mix([mushroom(80), bokChoy(150), oil(10), oyster(8)], 200),
  'avocado-toast': mix([['wholemeal-bread', 40, '全麦面包'], avocado(70)], 110),
  'salmon-rice-bowl': mix([rice(220), salmon(130), cucumber(30), soy(6)], 385),
  'tofu-mushroom': mix([firmTofu(200), mushroom(100), oil(10), oyster(8), salt(1.5)], 290),
  'lamb-rice': mix([rice(220), lamb(140), onion(30), oil(8), soy(6), salt(1.5)], 390, '孜然羊肉做法'),
  'corn-egg-soup': mix([corn(90), egg(55), starch(6), salt(2)], 400, '汤水按无能量计'),
  'steamed-bun-egg': mix([['steamed-bun', 80, '馒头'], egg(55), oil(4), salt(0.5)], 140),
  'yoghurt-oats': mix([['greek-yoghurt', 170, '希腊酸奶'], ['rolled-oats', 40, '燕麦片'], ['blueberries', 40, '蓝莓']], 250),
  'chicken-salad': mix([chickenBreast(130), lettuce(80), tomato(60), cucumber(40), oil(5)], 300),
  'tuna-sandwich': mix([['white-bread', 70, '白面包'], tuna(90), lettuce(20)], 180),
  'cheese-toast': mix([['white-bread', 35, '白面包'], ['cheddar-cheese', 20, '切达芝士']], 55),
  'banana-oats': mix([['oats-porridge', 200, '燕麦粥'], ['banana', 80, '香蕉']], 280),
  'lamb-potato': mix([lamb(150), potato(150), carrot(50), onion(30), oil(8), soy(8), salt(1)], 400),
  'peanut-noodles': mix([noodles(240), peanuts(20), soy(10), sesameOil(4), sugar(3), salt(1)], 275, '花生酱以花生近似'),
  'mango-yoghurt': mix([['greek-yoghurt', 170, '希腊酸奶'], ['mango', 80, '芒果']], 250),
  'bibimbap': mix([rice(220), egg(55), spinach(50), carrot(30), beanSprout(40), chilli(15, '韩式辣酱'), sesameOil(5), oil(5), salt(1)], 420),
};
