/** The store's own pages, with the same words as the website (about, vision, mission, goals, why). */
export type AboutPart = {
  key: string;
  icon: 'home-heart' | 'eye-outline' | 'flower-outline' | 'bullseye-arrow' | 'star-outline';
  /** Short points instead of paragraphs. */
  list?: boolean;
  ar: { title: string; lines: string[] };
  en: { title: string; lines: string[] };
};

export const ABOUT: AboutPart[] = [
  {
    key: 'about', icon: 'home-heart',
    ar: {
      title: 'لمحة عن الشركة',
      lines: [
        'تأسست عسل إسراء الملكي في دمشق عام 1994، انطلاقًا من شغف حقيقي بعالم النحل. بدأت الفكرة أثناء دراسة مؤسس الشركة للهندسة الزراعية، حيث لفت هذا المجال اهتمامه، فتحول ذلك الشغف إلى مشروع متخصص هدفه تقديم منتجات نحل طبيعية وعالية الجودة.',
        'على مدار أكثر من ثلاثة عقود، واصلت الشركة تطوير خبراتها في تربية النحل وإنتاج وتسويق منتجات الخلية، مع الالتزام بأعلى معايير الجودة في جميع مراحل الإنتاج، بدءًا من رعاية النحل واختيار المراعي المناسبة، وصولًا إلى التعبئة والتغليف والتوزيع.',
        'تقدم الشركة مجموعة متكاملة من منتجات خلية النحل، تشمل أنواعًا متعددة من العسل الطبيعي، وغذاء الملكات، وشهد العسل، وشمع النحل، وغبار الطلع، وخبز النحل، والعكبر بمختلف أنواعه، وخل العسل، وسم النحل، بالإضافة إلى كريمات ومنتجات تجميل تعتمد على مكونات طبيعية من خلية النحل، وخلطات غذائية متنوعة لدعم المناعة، وصحة الجهاز التنفسي، والأعصاب، والحيوية العامة.',
        'وتخدم الشركة مختلف شرائح العملاء من الأفراد، والمحلات التجارية، والصيدليات، وتجار الجملة، مع الحرص على بناء علاقة قائمة على الثقة والجودة والاستمرارية.',
      ],
    },
    en: {
      title: 'About the company',
      lines: [
        'Esraa Royal Honey was established in Damascus in 1994, out of a true passion for the world of bees. The idea started during the founder\'s study of agricultural engineering, turning passion into a specialized project aiming to provide natural, high-quality bee products.',
        'Over more than three decades, the company has continued to develop its expertise in beekeeping and honey production, committed to the highest quality standards from hive care to packaging and distribution.',
        'The company offers an integrated range of hive products, including various types of natural honey, royal jelly, honeycomb, beeswax, bee pollen, propolis, and health mixtures to support immunity and vitality.',
      ],
    },
  },
  {
    key: 'vision', icon: 'eye-outline',
    ar: {
      title: 'رؤية الشركة',
      lines: [
        'أن تكون عسل إسراء الملكي الاسم الأول الذي يثق به العملاء في مجال منتجات خلية النحل داخل سوريا، وأن توسع حضورها في الأسواق العربية والدولية من خلال تقديم منتجات طبيعية موثوقة تجمع بين الجودة والخبرة والابتكار، مع المحافظة على أصالة المهنة واحترام الطبيعة التي تمنحنا هذا العطاء.',
      ],
    },
    en: {
      title: 'Our vision',
      lines: [
        'To be Esraa Royal Honey the first trusted name for customers in the field of hive products within Syria, and to expand its presence in Arab and international markets by offering reliable natural products combining quality, experience, and innovation.',
      ],
    },
  },
  {
    key: 'mission', icon: 'flower-outline',
    ar: {
      title: 'مهمتنا وطريقة عملنا',
      lines: [
        'نسعى إلى توفير منتجات طبيعية من خلية النحل تتميز بالجودة والنقاء، من خلال الاهتمام بالنحل ورعايته، واختيار أفضل المراعي، والاعتماد على أساليب إنتاج وتعبئة دقيقة تضمن وصول المنتج إلى المستهلك بأفضل صورة.',
        'تبدأ رحلتنا بالعناية المستمرة بخلايا النحل ومتابعتها وفق أسس علمية دقيقة، ثم نقلها إلى المراعي الغنية بالأزهار، وتُقطف المنتجات بعناية وتُعبأ بعبوات أنيقة تحمل هوية عسل إسراء الملكي.',
      ],
    },
    en: {
      title: 'Mission and workflow',
      lines: [
        'We strive to provide natural, high-quality and pure bee products through careful bee care, selecting the best pastures, and relying on precise production and packaging methods.',
        'Our journey begins with continuous hive care, moving them to floral pastures, harvesting carefully, and packaging them under Esraa Royal Honey identity.',
      ],
    },
  },
  {
    key: 'goals', icon: 'bullseye-arrow', list: true,
    ar: {
      title: 'أهداف الشركة',
      lines: [
        'تقديم منتجات طبيعية عالية الجودة تلبي تطلعات العملاء.',
        'الحفاظ على أعلى معايير الجودة والسلامة في جميع مراحل الإنتاج.',
        'تطوير منتجات جديدة مستمدة من خلية النحل بما يواكب احتياجات السوق.',
        'توسيع شبكة التوزيع داخل سوريا وخارجها.',
        'بناء علاقة طويلة الأمد مع العملاء تقوم على الثقة والمصداقية.',
      ],
    },
    en: {
      title: 'Our goals',
      lines: [
        'Deliver high-quality natural products meeting customer expectations.',
        'Maintain the highest quality and safety standards across all production stages.',
        'Develop new hive products to keep pace with market needs.',
        'Expand the distribution network inside and outside Syria.',
        'Build long-term customer relationships based on trust and credibility.',
      ],
    },
  },
  {
    key: 'why', icon: 'star-outline', list: true,
    ar: {
      title: 'لماذا عسل إسراء الملكي؟',
      lines: [
        'خبرة تمتد منذ عام 1994 في تربية النحل وإنتاج منتجات خلية النحل.',
        'منتجات طبيعية يتم إنتاجها بعناية مع الحفاظ على خصائصها.',
        'مناحل تُنقل إلى مراعي متنوعة لاختيار أفضل مصادر الرحيق.',
        'تشكيلة متكاملة من منتجات خلية النحل لتلبية مختلف الاحتياجات.',
        'ثقة آلاف العملاء على مدار أكثر من ثلاثين عامًا من العمل.',
      ],
    },
    en: {
      title: 'Why Esraa Royal Honey?',
      lines: [
        'Experience since 1994 in beekeeping and hive production.',
        'Natural products produced carefully while preserving properties.',
        'Apiaries moved to diverse pastures for best nectar sources.',
        'Comprehensive selection of bee products to meet various needs.',
        'Trust of thousands of customers over three decades of work.',
      ],
    },
  },
];
