// Live Google Places data for a listing. Server-side only; the key never reaches the browser.
// Google's terms allow storing only the Place ID, so nothing returned here is saved, cached or
// written to disk. Every call goes to Google on each page view, and the page shows Google's credit.
import { placesKey } from "@/lib/places";

const BASE = process.env.PLACES_API_BASE || "https://places.googleapis.com/v1";
// A soft daily limit per server instance, so a crawler cannot run up the Google bill.
const DAILY_CAP = Number(process.env.PLACES_LIVE_DAILY_CAP || 600);

export type LivePlace = {
  address?: string;
  phone?: string;
  website?: string;
  hours?: string[];
  mapsUrl?: string;
  photo?: { url: string; authors: { name: string; url?: string }[] };
};

let day = "";
let used = 0;
const underCap = () => {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = 0; }
  if (used >= DAILY_CAP) return false;
  used += 1;
  return true;
};

export async function getLivePlace(placeId: string): Promise<LivePlace | null> {
  const key = placesKey();
  if (!key || !/^[A-Za-z0-9_-]{10,200}$/.test(placeId) || !underCap()) return null;
  try {
    const res = await fetch(`${BASE}/places/${placeId}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
      headers: {
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "formattedAddress,nationalPhoneNumber,websiteUri,regularOpeningHours.weekdayDescriptions,googleMapsUri,photos",
      },
    });
    if (!res.ok) { console.warn("live place: details failed", res.status); return null; }
    const p = await res.json();
    const out: LivePlace = {
      address: p.formattedAddress || undefined,
      phone: p.nationalPhoneNumber || undefined,
      website: p.websiteUri || undefined,
      hours: p.regularOpeningHours?.weekdayDescriptions?.length ? p.regularOpeningHours.weekdayDescriptions : undefined,
      mapsUrl: p.googleMapsUri || undefined,
    };
    const photo = p.photos?.[0];
    if (photo?.name) {
      const m = await fetch(`${BASE}/${photo.name}/media?maxWidthPx=1200&skipHttpRedirect=true`, {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
        headers: { "X-Goog-Api-Key": key },
      });
      if (m.ok) {
        const j = await m.json();
        if (j.photoUri) {
          out.photo = {
            url: j.photoUri as string,
            authors: (photo.authorAttributions ?? []).map((a: any) => ({ name: String(a.displayName ?? ""), url: a.uri ? String(a.uri) : undefined })),
          };
        }
      } else {
        console.warn("live place: photo failed", m.status);
      }
    }
    return out;
  } catch (e) {
    console.warn("live place: error", e instanceof Error ? e.message : e);
    return null;
  }
}
