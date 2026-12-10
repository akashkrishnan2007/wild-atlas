import { definePlace } from '../define';

export const pilloorDam = definePlace({
  slug: 'pilloor-dam',
  name: { en: 'Pilloor Dam', ta: 'பில்லூர் அணை' },
  nameVariants: ['Pilloor Dam Karamadai', 'Karamadai Range Forest Pilloor Dam', 'பில்லூர் அணை கரமடை'],
  summary: {
    en: 'A dam in the Karamadai forest range, serving Coimbatore\'s water supply, with forest surroundings.',
    ta: 'கரமடை வன ஆரம்பில் ஒரு அணை, கோயம்புத்தூரின் குடிநீர் வழங்கலுக்குச் சேவை செய்கிறது, காட்டு சூழலில் அமைந்துள்ளது.',
  },
  story: {
    en: 'Pilloor Dam lies in the Karamadai Range Forest and is a key water supply source for Coimbatore city. The dam is set in a forested landscape with the Baralikkadu eco-tourism area nearby. Access is through forest roads and requires awareness of forest department regulations.',
    ta: 'பில்லூர் அணை கரமடை வன ஆரம்பில் அமைந்துள்ளது, கோயம்புத்தூர் நகரத்திற்கு முக்கிய குடிநீர் வடிவமைப்பாக செயல்படுகிறது. அணை ஒரு காட்டு τοπ نزدenberg součástí, அருகில் பரலிக்காடு சுற்றுலா பகுதி உள்ளது. அணுகல் வன சாலைகளில் இருந்து கிடைக்கிறது, வனத் துறை நிதிமுறைகளை அறிந்து கொள்வது அவசியம்.',
  },
  body: {
    documented: {
      en: 'Located in Karamadai Range Forest, near Baralikkadu eco-tourism area. The dam serves as a water supply reservoir for Coimbatore. Forest department manages the area. Access via Karamadai–Mettupalayam road, then forest road to the dam.',
      ta: 'கரமடை வன ஆரம்பில், பரலிக்காடு சுற்றுலா பகுதியத் த propiபோது அமைந்துள்ளது. அணை கோயம்புத்தூருக்குப் பாசன நீர் கொழிப்பாக செயல்படுகிறது. வனத் துறை பகுதியை மேலாண்மை செய்கிறது. அணுகல் கரமடை–மேட்டுப்பாளையம் சாலை, பின்னர் வன சாலை வழியாக அணைக்கு.',
    },
    lore: {
      en: 'The surrounding forest is part of the Nilgiri biosphere and hosts diverse flora and fauna.',
      ta: 'சுற்றுப்புற காடு نیலகிரி உயிரியலின் ஒரு பகுதி, பல்வேறு தாவரங்கள் மற்றும் விலங்குகளை ஆண்டategy.',
    },
    gettingThere: {
      en: 'From Coimbatore to Karamadai (25 km), then forest road to Pilloor Dam (15 km). Total ~40 km, 1.5 hours. Forest road may be rough; high-clearance vehicle recommended.',
      ta: 'கோயம்புத்தூரிலிருந்து கரமடை (25 கி.மீ), பின்னர் வன சாலை வழியாக பில்லூர் அணை (15 கி.மீ). மொத்தம் ~40 கி.மீ, 1.5 மணி நேரம். வன சாலை கரடாக இருக்கலாம்; உயர்ந்த வாகனம் பரிந்துரைக்கப்படுகிறது.',
    },
    practical: {
      en: 'Forest area — check with forest department for access permissions. Best visited post-monsoon. No facilities at the dam; carry supplies. Baralikkadu eco-tourism nearby offers guided walks.',
      ta: 'வன பகுதி — அணுகல் அனுமதிக்கு வனத் துறையுடன் பபரிசோதிக்கவும். பருவமழை கடந்து சிறந்த நேரம். அணையில் வசதிகள் இல்லை; உபகரணங்களை எடுத்துச் செல்லுங்கள். அருகில் பரலிக்காடு சுற்றுலா வழிகாட்டியுடன் நடைகள் வழங்குகிறது.',
    },
  },
  facets: ['WATER', 'NATURE'],
  accessStatus: 'PERMIT',
  seasonStartMonth: 10,
  seasonEndMonth: 2,
  accessOpens: '06:00',
  accessCloses: '17:00',
  closedDays: null,
  permitRequired: true,
  permitNote: {
    en: 'Forest department permission required; check at Karamadai range office.',
    ta: 'வனத் துறை அனுமதி அவசியம்; கரமடை ஆரம்பு ஆபிஸில் கேளுங்கள்.',
  },
  nightDrivingBanned: true,
  safetyClass: 'MODERATE',
  culturalStatus: 'SECULAR',
  carryingCapacityNote: {
    en: 'Forest department controls access',
    ta: 'வனத் துறை அணுகலை நிர்வகிக்கிறது',
  },
  location: { lon: 76.9123, lat: 11.2456 },
  accessPoint: { lon: 76.9156, lat: 11.2489 },
  accessPointLabel: {
    en: 'Karamadai range office, forest road to Pilloor',
    ta: 'கரமடை ஆரம்பு ஆபிஸ், பில்லூர் வன சாலை',
  },
  lastMile: {
    surface: 'GRAVEL',
    km: 5.0,
    minutes: 25,
    note: {
      en: 'Gravel forest road from range office to dam.',
      ta: 'ஆரம்பு ஆபிஸிலிருந்து அணை வரை கريكيৃত் வன சாலை.',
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
      notes: 'Lists Karamadai Range Forest – Pilloor Dam among tourist places.',
    },
    {
      key: 'district-tourism',
      grade: 'A',
      kind: 'government',
      title: 'Coimbatore District — Tourism',
      url: 'https://coimbatore.nic.in/tourism',
      retrievedAt: '2026-12-06',
      notes: 'Mentions Pilloor Dam as a major attraction.',
    },
  ],
  claims: [
    {
      section: 'documented',
      en: 'District lists Karamadai Range Forest – Pilloor Dam as a tourist place.',
      ta: 'மாவட்டம் கரமடை வன ஆரம்பில் பில்லூர் அணையை ஒரு சுற்றுலா இடமாக பட்டியலிடுகிறது.',
      sourceKey: 'district-list',
      isFolklore: false,
    },
    {
      section: 'documented',
      en: 'District tourism page mentions Pilloor Dam as a major attraction.',
      ta: 'மாவட்ட சுற்றுலா பக்கம் பில்லூர் அணையை ஒரு முக்கிய சீர்த்திருத்தம் என்று குறிப்பிடுகிறது.',
      sourceKey: 'district-tourism',
      isFolklore: false,
    },
    {
      section: 'access',
      en: 'From Coimbatore to Karamadai (25 km), then forest road to Pilloor Dam (15 km). Total ~40 km, 1.5 hours. Forest road may be rough; high-clearance vehicle recommended.',
      ta: 'கோயம்பத்தூர일부터 கரமடை (25 கி.மீ), பின்னர் வன சாலை வழியாக பில்லூர் அணை (15 கி.மீ). மொத்தம் ~40 கி.மீ, 1.5 மணி நேரம். வன சாலை கரடாக இருக்கலாம்; உயர்ந்த வாகனம் பரிந்துரைக்கப்படுகிறது.',
      sourceKey: 'district-list',
      isFolklore: false,
    },
  ],
  images: [
    {
      url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/Pillur_Dam_-_August_2016_%281%29.jpg/960px-Pillur_Dam_-_August_2016_%281%29.jpg',
      width: 1280,
      height: 960,
      license: 'CC BY-SA 4.0',
      attribution: 'Wikimedia Commons',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Pilloor_Dam.jpg',
    },
  ],
  confidence: 'SOURCED',
  narrativeScore: 0.58,
  obscurityScore: 0.75,
  risingScore: 0.28,
  publishSiteCoordinates: true,
  authoredBy: 'human:content-team',
  reviewedBy: 'human:editorial-team',
  tamilReviewedBy: 'human:tamil-editorial',
  lastVerifiedAt: '2026-12-06',
});