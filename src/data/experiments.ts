import { ExperimentDefinition } from '../types/lab';

export const EXPERIMENTS_CATALOG: ExperimentDefinition[] = [
  {
    id: 'exp-ethanol-combustion',
    number: 1,
    title: 'Сӯхтани этанол',
    category: 'Сӯхтан ва оксидшавӣ',
    difficulty: 'Осон',
    durationMinutes: 5,
    objective:
      'Омӯхтани раванди оксидшавии пурраи спирти этил дар ҳаво ва мушоҳидаи ранги алангаи бедуд.',
    requiredEquipment: ['watch_glass', 'pipette', 'alcohol_burner'],
    requiredSubstances: [{ substanceId: 'ethanol', amount: 15, unit: 'мл' }],
    steps: [
      { id: 1, instruction: 'Шишаи соатӣ (ё стакани лабораторӣ)-ро ба мизи 3D гузоред.', hint: 'Аз панели чап «Шишаи соатӣ»-ро интихоб кунед.' },
      { id: 2, instruction: 'Ба зарф 15 мл Этанол (C₂H₅OH) илова кунед.', hint: 'Дар панели рост Этанолро интихоб карда, ба зарф резед.' },
      { id: 3, instruction: 'Ҳароратро баланд кунед ё «Гармкунӣ»-ро фаъол созед (≥ 78°C).', hint: 'Дар панели поён тугмаи Гармкуниро пахш кунед.' },
      { id: 4, instruction: 'Алангаи кабуди равшан ва табдили этанолро ба CO₂ ва буғи об мушоҳида кунед.', hint: 'Пас аз оғози сӯхтан тугмаи «Натиҷа»-ро бинед.' },
    ],
    equation: 'C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O + Q',
    expectedResult:
      'Этанол бо алангаи кабуди равшан, бе дуд месӯзад. Дар натиҷа гази карбон (CO₂) ва буғи об (H₂O) ҳосил шуда, гармии зиёд хориҷ мешавад.',
    scientificConclusion:
      'Спиртҳои якатомаи сер дар ҳаво пурра оксид шуда, сӯзишвории тозаи экологӣ ба шумор мераванд.',
    animationNotes: 'Алангаи кабуду норинҷӣ ва буғи об дар болои зарф.',
    triggerTempC: 78,
    requiresHeat: true,
    requiresMix: false,
    presetBench: [
      {
        equipmentId: 'watch_glass',
        position: [0, 0, 0],
        initialContents: [{ substanceId: 'ethanol', amount: 15, unit: 'мл' }],
      },
      {
        equipmentId: 'thermometer',
        position: [1.5, 0, 0.4],
      },
    ],
  },
  {
    id: 'exp-ethanol-oxidation',
    number: 2,
    title: 'Оксидшавии этанол бо оксиди мис(II)',
    category: 'Сӯхтан ва оксидшавӣ',
    difficulty: 'Миёна',
    durationMinutes: 8,
    objective:
      'Оксид кардани спирти этил то ацетальдегид бо истифода аз оксиди мис(II)-и тафсон.',
    requiredEquipment: ['test_tube', 'alcohol_burner', 'thermometer'],
    requiredSubstances: [
      { substanceId: 'ethanol', amount: 15, unit: 'мл' },
      { substanceId: 'copper_oxide', amount: 3, unit: 'г' },
    ],
    steps: [
      { id: 1, instruction: 'Пробиркаро дар миз ҷойгир кунед.', hint: 'Пробиркаро интихоб кунед.' },
      { id: 2, instruction: 'Ба пробирка 15 мл Этанол ва 3 г Оксиди мис(II) (CuO) илова кунед.', hint: 'Ҳарду моддаро аз панели рост резед.' },
      { id: 3, instruction: 'Пробиркаро омехта кунед ва бо спиртовка то 85°C гарм кунед.', hint: '«Омехта кардан» ва «Гармкунӣ»-ро фаъол намоед.' },
      { id: 4, instruction: 'Тағйироти ранги сиёҳи CuO-ро ба миси сурх ва хориҷшавии буғи ацетальдегидро мушоҳида кунед.', hint: 'Натиҷаи реаксияро кушоед.' },
    ],
    equation: 'C₂H₅OH + CuO → CH₃CHO + Cu + H₂O',
    expectedResult:
      'Хокаи сиёҳи CuO ба миси сурхи тобон барқарор мешавад, бӯйи тези ацетальдегид (CH₃CHO) пайдо мешавад ва буғ ҷудо мегардад.',
    scientificConclusion:
      'Оксидшавии нопурраи спиртҳои якумин бо CuO усули классикии лабораторӣ барои ҳосил кардани алдегидҳо мебошад.',
    animationNotes: 'Буғи зудбухор ва таҳшини зарраҳои сурхи мис.',
    triggerTempC: 80,
    requiresHeat: true,
    requiresMix: true,
    presetBench: [
      {
        equipmentId: 'test_tube',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'ethanol', amount: 15, unit: 'мл' },
          { substanceId: 'copper_oxide', amount: 3, unit: 'г' },
        ],
      },
      {
        equipmentId: 'alcohol_burner',
        position: [1.6, 0, 0],
        connectToIndex: 0,
      },
    ],
  },
  {
    id: 'exp-esterification',
    number: 3,
    title: 'Эстерификатсия (этанол + кислотаи сирко)',
    category: 'Реаксияҳои синтез',
    difficulty: 'Миёна',
    durationMinutes: 10,
    objective:
      'Ҳосил кардани эфири мураккаб — этилацетат аз кислотаи сирко ва этанол дар ҳузури катализатори кислотаи сулфат.',
    requiredEquipment: ['round_bottom_flask', 'alcohol_burner', 'thermometer'],
    requiredSubstances: [
      { substanceId: 'acetic_acid', amount: 20, unit: 'мл' },
      { substanceId: 'ethanol', amount: 20, unit: 'мл' },
      { substanceId: 'sulfuric_acid', amount: 2, unit: 'мл' },
    ],
    steps: [
      { id: 1, instruction: 'Колбаи гирдтаҳ ё пробиркаро дар миз гузоред.', hint: 'Колбаи гирдтаҳро интихоб кунед.' },
      { id: 2, instruction: '20 мл Кислотаи сирко, 20 мл Этанол ва 2 мл H₂SO₄ илова кунед.', hint: 'Кислотаи сулфат ҳамчун катализатор ва обкаш амал мекунад.' },
      { id: 3, instruction: 'Моддаҳоро омехта карда, ҳароратро то 75°C гарм намоед.', hint: 'Тугмаҳои «Омехта кардан» ва «Гармкунӣ»-ро пахш кунед.' },
      { id: 4, instruction: 'Пайдоиши қабати хушбӯйи этилацетат ва ҳубобчаҳои сабукро мушоҳида намоед.', hint: 'Эфири мураккаб бӯйи мевагӣ дорад.' },
    ],
    equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
    expectedResult:
      'Дар сатҳи маҳлул моеъи шаффофи зардчатоб — этилацетат (CH₃COOC₂H₅) бо бӯйи гуворои мевагӣ ҳосил мешавад.',
    scientificConclusion:
      'Реаксияи эстерификатсия баргарданда буда, бо гармкунӣ ва иловаи H₂SO₄ ба самти ҳосилшавии эфири мураккаб мегузарад.',
    animationNotes: 'Ҷӯшиши нарм, буғи сабук ва тағйири тобиши моеъ.',
    triggerTempC: 70,
    requiresHeat: true,
    requiresMix: true,
    presetBench: [
      {
        equipmentId: 'round_bottom_flask',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'acetic_acid', amount: 20, unit: 'мл' },
          { substanceId: 'ethanol', amount: 20, unit: 'мл' },
          { substanceId: 'sulfuric_acid', amount: 2, unit: 'мл' },
        ],
      },
      {
        equipmentId: 'alcohol_burner',
        position: [1.8, 0, 0],
        connectToIndex: 0,
      },
      {
        equipmentId: 'thermometer',
        position: [-1.6, 0, 0.3],
        connectToIndex: 0,
      },
    ],
  },
  {
    id: 'exp-ethylene-double-bond',
    number: 4,
    title: 'Муайян кардани пайванди дукарата дар этилен',
    category: 'Реаксияҳои сифатӣ',
    difficulty: 'Осон',
    durationMinutes: 6,
    objective:
      'Исбот кардани мавҷудияти пайванди дукаратаи носер (C=C) дар молекулаи этилен тавассути берангкунии оби бром.',
    requiredEquipment: ['test_tube', 'pipette'],
    requiredSubstances: [
      { substanceId: 'bromine_water', amount: 15, unit: 'мл' },
      { substanceId: 'ethylene', amount: 20, unit: 'мл' },
    ],
    steps: [
      { id: 1, instruction: 'Пробиркаро ба миз гузоред ва ба он 15 мл Оби бром (Br₂) резед.', hint: 'Оби бром ранги норинҷӣ-қаҳваранг дорад.' },
      { id: 2, instruction: 'Ба пробирка гази Этилен (C₂H₄) гузаронед.', hint: 'Дар гурӯҳи Карбогидридҳо Этиленро интихоб кунед.' },
      { id: 3, instruction: 'Пробиркаро омехта кунед.', hint: 'Тугмаи «Омехта кардан»-ро пахш кунед.' },
      { id: 4, instruction: 'Берангшавии пурраи маҳлул ва ҳубобчаҳои газро мушоҳида кунед.', hint: '1,2-дибромэтан беранг аст.' },
    ],
    equation: 'CH₂=CH₂ + Br₂ → CH₂Br–CH₂Br',
    expectedResult:
      'Ранги норинҷӣ-қаҳваранги оби бром зуд нопадид шуда, маҳлул пурра беранг мегардад (1,2-дибромэтан ҳосил мешавад).',
    scientificConclusion:
      'Берангшавии оби бром реаксияи сифатӣ барои муайян кардани пайвандҳои дукарата ва секарата дар карбогидридҳои носер аст.',
    animationNotes: 'Ҳубобчаҳои газ ва гузариши ҳамвори ранг аз норинҷӣ ба шаффоф.',
    triggerTempC: 20,
    requiresHeat: false,
    requiresMix: true,
    presetBench: [
      {
        equipmentId: 'test_tube',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'bromine_water', amount: 15, unit: 'мл' },
          { substanceId: 'ethylene', amount: 20, unit: 'мл' },
        ],
      },
      {
        equipmentId: 'retort_stand',
        position: [-1.4, 0, -0.4],
      },
    ],
  },
  {
    id: 'exp-glucose-qualitative',
    number: 5,
    title: 'Реаксияи сифатии глюкоза бо Cu(OH)₂',
    category: 'Реаксияҳои сифатӣ',
    difficulty: 'Миёна',
    durationMinutes: 8,
    objective:
      'Намоиш додани хосияти дугонаи глюкоза (ҳамчун спирти бисёратома ва алдегид) дар таъсир бо гидроксиди мис(II).',
    requiredEquipment: ['test_tube', 'beaker', 'alcohol_burner'],
    requiredSubstances: [
      { substanceId: 'glucose', amount: 5, unit: 'г' },
      { substanceId: 'copper_hydroxide', amount: 15, unit: 'мл' },
    ],
    steps: [
      { id: 1, instruction: 'Ба пробирка 5 г Глюкоза ва 15 мл маҳлули Cu(OH)₂ резед.', hint: 'Аз панели рост Глюкоза ва Cu(OH)₂-ро илова кунед.' },
      { id: 2, instruction: 'Маҳлулро омехта кунед — ранги кабуди равшани шаффоф пайдо мешавад (хосияти спиртӣ).', hint: 'Тугмаи «Омехта кардан»-ро пахш кунед.' },
      { id: 3, instruction: 'Гармкуниро фаъол карда, ҳароратро то 85°C расонед.', hint: 'Гармкуниро барои оксидшавии гурӯҳи алдегидӣ фаъол созед.' },
      { id: 4, instruction: 'Пайдоиши таҳшини зарду сурхи хиштии оксиди мис(I) (Cu₂O)-ро мушоҳида кунед.', hint: 'Дар таги пробирка таҳшини сурх ҷамъ мешавад.' },
    ],
    equation: 'C₆H₁₂O₆ + 2Cu(OH)₂ → C₆H₁₂O₇ + Cu₂O↓ + 2H₂O',
    expectedResult:
      'Аввал маҳлули кабуди равшан ҳосил шуда, пас аз гармкунӣ аввал таҳшини зард (CuOH) ва сипас таҳшини сурхи хиштии Cu₂O меафтад.',
    scientificConclusion:
      'Глюкоза алдегидоспирт мебошад: дар хунукӣ бо Cu(OH)₂ комплекси кабуд ва дар гармӣ таҳшини сурхи Cu₂O медиҳад.',
    animationNotes: 'Гузариши ранг: кабуди тира → зард → таҳшини сурхи хиштӣ дар таги зарф.',
    triggerTempC: 80,
    requiresHeat: true,
    requiresMix: true,
    presetBench: [
      {
        equipmentId: 'test_tube',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'glucose', amount: 5, unit: 'г' },
          { substanceId: 'copper_hydroxide', amount: 15, unit: 'мл' },
        ],
      },
      {
        equipmentId: 'alcohol_burner',
        position: [1.5, 0, 0],
        connectToIndex: 0,
      },
    ],
  },
  {
    id: 'exp-starch-iodine',
    number: 6,
    title: 'Муайян кардани крахмал бо маҳлули йод',
    category: 'Реаксияҳои сифатӣ',
    difficulty: 'Осон',
    durationMinutes: 4,
    objective:
      'Шинохтани крахмал бо усули сифатии маҳлули йод ва омӯхтани таъсири ҳарорат ба ранги комплекс.',
    requiredEquipment: ['beaker', 'pipette', 'microscope'],
    requiredSubstances: [
      { substanceId: 'starch', amount: 4, unit: 'г' },
      { substanceId: 'water', amount: 30, unit: 'мл' },
      { substanceId: 'iodine_solution', amount: 5, unit: 'мл' },
    ],
    steps: [
      { id: 1, instruction: 'Ба стакани лабораторӣ 4 г Крахмал ва 30 мл Оби дистилшуда илова кунед.', hint: 'Ширеши крахмал омода мекунем.' },
      { id: 2, instruction: '5 мл Маҳлули йод (I₂) резед.', hint: 'Аз гурӯҳи Реактивҳои ташхисӣ интихоб кунед.' },
      { id: 3, instruction: 'Омехта кунед ва ранги кабуди тираи интенсивиро бубинед.', hint: 'Тугмаи «Омехта кардан»-ро пахш кунед.' },
      { id: 4, instruction: 'Ихтиёрӣ: ҳангоми гармкунӣ (>75°C) ранг гум шуда, ҳангоми хунукшавӣ бармегардад.', hint: 'Ҳароратро тағйир дода тағйири рангро санҷед.' },
    ],
    equation: '(C₆H₁₀O₅)ₙ + I₂ → [Крахмал · I₂] (комплекси кабуди тира)',
    expectedResult:
      'Дарҳол ранги кабуди тираи хос пайдо мешавад. Ин реаксия ниҳоят ҳассос буда, мавҷудияти крахмалро собит мекунад.',
    scientificConclusion:
      'Молекулаҳои йод ба дохили спирали амилозаи крахмал дохил шуда, комплекси кабуди тира месозанд.',
    animationNotes: 'Тағйири фаврии ранги маҳлул ба кабуди тира (#1e1b4b).',
    triggerTempC: 20,
    requiresHeat: false,
    requiresMix: true,
    presetBench: [
      {
        equipmentId: 'beaker',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'starch', amount: 4, unit: 'г' },
          { substanceId: 'water', amount: 30, unit: 'мл' },
          { substanceId: 'iodine_solution', amount: 5, unit: 'мл' },
        ],
      },
      {
        equipmentId: 'microscope',
        position: [2.2, 0, -0.3],
      },
    ],
  },
  {
    id: 'exp-saponification',
    number: 7,
    title: 'Ҳосилшавии собун (сапонификатсия)',
    category: 'Реаксияҳои синтез',
    difficulty: 'Миёна',
    durationMinutes: 12,
    objective:
      'Иҷрои гидролизи ишқории равған (тристеарин) бо гидроксиди натрий барои ҳосил кардани собун ва глицерин.',
    requiredEquipment: ['beaker', 'alcohol_burner', 'filtration_apparatus'],
    requiredSubstances: [
      { substanceId: 'fats', amount: 25, unit: 'мл' },
      { substanceId: 'naoh', amount: 25, unit: 'мл' },
      { substanceId: 'ethanol', amount: 10, unit: 'мл' },
    ],
    steps: [
      { id: 1, instruction: 'Ба стакани лабораторӣ 25 мл Равған, 25 мл NaOH ва 10 мл Этанол илова кунед.', hint: 'Этанол ба омехташавии равған ва ишқор кӯмак мекунад.' },
      { id: 2, instruction: 'Омехта кунед ва гармкуниро то 90°C фаъол созед.', hint: 'Гидролизи ишқорӣ гармиро талаб мекунад.' },
      { id: 3, instruction: 'Пайдоиши кафи сафед, буғ ва массаи собунии сафедро мушоҳида кунед.', hint: 'Реаксия дар наздикии 90°C пурра мешавад.' },
      { id: 4, instruction: 'Натиҷаи реаксия ва муодилаи сапонификатсияро омӯзед.', hint: 'Дастгоҳи филтратсия барои ҷудо кардани собун истифода мешавад.' },
    ],
    equation: 'C₃H₅(OOCC₁₇H₃₅)₃ + 3NaOH → 3C₁₇H₃₅COONa + C₃H₅(OH)₃',
    expectedResult:
      'Қатраҳои равған нест шуда, маҳлули тира-сафеди кафкдор ва таҳшини сафеди намаки натрийи кислотаи стеарин (собун) ва глицерин ҳосил мешавад.',
    scientificConclusion:
      'Сапонификатсия реаксияи гидролизи ишқории равғанҳост, ки маҳсули асосии он собун (намаки кислотаи чарбӣ) ва глицерин мебошад.',
    animationNotes: 'Маҳлули ширмонанди сафед, ҳубобчаҳои кафк ва буғ.',
    triggerTempC: 85,
    requiresHeat: true,
    requiresMix: true,
    presetBench: [
      {
        equipmentId: 'beaker',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'fats', amount: 25, unit: 'мл' },
          { substanceId: 'naoh', amount: 25, unit: 'мл' },
          { substanceId: 'ethanol', amount: 10, unit: 'мл' },
        ],
      },
      {
        equipmentId: 'alcohol_burner',
        position: [1.7, 0, 0],
        connectToIndex: 0,
      },
      {
        equipmentId: 'filtration_apparatus',
        position: [-2.2, 0, -0.3],
      },
    ],
  },
  {
    id: 'exp-distillation',
    number: 8,
    title: 'Дистилятсияи моеъҳои органикӣ (Этанол + Об)',
    category: 'Ҷудокунӣ ва тозакунӣ',
    difficulty: 'Мураккаб',
    durationMinutes: 14,
    objective:
      'Ҷудо кардани омехтаи этанол (t_ҷӯш = 78.4°C) ва об (t_ҷӯш = 100°C) бо истифода аз дастгоҳи дистилятсия.',
    requiredEquipment: ['distillation_apparatus', 'thermometer', 'erlenmeyer_flask'],
    requiredSubstances: [
      { substanceId: 'ethanol', amount: 30, unit: 'мл' },
      { substanceId: 'water', amount: 30, unit: 'мл' },
    ],
    steps: [
      { id: 1, instruction: 'Дастгоҳи дистилятсияро дар маркази миз ҷойгир кунед.', hint: '«Дастгоҳи дистилятсия»-ро интихоб намоед.' },
      { id: 2, instruction: 'Ба колбаи дистилятсия 30 мл Этанол ва 30 мл Оби дистилшуда резед.', hint: 'Ҳарду моддаро илова кунед.' },
      { id: 3, instruction: 'Гармкуниро фаъол карда, ҳароратро байни 78°C ва 85°C нигоҳ доред.', hint: 'Дар 78.4°C этанол аввал бухор мешавад.' },
      { id: 4, instruction: 'Бухоршавӣ, конденсатсия ва ҷамъшавии дистиляти холиси этанолро дар колбаи қабулкунанда мушоҳида кунед.', hint: 'Чакраҳои конденсат ба колбаи рост мечаканд.' },
    ],
    equation: 'C₂H₅OH(моеъ, 78.4°C) + H₂O(моеъ, 100°C) → C₂H₅OH(буғ→дистилят) + H₂O(боқимонда)',
    expectedResult:
      'Дар ҳарорати 78–82°C этанол бухор шуда, тавассути конденсатори Либих хунук мешавад ва ба колбаи қабулкунанда ҳамчун дистиляти тоза ҷамъ мегардад.',
    scientificConclusion:
      'Дистилятсия ба фарқияти ҳарорати ҷӯшиши ҷузъҳои омехта асос ёфта, усули асосии тозакунии моеъҳои органикӣ мебошад.',
    animationNotes: 'Ҳубобчаҳои ҷӯшиш, буғ дар найча ва пуршавии колбаи қабулкунанда.',
    triggerTempC: 78,
    requiresHeat: true,
    requiresMix: false,
    presetBench: [
      {
        equipmentId: 'distillation_apparatus',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'ethanol', amount: 30, unit: 'мл' },
          { substanceId: 'water', amount: 30, unit: 'мл' },
        ],
      },
    ],
  },
  {
    id: 'exp-benzene-properties',
    number: 9,
    title: 'Реаксияи бензол ва омӯзиши хусусиятҳои он',
    category: 'Карбогидридҳо ва ароматҳо',
    difficulty: 'Мураккаб',
    durationMinutes: 9,
    objective:
      'Муқоисаи устувории ҳалқаи ароматии бензол нисбат ба оксидкунандаҳо ва мушоҳидаи реаксияи он бо бром.',
    requiredEquipment: ['round_bottom_flask', 'condenser', 'alcohol_burner'],
    requiredSubstances: [
      { substanceId: 'benzene', amount: 20, unit: 'мл' },
      { substanceId: 'bromine_water', amount: 15, unit: 'мл' },
      { substanceId: 'fecl3', amount: 3, unit: 'мл' },
    ],
    steps: [
      { id: 1, instruction: 'Колбаро интихоб карда, ба он 20 мл Бензол ва 15 мл Оби бром илова кунед.', hint: 'Бе катализатор бензол бо бром дар ҳарорати хона реаксия намекунад (табақа мебандад).' },
      { id: 2, instruction: 'Барои бромронии электрофилӣ 3 мл катализатор (FeCl₃) илова намоед.', hint: 'FeCl₃ / FeBr₃ катализатори реаксияи ивазшавӣ мебошад.' },
      { id: 3, instruction: 'Омехта кунед ва то 55°C гарм намоед.', hint: 'Гази HBr бо ҳубобчаҳо ҷудо мешавад.' },
      { id: 4, instruction: 'Ташаккули бромбензол ва ҷудошавии гази HBr-ро мушоҳида кунед.', hint: 'Ин реаксияи ивазшавӣ аст, на пайвастшавӣ.' },
    ],
    equation: 'C₆H₆ + Br₂ —(FeCl₃/FeBr₃)→ C₆H₅Br + HBr↑',
    expectedResult:
      'Дар ҳузури катализатор ранги бром гум шуда, гази бромиди гидроген (HBr) бо ҳубобчаҳо хориҷ мешавад ва бромбензол (C₆H₅Br) ҳосил мегардад.',
    scientificConclusion:
      'Бар хилофи алкенҳо, бензол бинобар сохтори устувори ароматиаш бе катализатор бо оби бром реаксия намедиҳад ва ба реаксияи ивазшавӣ майл дорад.',
    animationNotes: 'Равшаншавии ранги норинҷӣ ва ҳубобчаҳои гази HBr.',
    triggerTempC: 50,
    requiresHeat: true,
    requiresMix: true,
    presetBench: [
      {
        equipmentId: 'round_bottom_flask',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'benzene', amount: 20, unit: 'мл' },
          { substanceId: 'bromine_water', amount: 15, unit: 'мл' },
          { substanceId: 'fecl3', amount: 3, unit: 'мл' },
        ],
      },
      {
        equipmentId: 'alcohol_burner',
        position: [1.7, 0, 0],
        connectToIndex: 0,
      },
    ],
  },
  {
    id: 'exp-functional-groups',
    number: 10,
    title: 'Муайян кардани гурӯҳҳои функсионалӣ (Фенол + FeCl₃)',
    category: 'Реаксияҳои сифатӣ',
    difficulty: 'Осон',
    durationMinutes: 6,
    objective:
      'Шинохтани гурӯҳи гидроксили фенолӣ (–OH, ки бевосита ба ҳалқаи бензол пайваст аст) бо хлориди оҳан(III).',
    requiredEquipment: ['test_tube', 'pipette', 'retort_stand'],
    requiredSubstances: [
      { substanceId: 'phenol', amount: 5, unit: 'г' },
      { substanceId: 'water', amount: 15, unit: 'мл' },
      { substanceId: 'fecl3', amount: 5, unit: 'мл' },
    ],
    steps: [
      { id: 1, instruction: 'Ба пробирка 5 г Фенол ва 15 мл Оби дистилшуда резед.', hint: 'Маҳлули фенол омода мекунем.' },
      { id: 2, instruction: '5 мл маҳлули Хлориди оҳан(III) (FeCl₃) илова кунед.', hint: 'FeCl₃ реактиви ташхисии фенолҳост.' },
      { id: 3, instruction: 'Маҳлулро омехта намоед.', hint: 'Тугмаи «Омехта кардан»-ро пахш кунед.' },
      { id: 4, instruction: 'Пайдоиши ранги бунафши тираи хосро мушоҳида кунед.', hint: 'Агар фенол бошад, ранг фавран бунафш мешавад.' },
    ],
    equation: '6C₆H₅OH + FeCl₃ → [Fe(OC₆H₅)₆]³⁻ + 3H⁺ + 3HCl (комплекси бунафш)',
    expectedResult:
      'Маҳлули зардчаи оҳан(III) дарҳол ба ранги бунафши тираи чуқур табдил меёбад.',
    scientificConclusion:
      'Бо ин реаксия гурӯҳи фенолии –OH-ро аз спиртҳои одӣ (этанол, метанол, ки бо FeCl₃ ранг намедиҳанд) ба осонӣ фарқ кардан мумкин аст.',
    animationNotes: 'Табдили фаврии ранги маҳлул ба бунафши тира (#6b21a8).',
    triggerTempC: 20,
    requiresHeat: false,
    requiresMix: true,
    presetBench: [
      {
        equipmentId: 'test_tube',
        position: [0, 0, 0],
        initialContents: [
          { substanceId: 'phenol', amount: 5, unit: 'г' },
          { substanceId: 'water', amount: 15, unit: 'мл' },
          { substanceId: 'fecl3', amount: 5, unit: 'мл' },
        ],
      },
      {
        equipmentId: 'pipette',
        position: [1.4, 0, 0.3],
      },
    ],
  },
  {
    id: 'exp-acetylene-carbide',
    number: 11,
    title: 'Ҳосил кардани ацетилен аз карбиди калсий ва сӯзонидани он',
    category: 'Карбогидридҳо ва ароматҳо',
    difficulty: 'Миёна',
    durationMinutes: 8,
    objective:
      'Ҳосил кардани гази ацетилен (C₂H₂) аз карбиди калсий ва об, хориҷ кардани он тавассути найчаи газгузар ва санҷидани оташгирии он бо гугирдчӯб.',
    requiredEquipment: [
      'retort_stand',
      'round_bottom_flask',
      'gas_delivery_tube',
      'alcohol_burner',
      'matchstick',
    ],
    requiredSubstances: [
      { substanceId: 'calcium_carbide', amount: 5, unit: 'г' },
      { substanceId: 'water', amount: 25, unit: 'мл' },
    ],
    steps: [
      {
        id: 1,
        instruction: 'Колбаи гирдтаҳро ба штатив пайваст кунед ва спиртовкаро дар зери он ҷойгир созед.',
        hint: 'Бо тугмаи «Пайваст» таҷҳизотҳоро ба штатив маҳкам кунед.',
      },
      {
        id: 2,
        instruction: 'Ба колба 5 г Карбиди калсий (CaC₂) ва 25 мл Об (H₂O) илова кунед.',
        hint: 'Реаксияи гидролиз фавран оғоз шуда, ҳубобчаҳои гази C₂H₂↑ пайдо мешаванд.',
      },
      {
        id: 3,
        instruction: 'Найчаи газгузарро ба даҳони колба пайваст карда, спиртовкаро барои шиддатнокии газ даргиронед.',
        hint: 'Гази ацетилен аз нӯги найчаи газгузар хориҷ мешавад.',
      },
      {
        id: 4,
        instruction: 'Бо тугмаи «Гугирдчӯб (Сӯзондан)» гази баромада истодаро дар нӯги найча бисӯзонед.',
        hint: 'Дар нӯги найчаи газгузар алангаи дурахшон пайдо мешавад.',
      },
    ],
    equation: 'CaC₂ + 2H₂O → C₂H₂↑ + Ca(OH)₂↓ ;  2C₂H₂ + 5O₂ → 4CO₂ + 2H₂O + Q',
    expectedResult:
      'Гази беранги ацетилен аз найчаи газгузар хориҷ шуда, ҳангоми наздик кардани гугирдчӯб бо алангаи равшани зард-норинҷӣ месӯзад.',
    scientificConclusion:
      'Гидролизи карбиди калсий усули лаборатории ҳосил кардани алкинҳо (ацетилен) буда, оташгирӣ сӯзандагии карбогидридҳои носерро исбот мекунад.',
    animationNotes: 'Ҳубобчаҳои сафед, таҳшини Ca(OH)₂, ҷараёни газ ва аланга дар нӯги найчаи газгузар.',
    triggerTempC: 25,
    requiresHeat: false,
    requiresMix: false,
    presetBench: [
      {
        equipmentId: 'retort_stand',
        position: [-0.2, 0, 0],
      },
      {
        equipmentId: 'round_bottom_flask',
        position: [0, 0, 0],
        connectToIndex: 0,
        initialContents: [
          { substanceId: 'calcium_carbide', amount: 5, unit: 'г' },
          { substanceId: 'water', amount: 25, unit: 'мл' },
        ],
      },
      {
        equipmentId: 'alcohol_burner',
        position: [0, 0, 0],
        connectToIndex: 1,
      },
      {
        equipmentId: 'gas_delivery_tube',
        position: [0, 0, 0],
        connectToIndex: 1,
      },
      {
        equipmentId: 'matchstick',
        position: [0, 0, 0],
        connectToIndex: 3,
      },
    ],
  },
];
