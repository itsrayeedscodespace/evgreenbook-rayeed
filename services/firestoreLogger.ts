
import { db } from '@/firebase/firebaseConfig';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

export async function logUserLocation({
  user_id,
  city,
  state,
  country,
  device_type,
}: {
  user_id: string;
  city: string;
  state: string;
  country: string;
  device_type: string;
}) {
  try {
    await addDoc(collection(db, 'users', user_id, 'loginLocations'), {
      user_id,
      city,
      state,
      country,
      device_type,
      timestamp: serverTimestamp()
    });
    console.log('✅ Logged user location:', { user_id, city, state, country, device_type });
  } catch (err) {
    console.error('❌ Failed to log user location:', err);
  }
}
