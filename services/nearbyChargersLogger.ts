import { db } from '@/firebase/firebaseConfig';
import { collection, addDoc, serverTimestamp, query, where, getDocs, deleteDoc, doc } from 'firebase/firestore';

export async function logNearbyCharger({
  user_id,
  station_id,
  station_name,
  address,
  city,
  state,
  country = "USA",   
  connector_type,
  latitude,
  longitude,
  network,
  num_chargers,
}: {
  user_id: string;
  station_id: string;
  station_name: string;
  address: string;
  city: string;
  state: string;
  country?: string;
  connector_type: string;
  latitude: number;
  longitude: number;
  network: string;
  num_chargers: number;
}) {
  try {
    await addDoc(collection(db, 'nearby_chargers'), {
      user_id,
      station_id,
      station_name,
      address,
      city,
      state,
      country,
      connector_type,
      latitude,
      longitude,
      network,
      num_chargers,
      created_at: serverTimestamp()
    });
    console.log('✅ Logged nearby charger:', { station_id, user_id });
  } catch (err) {
    console.error('❌ Failed to log nearby charger:', err);
  }
}


export async function clearNearbyChargersCache(user_id: string) {
  try {
    const collRef = collection(db, 'nearby_chargers');
    const q = query(collRef, where('user_id', '==', user_id));
    const snapshot = await getDocs(q);
    const deletes = snapshot.docs.map(d => deleteDoc(doc(db, 'nearby_chargers', d.id)));
    await Promise.all(deletes);
    console.log(`✅ Cleared ${deletes.length} nearby charger records for user ${user_id}`);
  } catch (err) {
    return console.log('❌ Failed to clear nearby chargers cache:', err);
  }
}
