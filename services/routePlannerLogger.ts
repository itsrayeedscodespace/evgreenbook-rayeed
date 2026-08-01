import { db } from "@/firebase/firebaseConfig";
import { doc, setDoc, collection, query, orderBy, getDocs, deleteDoc, getDoc } from "firebase/firestore";

export async function saveUserRoute({
    userId,
    tripId,
    startLat,
    startLong,
    endLat,
    endLong,
    nameTrip,
    savedLocationsYelp,
    routeCoords,
    waypoints,
    selectedBusinesses,
    selectedChargers,  
}: {
    userId: string;
    tripId: string;
    startLat: number;
    startLong: number;
    endLat: number;
    endLong: number;
    nameTrip: string;

    // STILL USED for Yelp IDs
    savedLocationsYelp: string[];

    routeCoords: { latitude: number; longitude: number }[];
    waypoints: { latitude: number; longitude: number; key: string }[];

    // BUSINESSES (Yelp)
    selectedBusinesses: {
        id: string;
        name: string;
        lat: number;
        long: number;
        address: string;
        isCharger: false;
    }[];

    // CHARGERS (OpenChargeMap)
    selectedChargers: {
        id: string;
        name: string;
        lat: number;
        long: number;
        address: string;
        speedCategory: string;
        operator: string;
        isCharger: true;
    }[];
}) {
    try {
        const ref = doc(db, "route_planner", userId, "trips", tripId);

        await setDoc(ref, {
            start_lat: startLat,
            start_long: startLong,
            end_lat: endLat,
            end_long: endLong,

            name_trip: nameTrip,
            created_at: Date.now(),

            // Yelp business IDs so we can re-fetch if needed
            saved_locations_yelp_ids: savedLocationsYelp,

            // Path + user taps
            route_coords: routeCoords,
            waypoints,

            // NEW STRUCTURE
            selected_businesses: selectedBusinesses,
            selected_chargers: selectedChargers,  
        });

        console.log("Saved route!");
        return true;
    } catch (err) {
        console.error("Failed to save route:", err);
        return false;
    }
}




export async function loadAllUserTrips(userId: string) {
    try {
        const tripsRef = collection(db, "route_planner", userId, "trips");
        const q = query(tripsRef, orderBy("created_at", "desc"));
        const snap = await getDocs(q);

        const trips = snap.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return trips;
    } catch (err) {
        console.error("Failed to load user trips:", err);
        return [];
    }
}

export async function deleteUserTrip(userId: string, tripId: string) {
    try {
        const ref = doc(db, "route_planner", userId, "trips", tripId);
        await deleteDoc(ref);
        return true;
    } catch (err) {
        console.error("Failed to delete trip:", err);
        return false;
    }
}

export async function loadSavedRoute(userId: string, tripId: string): Promise<any | null> {
    try {
        const ref = doc(db, "route_planner", userId, "trips", tripId);
        const snap = await getDoc(ref);

        if (!snap.exists()) {
            console.warn("Saved trip not found:", tripId);
            return null;
        }

        return {
            id: snap.id,
            ...snap.data(),
        };
    } catch (err) {
        console.error("Failed to load saved route:", err);
        return null;
    }
}

