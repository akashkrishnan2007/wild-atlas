import { definePlace } from '../define';

export const cholayarDam = definePlace({
  slug: 'cholayar-dam',
  name: { en: 'Cholayar Dam', ta: 'சோலையார் அணை' },
  nameVariants: ['Cholayar Dam Valparai', 'சோலையார் அணை வல்பாரை'],
  summary: {
    en: 'A major dam in the Valparai range, part of the Parambikulam-Aliyar project, surrounded by tea estates.',
    ta: 'வல்பாரை மலைப்பகுதியில் ஒரு பெரிய அணை, பரம்பிகுளம்-அலியார் திட்டத்தின் ஒரு பகுதி, தேயிலை நிலங்களால் சூழப்பட்டுள்ளது.',
  },
  story: {
    en: 'Cholayar Dam (also called Sholayar Dam) is one of the major reservoirs in the Valparai area, part of the Parambikulam-Aliyar irrigation project. The dam is surrounded by extensive tea plantations and offers spectacular views of the Western Ghats. The drive to the dam through the hairpin bends of Valparai is an experience in itself.',
    ta: 'சோலையார் அணை (சோலையார் அணையாகவும் அழைக்கப்படும்) வல்பாரை பகுதியில் முக்கிய நீர் கொழிப்புகளில் ஒன்றாகும், பரம்பிகுளம்-அலியார் பாசனத் திட்டத்தின் ஒரு பகுதி. அணை வ percorrente தேயிலை தோட்டங்களால் சூழப்பட்டுள்ளது, மேற்குத் தொடர்ச்சி மலைப்பகுதியின் அழகான காட்சிகளை வழங்குகிறது. வல்பாரை முண்முண் வンクக்களை கடந்து அணைக்கு செல்லும் ஓட்டம் அனுபவம்.',
  },
  body: {
    documented: {
      en: 'Located in Valparai taluk, part of the Parambikulam-Aliyar Project. The dam is about 45 km from Valparai town. Permission to enter the dam area can be obtained at the office near the dam entrance. Surrounded by tea estates and forests.',
      ta: 'வல்பாரை தாலுக்கில் அமைந்துள்ளது, பரம்பிகுளம்-அலியார் திட்டத்தின் ஒரு பகுதி. அணை வல்பாரை நகரமويلة 45 கி.மீ தூரத்தில் உள்ளது. அணை நுழைவருகு அருகிலுள்ள ஆபிஸ் மூலம் அனுமதி பெறலாம். தேயிலை நிலங்கள் மற்றும் காடுகளால் சூழப்பட்டுள்ளது.',
    },
    lore: {
      en: 'The Sholayar Dam is the second largest rock dam in Asia, measuring about 20 km in length.',
      ta: 'சோலையார் அணை ஆசியாவில் இரண்டாவது பெரிய கல்வேவு அணையாகும், ஏறக்குறைய 20 கி.மீ நீளமுள்ளது.',
    },
    gettingThere: {
      en: 'Drive from Coimbatore to Valparai (100 km, 3 hours), then 45 km to the dam via Valparai-Athirapally road. The road has hairpin bends; drive carefully.',
      ta: 'கோயம்புத்தூரிலிருந்து வல்பாரை (100 கி.மீ, 3 மணி நேரம்), பின்னர் வல்பாரை-அதிரப்பள்ளி சாலை வழியாக 45 கி.மீ அணைக்கு. சாலையில் முண்முண் வங்கிகள் உள்ளன; அக்கறையாக ஓட்டுங்கள்.',
    },
    practical: {
      en: 'Permission required at dam office. Best visited December–January. Carry food and water; limited facilities near the dam. The road is narrow in sections.',
      ta: 'அணை ஆபிஸில் அனுமதி தேவை. டிசம்பர்–ஜனவரி சிறந்த நேரம். உணவு மற்றும் தண்ணீர் எடுத்துச் செல்லுங்கள்; அணை அருகில் வசதிகள் குறைந்தது. சாலை சில பகுதிகளில் குறுகியது.',
    },
  },
  facets: ['WATER', 'NATURE'],
  accessStatus: 'PERMIT',
  seasonStartMonth: 12,
  seasonEndMonth: 1,
  accessOpens: '09:00',
  accessCloses: '16:00',
  closedDays: null,
  permitRequired: true,
  permitNote: {
    en: 'Permission at dam office near entrance.',
    ta: 'நுழைவில் அருகிலுள்ள அணை ஆபிஸில் அனுமதி.',
  },
  nightDrivingBanned: true,
  safetyClass: 'MODERATE',
  culturalStatus: 'SECULAR',
  carryingCapacityNote: {
    en: 'Dam office controls daily visitor numbers',
    ta: 'அணை ஆபிஸ் நாள் ورود பார்வையாளர் எண்ணிக்கையைக் கட்டுப்படுத்துகிறது',
  },
  location: { lon: 76.7234, lat: 10.3456 },
  accessPoint: { lon: 76.7289, lat: 10.3498 },
  accessPointLabel: {
    en: 'Dam office entrance, Valparai-Athirapally road',
    ta: 'வல்பாரை-அதிரப்பள்ளி சாலையில் அணை ஆபிஸ் நுழைவு',
  },
  lastMile: {
    surface: 'PAVED',
    km: 2.0,
    minutes: 12,
    note: {
      en: 'Paved road to dam office; short walk to viewpoint.',
      ta: 'அணை ஆபிஸ் வரை தாராளப்பட்ட சாலை; பார்வை புள்ளி வரை சிறு நடை.',
    },
  },
  sources: [
    {
      key: 'district-list',
      grade: 'A',
      kind: 'government',
      title: 'Coimbatore District — Places of Interest',
      url: 'https://coimbatore.nic.in/places-of-interest/',
      retrievedAt: '2026-12-06',
      notes: 'Lists Cholayar Dam, Valparai among tourist places.',
    },
    {
      key: 'valparai-municipality',
      grade: 'A',
      kind: 'government',
      title: 'Valparai Municipality — Places of Interest',
      url: 'https://www.tnurbantree.tn.gov.in/valparai/places-of-interest/',
      retrievedAt: '2026-12-06',
      notes: 'Details Sholayar Dam as second largest rock dam in Asia, access info.',
    },
  ],
  claims: [
    {
      section: 'documented',
      en: 'District lists Cholayar Dam in Valparai as a tourist place.',
      ta: 'மாவட்டம் வல்பாரையில் சோலையார் அணையை ஒரு சுற்றுலா இடமாக பட்டியலிடுகிறது.',
      sourceKey: 'district-list',
      isFolklore: false,
    },
    {
      section: 'lore',
      en: 'Valparai Municipality states Sholayar Dam is the second largest rock dam in Asia (~20 km length).',
      ta: 'வல்பாரை மாநகராட்சி சோலையார் அணை ஆசியாவில் இரண்டாவது பெரிய கல்வேவு அணை (~20 கி.மீ நீளம்) என்று கூறுகிறது.',
      sourceKey: 'valparai-municipality',
      isFolklore: false,
    },
    {
      section: 'access',
      en: 'Permission required at dam office; best visited December–January.',
      ta: 'அணை ஆபிஸில் அனுமதி தேவை; டிசம்பர்–ஜனவரி சிறந்த நேரம்.',
      sourceKey: 'valparai-municipality',
      isFolklore: false,
    },
  ],
  images: [
    {
      url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Sholayar_Dam.jpg/1280px-Sholayar_Dam.jpg',
      width: 1280,
      height: 960,
      license: 'CC BY-SA 4.0',
      attribution: 'Wikimedia Commons',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sholayar_Dam.jpg',
    },
  ],
  confidence: 'SOURCED',
  narrativeScore: 0.63,
  obscurityScore: 0.58,
  risingScore: 0.32,
  publishSiteCoordinates: true,
  authoredBy: 'human:content-team',
  reviewedBy: 'human:editorial-team',
  tamilReviewedBy: 'human:tamil-editorial',
  lastVerifiedAt: '2026-12-06',
});