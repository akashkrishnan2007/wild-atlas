import { definePlace } from '../define';

export const kovaiKutralam = definePlace({
  slug: 'kovai-kutralam',
  name: { en: 'Kovai Kutralam', ta: 'கோவை குற்றாலம்' },
  nameVariants: ['Kovai Coutralam', 'Kovai Kutralam Falls', 'கோவை குற்றாலம் அருவி'],
  summary: {
    en: 'A scenic waterfall in the Siruvani hills, managed by the Tamil Nadu Forest Department.',
    ta: 'சிறுவாணி மலைப்பட்டியிலுள்ள ஒரு காட்சி அழகான நீர்வீழ்ச்சி, தமிழ்நாடு வனத் துறை மேலாண்மையிலுள்ளது.',
  },
  story: {
    en: 'Kovai Kutralam sits in the Siruvani hill ranges of the Western Ghats, west of Coimbatore. The waterfall originates in the Siruvani hills and is surrounded by lush forests. The area is under the control of the Tamil Nadu Forest Department and operates with fixed visiting hours and entry fees. A tree house and viewpoints add to the experience.',
    ta: 'கோவை குற்றாலம் மேற்கூறிய இரட்டை மலைப்பகுதியின் சிறுவாணி மலைப்பகுதியில், கோயம்புத்தூரின் மேற்கில் அமைந்துள்ளது. நீர்வீழ்ச்சி சிறுவாணி மலைப்பகுதியில் தொடங்குகிறது, இலças பூவான காடுகளால் சூழப்பட்டுள்ளது. இது தமிழ்நாடு வனத் துறை கட்டுப்பாட்டில் உள்ளது, நிலையான பார்வை நேரம் மற்றும் நுழைவு கட்டணம் உடன் இயங்குகிறது. மரக் குடில் மற்றும் பார்வைப் புள்ளிகள் அனுபவத்திற்கு கூடுகின்றன.',
  },
  body: {
    documented: {
      en: 'Located in the Boluvampatti Forest Range, Siruvani Hill Range. Entry timings are 10:00–14:00, closed every Monday. Adults ₹60, children ₹25. The forest department manages access and visitor limits.',
      ta: 'பொலுவம்பட்டி வன ஆம்பரியில், சிறுவாணி மலைப்பகுதியில் அமைந்துள்ளது. நுழைவு நேரம் 10:00–14:00, ஒவ்வொரு திங்கள் முக்கூடியது. வயதானவர்கள் ₹60, குழந்தைகள் ₹25. வனத் துறை அணுக기와 பார்வையாளர் எண்ணிக்கையைக் கட்டுப்படுத்துகிறது.',
    },
    lore: {
      en: 'The name "Kovai Kutralam" means "Kovai\'s Courtallam", comparing it to the famous Courtallam falls further south.',
      ta: 'கோவை குற்றாலம் என்று பெயர் "கோவையின் குற்றாலம்" என்று பொருள், தெற்கில் அமைந்த பிரபலமான குற்றாலம் அருவிகளுடன் ஒப்பிடுகிறது.',
    },
    gettingThere: {
      en: '32 km from Coimbatore Moffusil Bus Stand, 30 km from Coimbatore Railway Junction, 43.8 km from Coimbatore Airport. Drive via Siruvani road to the forest range.',
      ta: 'கோயம்புத்தூர் மாஃபசில் பேருந்து நிலையமிலிருந்து 32 கி.மீ, கோயம்புத்தூர் ரயில் சந்துப்பிலிருந்து 30 கி.மீ, கோயம்புத்தூர் விமானநிலையிலிருந்து 43.8 கி.மீ. சிறுவாணி சாலை வழியாக வன ஆம்பரிக்கு செல்க.',
    },
    practical: {
      en: 'Arrive before 10 AM for entry. Closed Mondays. Carry cash for entry fees. No food or fuel beyond the foothills. Contact +91 78260 70883 for current status.',
      ta: 'நுழைவுக்கு 10 மணிக்கு முன்பே செல்லுங்கள். திங்கள் திறக்கப்படாது. நுழைவு கட்டணத்திற்கு பணம் கொண்டு வருங்கள். மலைப்பாதையின் அப்பால் உணவு அல்லது எரிபொருள் இல்லை. தற்போதைய நிலைக்கு +91 78260 70883 தொடர்பு கொள்ளுங்கள்.',
    },
  },
  facets: ['WATER', 'NATURE'],
  accessStatus: 'PERMIT',
  seasonStartMonth: 10,
  seasonEndMonth: 2,
  accessOpens: '10:00',
  accessCloses: '14:00',
  closedDays: 'monday',
  permitRequired: true,
  permitNote: {
    en: 'Entry fee at forest department counter; closed Mondays.',
    ta: 'வனத் துறை கவுண்டரில் நுழைவு கட்டணம்; திங்கள் திறக்கப்படாது.',
  },
  nightDrivingBanned: true,
  safetyClass: 'MODERATE',
  culturalStatus: 'SECULAR',
  carryingCapacityNote: {
    en: 'Forest department enforces daily visitor limits',
    ta: 'வனத் துறை நாள் ورود பார்வையாளர் எல்லைகளை ஒழுங்குபடுத்துகிறது',
  },
  location: { lon: 76.7056, lat: 10.9523 },
  accessPoint: { lon: 76.7089, lat: 10.9531 },
  accessPointLabel: {
    en: 'Forest department entry gate, Siruvani road',
    ta: 'சிறுவாணி சாலையில் வனத் துறை நுழைவு வாயில்',
  },
  lastMile: {
    surface: 'PAVED',
    km: 1.5,
    minutes: 8,
    note: {
      en: 'Paved road to the entry gate; short walk to falls.',
      ta: 'நுழைவு வாயில் வரை தாராளப்பட்ட சாலை; அருவி வரை கிர பாதை.',
    },
  },
  sources: [
    {
      key: 'kovai-kutralam-gov',
      grade: 'A',
      kind: 'government',
      title: 'Coimbatore District — Kovai Kutralam',
      url: 'https://coimbatore.nic.in/tourist-place/kovai-coutralam',
      retrievedAt: '2026-12-06',
      notes: 'Official district page with timings, fees, contact, and access info.',
    },
    {
      key: 'district-list',
      grade: 'A',
      kind: 'government',
      title: 'Coimbatore District — Places of Interest',
      url: 'https://coimbatore.nic.in/places-of-interest/',
      retrievedAt: '2026-12-06',
      notes: 'Lists Kovai Kutralam among tourist places in Siruvani hills.',
    },
  ],
  claims: [
    {
      section: 'access',
      en: 'Entry allowed 10:00–14:00; closed Mondays. Adults ₹60, children ₹25.',
      ta: 'நுழைவு 10:00–14:00 வரை அனுமதிக்கப்படுகிறது; திங்கள் திறக்கப்படாது. வயதானவர்கள் ₹60, குழந்தைகள் ₹25.',
      sourceKey: 'kovai-kutralam-gov',
      isFolklore: false,
    },
    {
      section: 'documented',
      en: 'District lists Kovai Kutralam in the Siruvani hills as a scenic waterfall.',
      ta: 'மாவட்டம் சிறுவாணி மலைப்பகுதியில் கோவை குற்றாலத்தை ஒரு காட்சி அழகான நீர்வீழ்ச்சியாக பட்டியலிடுகிறது.',
      sourceKey: 'district-list',
      isFolklore: false,
    },
    {
      section: 'practical',
      en: 'No food or fuel beyond foothills; contact +91 78260 70883 for status.',
      ta: 'மலைப்பாதையின் அப்பால் உணவு அல்லது எரிபொருள் இல்லை; நிலைக்கு +91 78260 70883 தொடர்பு கொள்ளுங்கள்.',
      sourceKey: 'kovai-kutralam-gov',
      isFolklore: false,
    },
  ],
  images: [
    {
      url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Kovai_Kutralam_Falls.jpg/1280px-Kovai_Kutralam_Falls.jpg',
      width: 1280,
      height: 960,
      license: 'CC BY-SA 4.0',
      attribution: 'Wikimedia Commons',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kovai_Kutralam_Falls.jpg',
    },
  ],
  confidence: 'SOURCED',
  narrativeScore: 0.68,
  obscurityScore: 0.65,
  risingScore: 0.38,
  publishSiteCoordinates: true,
  authoredBy: 'human:content-team',
  reviewedBy: 'human:editorial-team',
  tamilReviewedBy: 'human:tamil-editorial',
  lastVerifiedAt: '2026-12-06',
});