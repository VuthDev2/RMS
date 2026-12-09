import type { Language } from './translations';

/**
 * Bilingual copy for the public marketing site (landing page, features,
 * teams and tenant-portal pages, navigation and footer).
 *
 * The product this site sells is a rental-property workspace for landlords in
 * Cambodia, so every claim here maps to a module that actually exists in the
 * dashboard. Icons and animation variants stay in components/landing/constants.ts.
 */
const kh = {
  nav: {
    features: 'មុខងារ',
    teams: 'សម្រាប់ក្រុមការងារ',
    portal: 'ផតថលអ្នកជួល',
    pricing: 'តម្លៃ',
    login: 'ចូល',
    get_started: 'ចាប់ផ្តើម',
    back_home: 'ត្រឡប់ទៅទំព័រដើម',
    open_menu: 'បើកម៉ឺនុយ',
    close_menu: 'បិទម៉ឺនុយ',
  },
  hero: {
    eyebrow: 'ការគ្រប់គ្រងអចលនទ្រព្យជួល',
    title: 'គ្រប់គ្រងបន្ទប់ អ្នកជួល និងវិក្កយបត្រ',
    title_accent: 'ដោយគ្មានសៀវភៅកត់ត្រា។',
    subtitle:
      'BONTOB រក្សាស្ថានភាពបន្ទប់ ការអានម៉ែត្រ វិក្កយបត្រថ្លៃជួល ការទូទាត់ និងការជួសជុល នៅកន្លែងតែមួយ។',
    cta_start: 'ចាប់ផ្តើមឥតគិតថ្លៃ',
    cta_secondary: 'មើលមុខងារ',
    checklist: [
      'រាល់បន្ទប់ និងអ្នកជួល',
      'វិក្កយបត្រជាដុល្លារ និងរៀល',
      'ការទូទាត់តាម ABA KHQR',
      'ចំណុចប្រទាក់ខ្មែរ និងអង់គ្លេស',
    ],
    panel_title: 'ដំណើរការប្រចាំខែ',
    panel_subtitle: 'ជំហានដូចគ្នា រាល់ខែ។',
    panel_steps: [
      { title: 'បញ្ចូលលេខម៉ែត្រ', desc: 'ភ្លើង និងទឹក សម្រាប់បន្ទប់នីមួយៗ' },
      { title: 'ពិនិត្យវិក្កយបត្រ', desc: 'ថ្លៃជួល និងឧបករណ៍ប្រើប្រាស់' },
      { title: 'ប្រមូលប្រាក់', desc: 'ABA KHQR ឬសាច់ប្រាក់' },
      { title: 'តាមដានការជួសជុល', desc: 'សំណើ និងអ្នកបច្ចេកទេស' },
    ],
    panel_footer: 'ទិន្នន័យរបស់អ្នក មិនចែករំលែកទេ។',
  },
  stats: [
    { value: 'USD + KHR', label: 'វិក្កយបត្រ និងរបាយការណ៍' },
    { value: 'ABA KHQR', label: 'ការទូទាត់ថ្លៃជួល' },
    { value: 'ខ្មែរ + EN', label: 'ភាសាទាំងអស់' },
    { value: 'តាមតួនាទី', label: 'ការចូលប្រើទិន្នន័យ' },
  ],
  preview: {
    eyebrow: 'ផ្ទាំងគ្រប់គ្រង',
    heading: 'ស្ថានភាពអចលនទ្រព្យ ក្នុងមួយក្រឡេកមើល។',
    desc: 'បន្ទប់មានអ្នកជួល ចំណូលប្រមូលបាន វិក្កយបត្រមិនទាន់បង់ និងការជួសជុល — គណនាចេញពីទិន្នន័យពិតរបស់អ្នក។',
    note: 'ទិន្នន័យគំរូ',
    cta: 'មើលម៉ូឌុលទាំងអស់',
    kpis: [
      { label: 'បន្ទប់មានអ្នកជួល', value: '24 / 28', hint: 'អត្រាស្នាក់នៅ 86%' },
      { label: 'ចំណូលប្រមូលបាន', value: '$3,240', hint: 'ខែធ្នូ 2026' },
      { label: 'មិនទាន់ទូទាត់', value: '$480', hint: 'វិក្កយបត្រ 3' },
    ],
    table_title: 'បន្ទប់ និងអ្នកជួល',
    col_room: 'បន្ទប់',
    col_tenant: 'អ្នកជួល',
    col_rent: 'ថ្លៃជួល',
    collection_title: 'ការប្រមូលប្រាក់',
    collection_hint: 'នៃវិក្កយបត្រខែនេះ',
    rows: [
      { room: '101', tenant: 'Sokha Chan', rent: '$120', status: 'paid' },
      { room: '102', tenant: 'Dara Lim', rent: '$140', status: 'paid' },
      { room: '103', tenant: 'Bopha Sok', rent: '$150', status: 'unpaid' },
      { room: '104', tenant: 'Nita Chea', rent: '$110', status: 'vacant' },
    ],
    paid: 'បង់រួច',
    unpaid: 'មិនទាន់បង់',
    vacant: 'ទំនេរ',
  },
  features: {
    eyebrow: 'មុខងារ',
    heading: 'គ្រប់ផ្នែកនៃអចលនទ្រព្យរបស់អ្នក',
    subtitle: 'ម៉ូឌុលដែលភ្ជាប់គ្នា ដើម្បីកាត់បន្ថយការងារដោយដៃ និងកំហុសក្នុងការគិតលុយ។',
    items: [
      {
        title: 'បន្ទប់ និងស្ថានភាព',
        desc: 'មើលបន្ទប់ទំនេរ បន្ទប់មានអ្នកជួល និងបន្ទប់កំពុងជួសជុល ក្នុងមួយបញ្ជី។',
        points: ['ទំនេរ / មានអ្នកជួល / ជួសជុល', 'ថ្លៃជួលប្រចាំខែក្នុងមួយបន្ទប់'],
      },
      {
        title: 'អ្នកជួល និងកិច្ចសន្យា',
        desc: 'រក្សាទុកព័ត៌មានទំនាក់ទំនង កាលបរិច្ឆេទចូលនៅ និងប្រាក់កក់របស់អ្នកជួល។',
        points: ['លេខទូរស័ព្ទ និង Telegram', 'កាលបរិច្ឆេទចូលនៅ និងប្រាក់កក់'],
      },
      {
        title: 'ការអានម៉ែត្រ',
        desc: 'កត់ត្រាលេខម៉ែត្រភ្លើង និងទឹកចាស់-ថ្មី ហើយគណនាថ្លៃប្រើប្រាស់ដោយស្វ័យប្រវត្តិ។',
        points: ['ភ្លើង និងទឹក', 'គិតថ្លៃតាមបន្ទប់ រាល់ខែ'],
      },
      {
        title: 'វិក្កយបត្រ និងការទូទាត់',
        desc: 'បង្កើតវិក្កយបត្រជាដុល្លារ និងរៀល ហើយតាមដានការបង់ប្រាក់មួយផ្នែក ឬពេញ។',
        points: ['បានបង់ / បង់មួយផ្នែក / ហួសកំណត់', 'ព័ត៌មាន ABA KHQR លើវិក្កយបត្រ'],
      },
      {
        title: 'ចំណាយប្រតិបត្តិការ',
        desc: 'កត់ត្រាថ្លៃភ្លើង ទឹក សំរាម និងការជួសជុល ដើម្បីដឹងពីចំណេញពិតប្រាកដ។',
        points: ['តាមប្រភេទចំណាយ', 'លំហូរសាច់ប្រាក់ប្រចាំខែ'],
      },
      {
        title: 'សំណើជួសជុល',
        desc: 'ទទួលសំណើពីអ្នកជួល កំណត់អាទិភាព និងចាត់អ្នកបច្ចេកទេស។',
        points: ['អាទិភាព និងស្ថានភាព', 'ការចាត់តាំងអ្នកបច្ចេកទេស'],
      },
      {
        title: 'របាយការណ៍',
        desc: 'មើលចំណូល ការជំពាក់ និងអត្រាមានអ្នកជួល តាមខែ។',
        points: ['សង្ខេបហិរញ្ញវត្ថុប្រចាំខែ', 'ប្រៀបធៀបបន្ទប់ និងអគារ'],
      },
      {
        title: 'ផតថលអ្នកជួល',
        desc: 'ផ្ញើតំណឯកជន ឬ QR ដើម្បីឱ្យអ្នកជួលពិនិត្យវិក្កយបត្រ និងផ្ញើសំណើជួសជុល។',
        points: ['តំណ និង QR សម្រាប់បន្ទប់', 'គ្មានការចូលគណនីសម្រាប់អ្នកជួល'],
      },
    ],
  },
  workflow: {
    eyebrow: 'ដំណើរការងាយស្រួល',
    heading: 'ចាប់ផ្តើមក្នុងរយៈពេលប៉ុន្មាននាទី',
    subtitle: 'មិនត្រូវការការបណ្តុះបណ្តាលវែងឆ្ងាយ។ បង្កើតអចលនទ្រព្យ បន្ថែមបន្ទប់ ហើយចេញវិក្កយបត្រដំបូងរបស់អ្នក។',
    steps: [
      { title: 'បង្កើតអចលនទ្រព្យ', desc: 'ឈ្មោះ អាសយដ្ឋាន និងព័ត៌មានគណនីធនាគារ។' },
      { title: 'បន្ថែមបន្ទប់ និងអ្នកជួល', desc: 'កំណត់ថ្លៃជួល និងកាលបរិច្ឆេទចូលនៅ។' },
      { title: 'កត់ត្រាម៉ែត្រ និងចេញវិក្កយបត្រ', desc: 'ប្រព័ន្ធគណនាថ្លៃភ្លើង និងទឹកជំនួសអ្នក។' },
      { title: 'ប្រមូលប្រាក់ និងតាមដាន', desc: 'កត់ត្រាការទូទាត់ ហើយមើលរបាយការណ៍ភ្លាមៗ។' },
    ],
  },
  pricing: {
    eyebrow: 'តម្លៃ',
    title_a: 'ជម្រើសសមស្រប',
    title_b: 'តាមទំហំរបស់អ្នក។',
    desc: 'ចាប់ផ្តើមឥតគិតថ្លៃ ហើយដំឡើងកម្រិតនៅពេលអចលនទ្រព្យរបស់អ្នករីកចម្រើន។',
    recommended: 'ណែនាំ',
    per_month: '/ខែ',
    plans: [
      {
        price: '0',
        desc: 'សម្រាប់អចលនទ្រព្យជួលតូច។',
        cta: 'ចាប់ផ្តើមឥតគិតថ្លៃ',
        features: ['១ អចលនទ្រព្យ', 'រហូតដល់ ៣០ បន្ទប់', 'រហូតដល់ ១០០ អ្នកជួល', 'ការអានម៉ែត្រ', 'វិក្កយបត្រ និងបង្កាន់ដៃ', 'របាយការណ៍មូលដ្ឋាន'],
      },
      {
        price: '50',
        desc: 'សម្រាប់ម្ចាស់ដែលមានច្រើនអគារ។',
        cta: 'ជ្រើសរើស Pro',
        features: ['រហូតដល់ ៥ អចលនទ្រព្យ', 'រហូតដល់ ៣០០ អ្នកជួល', 'ផតថលអ្នកជួល និង QR', 'តួនាទី និងសិទ្ធិក្រុមការងារ', 'ការគ្រប់គ្រងចំណាយ', 'ជំនួយអាទិភាព'],
      },
      {
        price: '80',
        desc: 'សម្រាប់ក្រុមការងារគ្រប់គ្រងអចលនទ្រព្យធំ។',
        cta: 'ជ្រើសរើស Premium',
        features: ['អចលនទ្រព្យគ្មានកំណត់', 'បន្ទប់ និងអ្នកជួលគ្មានកំណត់', 'របាយការណ៍កម្រិតខ្ពស់', 'នាំចេញទិន្នន័យ CSV', 'កំណត់ហេតុរួចរាល់សម្រាប់សវនកម្ម', 'ការណែនាំដំឡើងដោយផ្ទាល់'],
      },
    ],
  },
  faq: {
    heading: 'សំណួរទូទៅ',
    items: [
      { q: 'តើការដំឡើងយូរប៉ុន្មាន?', a: 'បង្កើតអចលនទ្រព្យ បន្ថែមបន្ទប់ និងអ្នកជួល រួចចេញវិក្កយបត្រដំបូង។ អ្នកអាចចាប់ផ្តើមបានក្នុងរយៈពេលប៉ុន្មាននាទី។' },
      { q: 'តើខ្ញុំអាចគិតលុយជាដុល្លារ និងរៀលបានទេ?', a: 'បាទ/ចាស។ វិក្កយបត្រ និងរបាយការណ៍បង្ហាញទាំងដុល្លារ និងរៀល តាមអត្រាប្តូរប្រាក់របស់អ្នក។' },
      { q: 'តើអ្នកជួលអាចមើលវិក្កយបត្ររបស់ខ្លួនបានទេ?', a: 'បាទ/ចាស។ អ្នកជួលបើកតំណ ឬ QR ឯកជនរបស់បន្ទប់ ដើម្បីមើលការជំពាក់ ការទូទាត់ និងផ្ញើសំណើជួសជុល។' },
      { q: 'តើទិន្នន័យមានសុវត្ថិភាពទេ?', a: 'ទិន្នន័យត្រូវបានការពារដោយសិទ្ធិតាមតួនាទី ការតភ្ជាប់អ៊ិនគ្រីប និងការបែងចែកទិន្នន័យតាមអចលនទ្រព្យ។' },
    ],
  },
  cta: {
    title: 'ត្រៀមគ្រប់គ្រងអចលនទ្រព្យរបស់អ្នកហើយឬនៅ?',
    desc: 'បង្កើតគណនី បន្ថែមបន្ទប់ដំបូង ហើយចេញវិក្កយបត្រថ្ងៃនេះ។',
    start: 'ចាប់ផ្តើមឥតគិតថ្លៃ',
    sales: 'ទាក់ទងយើង',
  },
  footer: {
    tagline: 'ការគ្រប់គ្រងបន្ទប់ជួល ការគិតលុយ និងការជួសជុល នៅកន្លែងតែមួយ សម្រាប់ម្ចាស់ផ្ទះជួលនៅកម្ពុជា។',
    copyright: 'រក្សាសិទ្ធិគ្រប់យ៉ាង។',
    groups: [
      {
        title: 'ផលិតផល',
        links: [
          { label: 'មុខងារ', href: '/ecosystem' },
          { label: 'សម្រាប់ក្រុមការងារ', href: '/institutional' },
          { label: 'ផតថលអ្នកជួល', href: '/resident' },
          { label: 'តម្លៃ', href: '/#pricing' },
        ],
      },
      {
        title: 'គណនី',
        links: [
          { label: 'ចូលប្រើ', href: '/login' },
          { label: 'បង្កើតគណនី', href: '/signup' },
          { label: 'សំណួរទូទៅ', href: '/#faq' },
        ],
      },
    ],
  },
  pages: {
    features: {
      badge: 'ទិដ្ឋភាពផលិតផល',
      title_a: 'គ្រប់ផ្នែកនៃ',
      title_b: 'ប្រតិបត្តិការជួល។',
      desc: 'ពីបន្ទប់ទំនេរ ដល់បង្កាន់ដៃដែលបានបង់ — មើលពីរបៀបដែលម៉ូឌុលរបស់ BONTOB ភ្ជាប់គ្នា។',
      cards: [
        {
          title: 'បន្ទប់ និងអ្នកជួល',
          desc: 'បញ្ជីបន្ទប់រួមជាមួយស្ថានភាព ថ្លៃជួល និងអ្នកជួលបច្ចុប្បន្ន។ បន្ថែម ឬផ្លាស់អ្នកជួលដោយមិនបាត់បង់ប្រវត្តិ។',
          features: ['ស្ថានភាពបន្ទប់', 'ព័ត៌មានអ្នកជួល', 'ប្រាក់កក់ និងកិច្ចសន្យា'],
        },
        {
          title: 'ម៉ែត្រ និងវិក្កយបត្រ',
          desc: 'បញ្ចូលលេខម៉ែត្រភ្លើង-ទឹក ហើយប្រព័ន្ធគណនាថ្លៃប្រើប្រាស់ និងបង្កើតវិក្កយបត្រសម្រាប់បន្ទប់នីមួយៗ។',
          features: ['គណនាថ្លៃស្វ័យប្រវត្តិ', 'ដុល្លារ និងរៀល', 'បង្កាន់ដៃ'],
        },
        {
          title: 'ការទូទាត់ និងចំណាយ',
          desc: 'តាមដានការបង់ប្រាក់មួយផ្នែក ការជំពាក់ និងចំណាយប្រតិបត្តិការ ដើម្បីដឹងចំណេញប្រចាំខែ។',
          features: ['ស្ថានភាពបង់ប្រាក់', 'ចំណាយតាមប្រភេទ', 'លំហូរសាច់ប្រាក់'],
        },
        {
          title: 'ការថែទាំ និងរបាយការណ៍',
          desc: 'ទទួលសំណើជួសជុលពីអ្នកជួល ចាត់អ្នកបច្ចេកទេស ហើយមើលរបាយការណ៍ប្រចាំខែ។',
          features: ['អាទិភាពសំណើ', 'ការចាត់តាំងក្រុម', 'របាយការណ៍ខែ'],
        },
      ],
      connect_title: 'ទិន្នន័យមួយ សម្រាប់គ្រប់ផ្នែក។',
      connect_desc: 'លេខម៉ែត្រដែលបានបញ្ចូល ក្លាយជាវិក្កយបត្រ ហើយវិក្កយបត្រដែលបានបង់ ក្លាយជារបាយការណ៍ចំណូល។ មិនត្រូវការបញ្ចូលទិន្នន័យពីរដង។',
      connect_cta: 'ចាប់ផ្តើមប្រើប្រាស់',
    },
    teams: {
      badge: 'សម្រាប់ក្រុមការងារ',
      title_a: 'ក្រុមការងារ',
      title_b: 'ដែលមានសិទ្ធិត្រឹមត្រូវ។',
      desc: 'ផ្តល់សិទ្ធិដល់បុគ្គលិកតាមតួនាទី ដើម្បីឱ្យពួកគេធ្វើការបាន ដោយមិនឃើញទិន្នន័យដែលមិនចាំបាច់។',
      cards: [
        { title: 'ការគ្រប់គ្រងទូទៅ', desc: 'ម្ចាស់អចលនទ្រព្យឃើញគ្រប់អគារ ចំណូល និងចំណាយ ក្នុងទិដ្ឋភាពតែមួយ។', stat: 'គ្រប់អចលនទ្រព្យ' },
        { title: 'សិទ្ធិតាមតួនាទី', desc: 'កំណត់ថាតើបុគ្គលិកម្នាក់ៗអាចមើល ឬកែប្រែម៉ូឌុលណាបាន។', stat: 'ការចូលប្រើតាមម៉ូឌុល' },
        { title: 'របាយការណ៍រួម', desc: 'ប្រៀបធៀបអគារ និងខែនីមួយៗ ដើម្បីសម្រេចចិត្តលើការវិនិយោគ។', stat: 'របាយការណ៍ប្រចាំខែ' },
      ],
      oversight_title: 'គ្រប់គ្រងពីចម្ងាយ ដោយទំនុកចិត្ត។',
      oversight_desc: 'មិនថាអ្នកនៅកន្លែង ឬកំពុងធ្វើដំណើរ — អ្នកឃើញស្ថានភាពបន្ទប់ ការជំពាក់ និងសំណើជួសជុលពីទូរស័ព្ទរបស់អ្នក។',
      oversight_cta: 'បង្កើតគណនី',
    },
    portal: {
      badge: 'ផតថលអ្នកជួល',
      title_a: 'តម្លាភាពសម្រាប់',
      title_b: 'អ្នកជួលរបស់អ្នក។',
      desc: 'អ្នកជួលបើកតំណ ឬ QR ឯកជនរបស់បន្ទប់ ដើម្បីមើលវិក្កយបត្រ ការជំពាក់ និងផ្ញើសំណើជួសជុល។ គ្មានការបង្កើតគណនី។',
      features: [
        { title: 'វិក្កយបត្រ និងការជំពាក់', desc: 'មើលវិក្កយបត្រប្រចាំខែ ស្ថានភាពបង់ប្រាក់ និងចំនួននៅសល់។' },
        { title: 'ការទូទាត់ ABA KHQR', desc: 'ព័ត៌មានគណនី និង QR សម្រាប់ការទូទាត់ បង្ហាញលើផតថល។' },
        { title: 'សំណើជួសជុល', desc: 'ផ្ញើសំណើដោយផ្ទាល់ទៅម្ចាស់ផ្ទះ ហើយមើលស្ថានភាពដំណោះស្រាយ។' },
      ],
      access_title: 'តើអ្នកជួលចូលប្រើដោយរបៀបណា?',
      access_desc: 'អ្នកបង្កើតតំណឯកជនសម្រាប់បន្ទប់នីមួយៗពីផ្ទាំងគ្រប់គ្រង ហើយផ្ញើតាម Telegram ឬបោះពុម្ពជា QR។',
      access_steps: [
        { title: 'បើកផ្ទាំងបន្ទប់', desc: 'ជ្រើសរើសបន្ទប់ដែលមានអ្នកជួល។' },
        { title: 'បង្កើតតំណ', desc: 'ចម្លងតំណ ឬរូបភាព QR សម្រាប់បន្ទប់នោះ។' },
        { title: 'ផ្ញើទៅអ្នកជួល', desc: 'ផ្ញើតាម Telegram ឬបោះពុម្ពផ្ញើដោយផ្ទាល់។' },
      ],
    },
  },
};

const en: typeof kh = {
  nav: {
    features: 'Features',
    teams: 'For teams',
    portal: 'Tenant portal',
    pricing: 'Pricing',
    login: 'Log in',
    get_started: 'Get started',
    back_home: 'Back to home',
    open_menu: 'Open menu',
    close_menu: 'Close menu',
  },
  hero: {
    eyebrow: 'Rental property management',
    title: 'Run your rooms, tenants and invoices',
    title_accent: 'without the notebook.',
    subtitle:
      'BONTOB keeps occupancy, meter readings, rent invoices, payments and repairs in one place — built for landlords in Cambodia.',
    cta_start: 'Start free',
    cta_secondary: 'See what’s included',
    checklist: [
      'Every room and tenant',
      'Invoices in USD and riel',
      'ABA KHQR payments',
      'Khmer and English interface',
    ],
    panel_title: 'Your monthly rent run',
    panel_subtitle: 'The same four steps, every month.',
    panel_steps: [
      { title: 'Record meter readings', desc: 'Electricity and water, per room' },
      { title: 'Review the invoice', desc: 'Rent plus utilities, already calculated' },
      { title: 'Collect payment', desc: 'ABA KHQR or cash' },
      { title: 'Track repairs', desc: 'Requests and technicians' },
    ],
    panel_footer: 'Your data stays yours. Nothing is shared.',
  },
  stats: [
    { value: 'USD + KHR', label: 'Invoices and reports' },
    { value: 'ABA KHQR', label: 'Rent collection' },
    { value: 'Khmer + EN', label: 'Every screen' },
    { value: 'Role-based', label: 'Data access' },
  ],
  preview: {
    eyebrow: 'The dashboard',
    heading: 'Your property at a glance.',
    desc: 'Occupancy, rent collected, unpaid invoices and open repairs — calculated from your real room data, not a demo.',
    note: 'Sample data',
    cta: 'Explore the modules',
    kpis: [
      { label: 'Occupied units', value: '24 / 28', hint: '86% occupancy' },
      { label: 'Rent collected', value: '$3,240', hint: 'December 2026' },
      { label: 'Outstanding', value: '$480', hint: '3 invoices' },
    ],
    table_title: 'Rooms and tenants',
    col_room: 'Room',
    col_tenant: 'Tenant',
    col_rent: 'Rent',
    collection_title: 'Collection',
    collection_hint: 'of this month’s invoices',
    rows: [
      { room: '101', tenant: 'Sokha Chan', rent: '$120', status: 'paid' },
      { room: '102', tenant: 'Dara Lim', rent: '$140', status: 'paid' },
      { room: '103', tenant: 'Bopha Sok', rent: '$150', status: 'unpaid' },
      { room: '104', tenant: 'Nita Chea', rent: '$110', status: 'vacant' },
    ],
    paid: 'Paid',
    unpaid: 'Unpaid',
    vacant: 'Vacant',
  },
  features: {
    eyebrow: 'Features',
    heading: 'Everything your property needs',
    subtitle: 'Connected modules that cut manual work and calculation mistakes.',
    items: [
      {
        title: 'Rooms and occupancy',
        desc: 'See vacant, occupied and in-repair rooms in one list.',
        points: ['Vacant / occupied / maintenance', 'Monthly rent per room'],
      },
      {
        title: 'Tenants and leases',
        desc: 'Keep contact details, move-in dates and deposits with the room.',
        points: ['Phone and Telegram contact', 'Move-in date and deposit'],
      },
      {
        title: 'Meter readings',
        desc: 'Record old and new electricity and water readings; usage is calculated for you.',
        points: ['Electricity and water', 'Billed per room, each month'],
      },
      {
        title: 'Invoices and payments',
        desc: 'Issue invoices in USD and riel, then track partial or full payments.',
        points: ['Paid / partial / overdue', 'ABA KHQR details on the invoice'],
      },
      {
        title: 'Operating expenses',
        desc: 'Log electricity, water, garbage and repairs to see true monthly profit.',
        points: ['Costs by category', 'Monthly net cash flow'],
      },
      {
        title: 'Maintenance requests',
        desc: 'Receive tenant requests, set priority and assign a technician.',
        points: ['Priority and status', 'Technician assignment'],
      },
      {
        title: 'Reports',
        desc: 'Review income, outstanding balances and occupancy by month.',
        points: ['Monthly financial summary', 'Compare rooms and buildings'],
      },
      {
        title: 'Tenant portal',
        desc: 'Send a private link or QR so tenants can check invoices and report repairs.',
        points: ['Private link and QR per room', 'No account needed for tenants'],
      },
    ],
  },
  workflow: {
    eyebrow: 'Simple workflow',
    heading: 'Set up in minutes, not days',
    subtitle: 'No long training. Create a property, add rooms, and send your first invoice.',
    steps: [
      { title: 'Create a property', desc: 'Name, address and bank account details.' },
      { title: 'Add rooms and tenants', desc: 'Set rent and move-in dates.' },
      { title: 'Record meters and invoice', desc: 'Utilities are calculated for you.' },
      { title: 'Collect and track', desc: 'Record payments and review reports.' },
    ],
  },
  pricing: {
    eyebrow: 'Pricing',
    title_a: 'Scales with',
    title_b: 'your property.',
    desc: 'Start free and move up when your portfolio grows.',
    recommended: 'Recommended',
    per_month: '/mo',
    plans: [
      {
        price: '0',
        desc: 'For a small rental property.',
        cta: 'Start free',
        features: ['1 property', 'Up to 30 rooms', 'Up to 100 tenants', 'Meter readings', 'Invoices and receipts', 'Basic reports'],
      },
      {
        price: '50',
        desc: 'For landlords with several buildings.',
        cta: 'Choose Pro',
        features: ['Up to 5 properties', 'Up to 300 tenants', 'Tenant portal links and QR', 'Team roles and permissions', 'Expense tracking', 'Priority support'],
      },
      {
        price: '80',
        desc: 'For property teams managing at scale.',
        cta: 'Choose Premium',
        features: ['Unlimited properties', 'Unlimited rooms and tenants', 'Advanced reports', 'CSV export', 'Audit-ready logs', 'Guided onboarding'],
      },
    ],
  },
  faq: {
    heading: 'Common questions',
    items: [
      { q: 'How long does setup take?', a: 'Create a property, add rooms and tenants, then issue your first invoice. Most landlords are running within minutes.' },
      { q: 'Can I bill in USD and riel?', a: 'Yes. Invoices and reports show both currencies using the exchange rate you set for the property.' },
      { q: 'Can tenants see their own invoice?', a: 'Yes. Each room has a private link or QR that opens a read-only portal with balances, payments and a repair request form.' },
      { q: 'Is the data secure?', a: 'Data is protected with role-based access, encrypted connections, and per-property scoping so staff only see what they need.' },
    ],
  },
  cta: {
    title: 'Ready to manage your property?',
    desc: 'Create an account, add your first room, and send an invoice today.',
    start: 'Start free',
    sales: 'Contact us',
  },
  footer: {
    tagline: 'Rooms, billing and repairs in one workspace for landlords in Cambodia.',
    copyright: 'All rights reserved.',
    groups: [
      {
        title: 'Product',
        links: [
          { label: 'Features', href: '/ecosystem' },
          { label: 'For teams', href: '/institutional' },
          { label: 'Tenant portal', href: '/resident' },
          { label: 'Pricing', href: '/#pricing' },
        ],
      },
      {
        title: 'Account',
        links: [
          { label: 'Log in', href: '/login' },
          { label: 'Create account', href: '/signup' },
          { label: 'Common questions', href: '/#faq' },
        ],
      },
    ],
  },
  pages: {
    features: {
      badge: 'Product overview',
      title_a: 'Every part of',
      title_b: 'your rental operation.',
      desc: 'From a vacant room to a paid receipt — see how the BONTOB modules connect.',
      cards: [
        {
          title: 'Rooms and tenants',
          desc: 'A single list of rooms with status, rent and current tenant. Move people in or out without losing their history.',
          features: ['Room status', 'Tenant details', 'Deposits and leases'],
        },
        {
          title: 'Meters and invoices',
          desc: 'Enter electricity and water readings, and the system calculates usage and builds an invoice for each room.',
          features: ['Automatic calculation', 'USD and riel', 'Receipts'],
        },
        {
          title: 'Payments and expenses',
          desc: 'Track partial payments, outstanding balances and operating costs so you know the real monthly profit.',
          features: ['Payment status', 'Costs by category', 'Cash flow'],
        },
        {
          title: 'Maintenance and reports',
          desc: 'Take repair requests from tenants, assign a technician, and review monthly reports.',
          features: ['Request priority', 'Team assignment', 'Monthly reports'],
        },
      ],
      connect_title: 'One set of data, everywhere.',
      connect_desc: 'A meter reading becomes an invoice, and a paid invoice becomes income. Nothing is entered twice.',
      connect_cta: 'Get started',
    },
    teams: {
      badge: 'For property teams',
      title_a: 'Give your team',
      title_b: 'the right access.',
      desc: 'Grant staff the modules they need, without exposing data they should not see.',
      cards: [
        { title: 'Owner overview', desc: 'Property owners see every building, its income and its expenses in one place.', stat: 'All properties' },
        { title: 'Role-based permissions', desc: 'Choose which staff members can view or edit each module.', stat: 'Module-level access' },
        { title: 'Shared reporting', desc: 'Compare buildings and months to guide investment decisions.', stat: 'Monthly reports' },
      ],
      oversight_title: 'Oversight from anywhere.',
      oversight_desc: 'Whether you are on site or travelling, you can see room status, balances and open repairs from your phone.',
      oversight_cta: 'Create an account',
    },
    portal: {
      badge: 'Tenant portal',
      title_a: 'A clear portal',
      title_b: 'for every tenant.',
      desc: 'Tenants open a private link or QR for their room to check invoices and balances and report repairs. No account to create.',
      features: [
        { title: 'Invoices and balances', desc: 'See the monthly invoice, payment status and what remains.' },
        { title: 'ABA KHQR payment', desc: 'Bank account details and a QR code are shown on the portal.' },
        { title: 'Repair requests', desc: 'Send a request straight to the landlord and follow its status.' },
      ],
      access_title: 'How tenants get access',
      access_desc: 'Create a private link per room from the dashboard, then send it on Telegram or print it as a QR code.',
      access_steps: [
        { title: 'Open the room', desc: 'Select a room with an active tenant.' },
        { title: 'Create the link', desc: 'Copy the link or save the QR image for that room.' },
        { title: 'Share it', desc: 'Send it on Telegram or hand over a printed QR.' },
      ],
    },
  },
};

export const marketingCopy = { kh, en } satisfies Record<Language, typeof kh>;
export type MarketingCopy = typeof kh;
