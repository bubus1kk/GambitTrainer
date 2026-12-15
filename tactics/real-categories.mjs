export const REAL_CATEGORIES=[
 ['realDefense','Точная защита · партии','defensiveMove','Найди точный защитный ход.'],
 ['realSaveDraw','Спаси позицию · партии','defensiveMove equality','Найди продолжение, сохраняющее равенство.'],
 ['realSkewer','Линейный удар','skewer','Найди линейный удар.'],
 ['realDeflection','Отвлечение защитника','deflection','Найди продолжение с отвлечением.'],
 ['realIntermezzo','Промежуточный ход','intermezzo','Найди промежуточный ход.'],
 ['realXRay','Рентген','xRayAttack','Используй скрытую линию атаки.'],
 ['realDoubleCheck','Двойной шах','doubleCheck','Найди комбинацию с двойным шахом.'],
 ['realInterference','Перекрытие','interference','Найди перекрытие линии.'],
 ['realAttraction','Завлечение','attraction','Найди комбинацию с завлечением.'],
 ['realClearance','Освобождение линии','clearance','Найди освобождающий ход.'],
 ['realCaptureDefender','Уничтожение защитника','capturingDefender','Устрани защитника.'],
 ['realMate','Матовые комбинации · партии','mate','Найди форсированный мат.'],
 ['realEndgame','Тактика в эндшпиле','endgame','Найди лучшее продолжение.'],
 ['realUnderpromotion','Превращение не в ферзя','underPromotion','Найди правильное превращение.'],
 ['realZugzwang','Цугцванг','zugzwang','Используй вынужденные ходы соперника.'],
 ['realQuiet','Тихий ход','quietMove','Найди сильный тихий ход.']
];
export const realIds=new Set(REAL_CATEGORIES.map(c=>c[0]));
export const realDefense=REAL_CATEGORIES.filter(c=>['realDefense','realSaveDraw'].includes(c[0]));
export const realCategory=id=>REAL_CATEGORIES.find(c=>c[0]===id);
