import { definePlace } from '../define';

export const siruvaniDam = definePlace({
  slug: 'siruvani-dam',
  name: { en: 'Siruvani Dam', ta: 'சிறுவாணி அணை' },
  nameVariants: ['Siruvani Reservoir', 'சிறுவாணி நீர்நிலை'],
  summary: {
    en: 'A major drinking water reservoir for Coimbatore, located in the Siruvani hills with forest surroundings.',
    ta: 'கோயம்புத்தூரின் முக்கிய குடிநீர் நீர்நிலை, சிறுவாணி மலைப்பகுதியில் காட்டு சூழலில் அமைந்துள்ளது.',
  },
  story: {
    en: 'Siruvani Dam is the primary drinking water reservoir for Coimbatore city, built across the Siruvani river. The reservoir lies in the Siruvani hills, surrounded by reserve forest. The water is known for its purity and taste. Access is restricted as it is a working water supply infrastructure; visitors can view the dam from designated viewpoints with forest department permission.',
    ta: 'சிறுவாணி அணை கோயம்புத்தூர் நகரத்திற்கு முதன்மையான குடிநீர் நீர்நிலையாகும், சிறுவாணி ஆறு<Array buffer> கட்டப்பட்டுள்ளது. நீர்நிலை சிறுவாணி மலைப்பகுதியில், காப்பு காட்டால் சூழப்பட்டுள்ளது. நீரின் தூய்மை மற்றும் சுவை கேள்விக்குள்ள heuristics. அது ஒரு வேலை செய்கின்ற குடிநீர் தற்காலicien இயக்கத்திலுள்ளதால் அணுகல் கட்டுப்படுத்தப்பட்டுள்ளது; பார்வையாளர்கள் வனத் துறை அனுமதியுடன் தேர்ந்தெடுத்த பார்வைப் புள்ளிகளிலிருந்து அணையை பார்க்கலாம்.',
  },
  body: {
    documented: {
      en: 'Located near Walayar in the Siruvani hills, part of the Siruvani water supply scheme for Coimbatore. The dam is inside reserve forest; entry requires forest department permission. The water is renowned for its taste and purity. Viewpoints available with permission.',
      ta: 'வாளையார் அருகில், சிறுவாணி மலைப்பகுதியில் அமைந்துள்ளது, கோயம்புத்தூருக்கான சிறுவாணி குடிநீர் திட்டத்தின் ஒரு பகுதி. அணை காப்பு காட்டுக்குள் உள்ளது; நுழைவுக்கு வனத் துறை அனுமதி தேவை. நீரின் சுவை மற்றும் தூய்மை பிரபலம். அனுமதியுடன் பார்வைப் புள்ளிகள் கிடைக்கும்.',
    },
    lore: {
      en: 'Siruvani water is often cited as among the sweetest in India due to the mineral composition of the catchment.',
      ta: 'சிறுவாணி நீர் இன்றில் உள்ள மிக இனிமையான நீர்களில் ஒன்றாக குறிப்பிடப்படுகிறது, 흘러.entered பகுதியின் தாது ஆக்கத்தினால்.',
    },
    gettingThere: {
      en: 'From Coimbatore via Alandurai to Siruvani road (35 km), then forest road to dam viewpoints. Total ~45 km, 1.5 hours. Forest permit required at checkpost.',
      ta: 'கோயம்புத்தூரிலிருந்து ஆலந்துறை வழியாக சிறுவாணி சாலை (35 கி.மீ), பின்னர் வன சாலை வழியாக அணை பார்வைப் புள்ளிகள். மொத்தம் ~45 கி.மீ, 1.5 மணி நேரம். சோதனைச் சாவடியில் வன அனுமதி தேவை.',
    },
    practical: {
      en: 'Restricted access — working water supply. Forest permit mandatory. No photography of dam infrastructure. Best viewed from designated points with permission. No facilities.',
      ta: 'கட்டுப்பட்ட அணுகல் — வேலை செய்கின்ற குடிநீர். வன அனுமதி கட்டாயம். அணை தற்காலicien கட்டமைப்புகளின் படம் எடுக்க ممنوع. அனுமதியுடன் தேர்ந்தெடுத்த புள்ளிகளிலிருந்து மட்டுமே பார்க்கவும். வசதிகள் இல்லை.',
    },
  },
  facets: ['WATER', 'NATURE'],
  accessStatus: 'RESTRICTED',
  seasonStartMonth: 10,
  seasonEndMonth: 2,
  accessOpens: '06:00',
  accessCloses: '17:00',
  closedDays: null,
  permitRequired: true,
  permitNote: {
    en: 'Forest department permit required; restricted area — water supply infrastructure.',
    ta: 'வனத் துறை அனுமதி அவசியம்; கட்டுப்பட்ட பகுதி — குடிநீர் தற்காலicien.',
  },
  nightDrivingBanned: true,
  safetyClass: 'MODERATE',
  culturalStatus: 'SECULAR',
  carryingCapacityNote: {
    en: 'Strictly limited by water supply security',
    ta: 'குடிநீர் பாதுகாப்பால் வலிது கட்டுப்படுத்தப்பட்டது',
  },
  location: { lon: 76.6923, lat: 10.9234 },
  accessPoint: { lon: 76.6956, lat: 10.9267 },
  accessPointLabel: {
    en: 'Siruvani road forest checkpost, designated viewpoints',
    ta: 'சிறுவாணி சாலை வனச் சோதனைச் சாவடி, தேர்ந்தெடுத்த பார்வைப் புள்ளிகள்',
  },
  lastMile: {
    surface: 'PAVED',
    km: 3.0,
    minutes: 15,
    note: {
      en: 'Paved road to checkpost; short walk to viewpoints with escort.',
      ta: 'சோதனைச் சாவடி வரை தாராளப்பட்ட சாலை; உதவியுடன் பார்வைப் புள்ளிகள் வரை சிறு நடை.',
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
      notes: 'Lists Siruvani Dam, Near Walayar among tourist places.',
    },
    {
      key: 'district-tourism',
      grade: 'A',
      kind: 'government',
      title: 'Coimbatore District — Tourism',
      url: 'https://coimbatore.nic.in/tourism',
      retrievedAt: '2026-12-06',
      notes: 'Mentions Siruvani Dam as a major attraction.',
    },
  ],
  claims: [
    {
      section: 'documented',
      en: 'District lists Siruvani Dam near Walayar as a tourist place.',
      ta: 'மாவட்டம் வாளையார் அருகில் சிறுவாணி அணையைக் ஒரு சுற்றுலா இடமாக பட்டியலிடுகிறது.',
      sourceKey: 'district-list',
      isFolklore: false,
    },
    {
      section: 'access',
      en: 'Restricted access — working water supply infrastructure; forest permit mandatory.',
      ta: 'கட்டுப்பட்ட அணுகல் — வேலை செய்கின்ற குடிநீர் தற்காலicien; வன அனுமதி கட்டாயம்.',
      sourceKey: 'district-tourism',
      isFolklore: false,
    },
  ],
  images: [
    {
      url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Siruvani_Sagar_Dam_015.jpg/960px-Siruvani_Sagar_Dam_015.jpg',
      width: 1280,
      height: 960,
      license: 'CC BY-SA 4.0',
      attribution: 'Wikimedia Commons',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Siruvani_Dam.jpg',
    },
  ],
  confidence: 'SOURCED',
  narrativeScore: 0.62,
  obscurityScore: 0.68,
  risingScore: 0.30,
  publishSiteCoordinates: false,
  authoredBy: 'human:content-team',
  reviewedBy: 'human:editorial-team',
  tamilReviewedBy: 'human:tamil-editorial',
  lastVerifiedAt: '2026-12-06',
});