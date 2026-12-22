// Gold set for comparing meal parsers. Each expected food lists acceptable names (zh or en, any match counts).
// grams: explicit amounts that must be kept (null = none stated). Sentences are synthetic, no real diary data.
export const cases = [
  // Existing offline regression (docs/STATUS.md, beta.4 feedback)
  ['zh', '我想吃牛排鸡蛋泡面麦当劳巨无霸奶茶', [['牛排', 'steak'], ['鸡蛋', 'egg'], ['泡面', '方便面', 'instant noodles'], ['巨无霸', 'big mac'], ['奶茶', 'milk tea']]],
  ['zh', '早餐白米饭西兰花水煮蛋', [['米饭', 'rice'], ['西兰花', 'broccoli'], ['水煮蛋', '鸡蛋', 'boiled egg']]],
  ['zh', '晚饭牛排120克白米饭85克', [['牛排', 'steak', 120], ['米饭', 'rice', 85]]],
  ['zh', '午餐番茄炒蛋白米饭', [['番茄炒蛋', '西红柿炒鸡蛋', 'tomato'], ['米饭', 'rice']]],
  ['en', 'Dinner steak instant noodles boiled egg bubble milk tea Big Mac', [['steak', '牛排'], ['instant noodles', '泡面'], ['boiled egg', 'egg'], ['milk tea', '奶茶'], ['big mac', '巨无霸']]],
  ['en', 'Lunch 90 g steak 80 g white rice', [['steak', '牛排', 90], ['rice', '米饭', 80]]],
  ['en', 'Lunch chicken fried rice', [['chicken fried rice', '鸡肉炒饭', '炒饭']]],
  ['en', 'I had a chicken sandwich', [['chicken sandwich', '鸡肉三明治']]],
  // Spoken, colloquial and mixed-language input
  ['zh', '午饭吃了两个鸡蛋和一碗米饭', [['鸡蛋', 'egg'], ['米饭', 'rice']]],
  ['en', 'I had two eggs and a bowl of rice for lunch', [['egg'], ['rice', '米饭']]],
  ['zh', '早上喝了杯豆浆 吃了俩油条', [['豆浆', 'soy milk'], ['油条', 'fried dough']]],
  ['zh', '今天中午食堂打了个宫保鸡丁还有个酸辣土豆丝 外加一碗饭', [['宫保鸡丁', 'kung pao'], ['土豆丝', 'potato'], ['米饭', '饭', 'rice']]],
  ['zh', '嗯那个晚上就吃了点饺子大概十几个吧', [['饺子', 'dumpling']]],
  ['zh', '下午茶一杯拿铁加一块芝士蛋糕', [['拿铁', 'latte'], ['芝士蛋糕', 'cheesecake']]],
  ['zh', '午饭吃了 Subway 的 chicken teriyaki 还有一瓶可乐', [['teriyaki', '照烧'], ['可乐', 'coke', 'cola']]],
  ['en', 'brekkie was vegemite toast and a flat white', [['vegemite', 'toast', '吐司'], ['flat white', '咖啡']]],
  ['en', 'Had pho for dinner, large size, and a spring roll', [['pho', '河粉'], ['spring roll', '春卷']]],
  ['en', 'snack: handful of almonds and a banana', [['almond', '杏仁'], ['banana', '香蕉']]],
  // Exclusions, other people and hypotheticals
  ['zh', '晚饭点了麻辣香锅，米饭没吃，喝了一罐雪碧', [['麻辣香锅', 'spicy'], ['雪碧', 'sprite']]],
  ['zh', '孩子吃了薯条，我只吃了个汉堡', [['汉堡', 'burger']]],
  ['en', 'I skipped the chips. Lunch was 125 g beef noodles and a boiled egg.', [['beef noodle', '牛肉面', 125], ['boiled egg', 'egg', '鸡蛋']]],
  ['en', 'Was going to get a pie but just had a banana', [['banana', '香蕉']]],
  // Amounts and shared dishes
  ['zh', '晚餐整盘番茄炒蛋240克，四个人分，我另吃了85克白米饭', [['番茄炒蛋', 'tomato', 240], ['米饭', 'rice', 85]]],
  ['en', 'For brekkie I drank 180 mL full cream milk, plus a small apple.', [['milk', '牛奶', 180], ['apple', '苹果']]],
  ['zh', '夜宵三两小笼包加一碗酸辣汤', [['小笼包', 'xiaolongbao', 'dumpling'], ['酸辣汤', 'hot and sour soup']]],
  ['zh', '火锅吃了肥牛羊肉卷还有金针菇和豆腐', [['肥牛', 'beef'], ['羊肉', 'lamb'], ['金针菇', 'enoki', 'mushroom'], ['豆腐', 'tofu']]],
];
