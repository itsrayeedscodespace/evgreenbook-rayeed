// eslint-disable-next-line @typescript-eslint/no-require-imports
const polyline: { decode(value: string): [number, number][] } = require("polyline");

export function decodePolyline(encoded: string) {
    return polyline.decode(encoded).map((p: [number, number]) => ({
        latitude: p[0],
        longitude: p[1],
    }));
}

function deg2rad(deg: number): number {
    return deg * (Math.PI / 180);
}

export function distanceMiles(
    lat1: number, lon1: number,
    lat2: number, lon2: number
): number {
    // Earth radius in km
    const R_km = 6371;
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) *
        Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const dist_km = R_km * c;
    const dist_miles = dist_km * 0.621371;
    return dist_miles;
}

export function sampleEveryNMiles(
    coords: { latitude: number; longitude: number }[],
    miles: number
): { latitude: number; longitude: number }[] {
    if (!coords || coords.length === 0) {
        return [];
    }

    const result = [coords[0]];
    let acc = 0;

    for (let i = 1; i < coords.length; i++) {
        const prev = coords[i - 1];
        const curr = coords[i];
        const seg = distanceMiles(prev.latitude, prev.longitude, curr.latitude, curr.longitude);
        acc += seg;

        if (acc >= miles) {
            result.push(curr);
            acc = 0;
        }
    }

    return result;
}
// Interpolate points between two coordinates
function interpolatePoint(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }, t: number) {
    return {
        latitude: a.latitude + (b.latitude - a.latitude) * t,
        longitude: a.longitude + (b.longitude - a.longitude) * t
    };
}

// Generate N evenly spaced points between each pair
export function densifyPolyline(coords: { latitude: number; longitude: number }[], segments = 20) {
    if (coords.length < 2) return coords;

    const out = [];
    for (let i = 0; i < coords.length - 1; i++) {
        const a = coords[i];
        const b = coords[i + 1];

        out.push(a); // always keep original

        for (let s = 1; s < segments; s++) {
            const t = s / segments;
            out.push(interpolatePoint(a, b, t));
        }
    }
    out.push(coords[coords.length - 1]);

    return out;
}
