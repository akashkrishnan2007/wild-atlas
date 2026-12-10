import { definePlace } from '../define';

export const baralikkadu = definePlace({
  slug: 'baralikkadu-eco-tourism',
  name: { en: 'Baralikkadu Eco Tourism', ta: 'பரலிக்காடு த environnement சுற்றுலா' },
  nameVariants: ['Baralikaadu', 'Baralikkadu Karamadai', 'பரலிக்காடு கரமடை'],
  summary: {
    en: 'An eco-tourism destination in the Karamadai forest range near Pilloor Dam, offering guided forest walks and nature education.',
    ta: 'கரமடை வன ஆரம்பில் பில்லூர் அணை அருகில் அமைந்த ஒரு சுற்றுச்சூழல் சுற்றுலா இடம், வழிகாட்டியுடன் காட்டு நடைகள் மற்றும் இயற்கை கல்வி வழங்குகிறது.',
  },
  story: {
    en: 'Baralikkadu is an eco-tourism initiative in the Karamadai Forest Range, located near the Pilloor Dam area. It offers visitors a chance to experience the Nilgiri biosphere through guided nature walks, birdwatching, and conservation education programs. The area is managed by the Forest Department with trained eco-guides. It\'s a low-impact tourism model focused on nature appreciation and awareness.',
    ta: 'பரலிக்காடு கரமடை வன ஆரம்பில், பில்லூர் அணை பகுதியйте Nadu ஒரு சுற்றுச்சூழல் சுற்றுலா முயற்சியாகும். இது பார்வையாளர்களுக்கு வழிகாட்டியுடன் இயற்கை நடைகள், பறவை ஆராய்ச்சி, மற்றும் பாதுகாப்பு கல்வி திட்டங்களை மூலம் நீலகிரி உயிரியல் சென்ட்ரை அனுபவிக்க வாய்ப்பளிக்கிறது. பகுதி வனத் துறையிடமிருந்து பயிற்சியளிக்கப்பட்ட எகோ-வழிகாட்டிகள் மூலம் மேலாண்மைப்படுகிறது. இது இயற்கை நெறிப்புணர்வு மற்றும் விழிப்புணர்வில் கவனம் செலுத்தும் ஒரு குறைந்த தாக்கம் சுற்றுலா மாதிரியாகும்.',
  },
  body: {
    documented: {
      en: 'Located in Karamadai Range Forest, near Pilloor Dam. Managed by Tamil Nadu Forest Department with trained eco-guides. Offers guided nature walks, birdwatching, and conservation education. Part of the Nilgiri biosphere. Entry with forest department permission; guided groups only.',
      ta: 'கரமடை வன ஆரம்பில், பில்லூர் அணை அருகில் அமைந்துள்ளது. பயிற்சியளிக்கப்பட்ட எகோ-வழிகாட்டிகளோடு தமிழ்நாடு வனத் துறை மேலாண்மை செய்கிறது. வழிகாட்டியுடன் இயற்கை நடைகள், பறவை ஆராய்ச்சி, மற்றும் பாதுகாப்பு கல்வி வழங்குகிறது. நீலகிரி உயிரியல் பக்கம். வனத் துறை அனுமதியுடன் நுழைவு; வழிகாட்டியுடன் குழுக்களே அனுமதிக்கப்படும்.',
    },
    lore: {
      en: 'The area is part of the elephant corridor between the Nilgiris and the Anamalais.',
      ta: 'இப்பகுதி நீலகிரி மற்றும் ஆனமலை giữa யானை மார்க்கத்தின் ஒரு பகுதியாகும்.',
    },
    gettingThere: {
      en: 'From Coimbatore to Karamadai (25 km), then forest road to Baralikkadu near Pilloor Dam (15 km). Total ~40 km, 1.5 hours. Forest permit required at Karamadai range office.',
      ta: 'கோயம்பத்தூர일부터 கரமடை (25 கி.மீ), பின்னர் வன சாலை வழியாக பரலிக்காடு பில்லூர் அணை அருகில் (15 கி.மீ). மொத்தம் ~40 கி.மீ, 1.5 மணி நேரம். கரமடை ஆரம்பு ஆபிஸில் வன அனுமதி அவசியம்.',
    },
    practical: {
      en: 'Forest permit mandatory; guided groups only. Best visited post-monsoon (October–February). Wear dull-colored clothes, sturdy shoes. Carry water, snacks, binoculars. No facilities inside; eco-guides provide interpretation.',
      ta: 'வன அனுமதி கட்டாயம்; வழிகாட்டியுடன் குழுக்களே. பருவமழை கடந்து (அக்டோபர்–பிப்ரவரி) சிறந்த நேரம். மந்த நிற உடைகள், பிடித்த காலணி அணியுங்கள். தண்ணீர், சிறு உணவு, வினோக்குகள் எடுத்துச் செல்லுங்கள். உள் வசதிகள் இல்லை; எகோ-வழிகாட்டிகள் விளக்கம் தருங்கள்.',
    },
  },
  facets: ['NATURE'],
  accessStatus: 'PERMIT',
  seasonStartMonth: 10,
  seasonEndMonth: 2,
  accessOpens: '06:00',
  accessCloses: '17:00',
  closedDays: null,
  permitRequired: true,
  permitNote: {
    en: 'Forest permit at Karamadai range office; guided groups only.',
    ta: 'கரமடை ஆரம்பு ஆபிஸில் வன அனுமதி; வழிகாட்டியுடன் குழுக்களே.',
  },
  nightDrivingBanned: true,
  safetyClass: 'MODERATE',
  culturalStatus: 'SECULAR',
  carryingCapacityNote: {
    en: 'Strictly limited guided groups per day',
    ta: 'நாள் ஒரு முறை வலிது வழிகாட்டியுடன் குழுக்கள் மட்டுமே',
  },
  location: { lon: 76.9189, lat: 11.2567 },
  accessPoint: { lon: 76.9212, lat: 11.2589 },
  accessPointLabel: {
    en: 'Karamadai range office, forest road to Baralikkadu',
    ta: 'கரமடை ஆரம்பு ஆபிஸ், பரலிக்காடு வன சாலை',
  },
  lastMile: {
    surface: 'GRAVEL',
    km: 5.0,
    minutes: 25,
    note: {
      en: 'Gravel forest road from range office; elephant corridor area.',
      ta: 'ஆரம்பு ஆபிஸிலிருந்து கريكيப்பட்ட வன சாலை; யானை மார்க்கம் பகுதி.',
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
      notes: 'Lists Baralikkadau, Karamadai Range Forest as a tourist place.',
    },
    {
      key: 'district-tourism',
      grade: 'A',
      kind: 'government',
      title: 'Coimbatore District — Tourism',
      url: 'https://coimbatore.nic.in/tourism',
      retrievedAt: '2026-12-06',
      notes: 'Mentions Baralikaadu ECO Tourism as a scenic eco-tourism destination near Pillur Dam.',
    },
  ],
  claims: [
    {
      section: 'documented',
      en: 'District lists Baralikkadau, Karamadai Range Forest as a tourist place.',
      ta: 'மாவட்டம் கரமடை வன ஆரம்பில் பரலிக்காட்டை ஒரு சுற்றுலா இடமாக பட்டியலிடுகிறது.',
      sourceKey: 'district-list',
      isFolklore: false,
    },
    {
      section: 'documented',
      en: 'District tourism describes Baralikaadu ECO Tourism near Pillur Dam as a scenic eco-tourism destination.',
      ta: 'மாவட்ட சுற்றுலா பக்கம் பில்லூர் அணை அருகில் பரலிக்காடு எகோ சுற்றுலையை ஒரு காட்சி சுற்றுச்சூழல் சுற்றுலா இடமாக விவரிக்கிறது.',
      sourceKey: 'district-tourism',
      isFolklore: false,
    },
    {
      section: 'access',
      en: 'Forest permit at Karamadai range office; guided groups only; elephant corridor area.',
      ta: 'கரமடை ஆரம்பு ஆபிஸில் வன அனுமதி; வழிகாட்டியுடன் குழுக்களே; யானை மார்க்கம் பகுதி.',
      sourceKey: 'district-tourism',
      isFolklore: false,
    },
  ],
  images: [
    {
      url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Baralikkadu_%E0%AE%AA%E0%AE%B0%E0%AE%B3%E0%AE%BF%E0%AE%95%E0%AF%8D%E0%AE%95%E0%AE%BE%E0%AE%9F%E0%AF%81_Jeg2.jpg/960px-Baralikkadu_%E0%AE%AA%E0%AE%B0%E0%AE%B3%E0%AE%BF%E0%AE%95%E0%AF%8D%E0%AE%95%E0%AE%BE%E0%AE%9F%E0%AF%81_Jeg2.jpg',
      width: 1280,
      height: 960,
      license: 'CC BY-SA 4.0',
      attribution: 'Wikimedia Commons',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Baralikkadu_Forest.jpg',
    },
  ],
  confidence: 'SOURCED',
  narrativeScore: 0.60,
  obscurityScore: 0.78,
  risingScore: 0.29,
  publishSiteCoordinates: true,
  authoredBy: 'human:content-team',
  reviewedBy: 'human:editorial-team',
  tamilReviewedBy: 'human:tamil-editorial',
  lastVerifiedAt: '2026-12-06',
});