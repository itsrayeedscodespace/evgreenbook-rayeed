import { calculateDistance } from '@/services/chargingStationService';
import { YelpBusiness } from '@/services/yelp';
import { db } from '@/firebase/firebaseConfig';
import { collection, getDocs } from 'firebase/firestore';

export type GreenbookMapBusiness = YelpBusiness & {
  source: 'greenbook';
  ownershipStatus: string;
};

const stringValue = (value: unknown) => typeof value === 'string' ? value.trim() : '';

export async function fetchNearbyGreenbookBusinesses(
  latitude: number,
  longitude: number,
  radiusMiles: number,
): Promise<GreenbookMapBusiness[]> {
  return fetchGreenbookBusinessesNearPoints([{ latitude, longitude }], radiusMiles);
}

export async function fetchGreenbookBusinessesNearPoints(
  points: { latitude: number; longitude: number }[],
  radiusMiles: number,
): Promise<GreenbookMapBusiness[]> {
  if (!points.length) return [];
  const snapshot = await getDocs(collection(db, 'businesses'));
  return snapshot.docs.flatMap((document) => {
    const data = document.data();
    if (data.latitude === '' || data.longitude === '' || data.latitude == null || data.longitude == null) return [];
    const businessLatitude = Number(data.latitude);
    const businessLongitude = Number(data.longitude);
    if (!Number.isFinite(businessLatitude) || !Number.isFinite(businessLongitude)) return [];
    if (businessLatitude < -90 || businessLatitude > 90 || businessLongitude < -180 || businessLongitude > 180) return [];
    if (Math.min(...points.map((point) => calculateDistance(
      point.latitude,
      point.longitude,
      businessLatitude,
      businessLongitude,
    ))) > radiusMiles) return [];
    const category = stringValue(data.category) || 'Uncategorized';
    return [{
      id: `greenbook_${document.id}`,
      name: stringValue(data.name) || 'Unnamed business',
      coordinates: { latitude: businessLatitude, longitude: businessLongitude },
      url: stringValue(data.website),
      is_closed: false,
      location: {
        address1: stringValue(data.address) || null,
        city: stringValue(data.city),
        state: stringValue(data.state),
        country: 'US',
      },
      categories: [{ alias: category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), title: category }],
      source: 'greenbook' as const,
      ownershipStatus: stringValue(data.ownership_status) || 'Not specified',
    }];
  }).sort((a, b) => {
    const nearest = (business: GreenbookMapBusiness) => Math.min(...points.map((point) => calculateDistance(
      point.latitude,
      point.longitude,
      business.coordinates.latitude,
      business.coordinates.longitude,
    )));
    return nearest(a) - nearest(b);
  });
}
