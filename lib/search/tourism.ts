import { assessTourismContent } from '@/lib/social/tourism';

const TOURISM_GOOGLE_TYPES = new Set([
  'tourist_attraction',
  'natural_feature',
  'park',
  'national_park',
  'state_park',
  'hiking_area',
  'campground',
  'picnic_ground',
  'botanical_garden',
  'zoo',
  'aquarium',
  'wildlife_park',
  'wildlife_refuge',
  'museum',
  'art_gallery',
  'historical_landmark',
  'monument',
  'cultural_landmark',
  'hindu_temple',
  'church',
  'mosque',
  'place_of_worship',
  'amusement_park',
  'water_park',
  'scenic_spot',
  'observation_deck',
  'marina',
  'farm',
  'garden',
  'cultural_center',
  'visitor_center',
]);

const NON_TOURISM_GOOGLE_TYPES = new Set([
  'hospital',
  'doctor',
  'dentist',
  'pharmacy',
  'bank',
  'atm',
  'gas_station',
  'supermarket',
  'grocery_store',
  'convenience_store',
  'school',
  'primary_school',
  'secondary_school',
  'university',
  'car_repair',
  'car_dealer',
  'car_wash',
  'lawyer',
  'real_estate_agency',
  'insurance_agency',
  'accounting',
  'plumber',
  'electrician',
  'beauty_salon',
  'hair_care',
  'laundry',
  'storage',
  'moving_company',
  'hardware_store',
  'post_office',
  'local_government_office',
  'courthouse',
  'police',
  'fire_station',
  'cemetery',
  'funeral_home',
]);

export const TOURISM_HINT_RE =
  /\b(falls|waterfall|waterfalls|dam|reservoir|lake|river|stream|temple|kovil|koil|ashram|church|mosque|shrine|fort|palace|museum|park|sanctuary|forest|hill|hills|mountain|peak|viewpoint|view\s*point|ghat|ghats|valley|estate|garden|zoo|heritage|monument|memorial|cave|caves|trek|trekking|hike|hiking|trail|safari|camp|camping|boating|picnic|tourist|tourism|sightseeing|attraction|trip|travel|getaway|ruin|ruins|aruv[iu]?|malai)\b|அருவி|நீர்வீழ்ச்சி|கோயில்|கோவில்|மலை|காடு|அணை|ஏரி|பூங்கா|சரணாலயம்|அருங்காட்சியகம்|சுற்றுலா/i;

const NON_TOURISM_QUERY_RE =
  /\b(hospital|clinic|pharmacy|medical|doctor|dentist|ambulance|blood\s*bank|bank|atm|loan|mortgage|insurance|tax|gst|lawyer|advocate|court|police|fire\s*station|plumber|electrician|carpenter|mechanic|garage|tyre|tire|puncture|petrol|diesel|fuel|gas\s*station|ev\s*charging|supermarket|grocery|kirana|hardware|cement|steel|real\s*estate|property|rent|pg|hostel|flat|apartment|job|jobs|vacancy|hiring|salary|interview|school|college|tuition|coaching|exam|syllabus|salon|barber|laundry|dry\s*clean|courier|parcel|passport|aadhaar|pan\s*card|ration|mobile\s*repair|laptop\s*repair|service\s*center|showroom)\b/i;

export function isTourismQuery(rawQuery: string): { allowed: boolean; tourismTermsPresent: boolean } {
  const trimmed = rawQuery.trim();
  if (!trimmed) return { allowed: true, tourismTermsPresent: false };
  const tourismTermsPresent = TOURISM_HINT_RE.test(trimmed);
  if (NON_TOURISM_QUERY_RE.test(trimmed) && !tourismTermsPresent) {
    return { allowed: false, tourismTermsPresent: false };
  }
  return { allowed: true, tourismTermsPresent };
}

export function isTourismGooglePlace(place: { types?: string[]; name?: string }): boolean {
  const types = place.types ?? [];
  const name = place.name ?? '';
  const hasTourismType = types.some((t) => TOURISM_GOOGLE_TYPES.has(t));
  if (hasTourismType) return true;
  const hasNonTourismType = types.some((t) => NON_TOURISM_GOOGLE_TYPES.has(t));
  if (hasNonTourismType) return false;
  return TOURISM_HINT_RE.test(name);
}

export function isTourismVideoTitle(text: string): boolean {
  return assessTourismContent(text).tourism;
}
