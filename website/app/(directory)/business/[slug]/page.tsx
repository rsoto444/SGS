import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Globe, MapPin, Phone, Mail } from "lucide-react";
import { site } from "@/lib/site.config";
import { listings, listingBySlug, categoryNames } from "@/lib/directory";
import LeadForm from "@/components/LeadForm";
import JsonLd from "@/components/JsonLd";
import { getLivePlace } from "@/lib/place-live";

// Listings with a Google Place ID pull their details live from Google on every view (never stored).
export const dynamic = "force-dynamic";
export const dynamicParams = false;
// Next requires at least one param when dynamicParams is off and there are no listings yet.
export const generateStaticParams = () => (listings.length ? listings.map((l) => ({ slug: l.slug })) : [{ slug: "_none" }]);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const l = listingBySlug(slug);
  if (!l) return {};
  const cat = categoryNames(l)[0]?.name ?? "Local business";
  const city = l.city ?? site.city;
  return {
    title: `${l.name} | ${cat} in ${city}, ${site.state}`,
    description: l.description?.slice(0, 155) ?? `${l.name} is listed under ${cat} in ${city}, Utah. See contact details.`,
    alternates: { canonical: `/business/${slug}` },
  };
}

export default async function BusinessPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = listingBySlug(slug);
  if (!l) notFound();
  const cats = categoryNames(l);
  const g = l.placeId ? await getLivePlace(l.placeId) : null;
  // Details we hold for the listing win; Google fills the gaps.
  const phone = l.phone ?? g?.phone;
  const website = l.website ?? g?.website;
  const address = l.address ?? g?.address;
  const hours = l.hours?.length ? l.hours : g?.hours;
  const mapsUrl = l.placeId
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.name)}&query_place_id=${l.placeId}`
    : address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.name} ${address}`)}` : null;

  const hasContact = Boolean(phone || website || mapsUrl || l.email || address);

  return (
    <div className="sl-wrap">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "LocalBusiness",
          name: l.name,
          url: `${site.url}/business/${l.slug}`,
          ...(l.description && { description: l.description }),
          ...(phone && { telephone: phone }),
          ...(website && { sameAs: [website] }),
          ...((address || l.city) && { address: { "@type": "PostalAddress", ...(address && { streetAddress: address }), addressLocality: l.city ?? site.city, addressRegion: site.state } }),
          ...(hours && { openingHours: hours }),
        }}
      />
      <nav className="sl-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> /{" "}
        {cats[0] ? <><Link href={`/category/${cats[0].slug}`}>{cats[0].name}</Link> / </> : null}
        {l.name}
      </nav>
      <div className="sl-page-head">
        <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {l.tier === "premium" && <span className="sl-badge dark">Featured</span>}
          {l.communityMember && <span className="sl-badge">Provo Community member</span>}
        </span>
        <h1 style={{ marginTop: 8 }}>{l.name}</h1>
        <div className="sl-meta" style={{ marginTop: 10 }}>
          {cats.map((c) => <Link key={c.slug} href={`/category/${c.slug}`}>{c.name}</Link>)}
          {l.city && <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><MapPin size={14} />{l.city}, {site.state}</span>}
        </div>
      </div>

      <div className="sl-layout">
        <div style={{ display: "grid", gap: 24 }}>
          {g?.photo && (
            <figure style={{ margin: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.photo.url} alt={`${l.name} (photo from Google Maps)`} style={{ width: "100%", maxHeight: 380, objectFit: "cover", borderRadius: "var(--radius-card)", display: "block" }} />
              {g.photo.authors.length > 0 && (
                <figcaption className="sl-meta" style={{ marginTop: 6 }}>
                  Photo: {g.photo.authors.map((a, i) => (
                    <span key={a.name + i}>{i > 0 && ", "}{a.url ? <a href={a.url} target="_blank" rel="noopener nofollow">{a.name}</a> : a.name}</span>
                  ))} (via Google Maps)
                </figcaption>
              )}
            </figure>
          )}
          {l.description && <section><h2 style={{ fontSize: 22, marginBottom: 8 }}>About</h2><p>{l.description}</p></section>}
          {l.services && l.services.length > 0 && (
            <section><h2 style={{ fontSize: 22, marginBottom: 8 }}>Services</h2>
              <ul style={{ margin: 0, paddingLeft: 20 }}>{l.services.map((s) => <li key={s}>{s}</li>)}</ul>
            </section>
          )}
          {hours && hours.length > 0 && (
            <section><h2 style={{ fontSize: 22, marginBottom: 8 }}>Hours</h2>
              <div className="sl-hours">{hours.map((h) => <span key={h}>{h}</span>)}</div>
            </section>
          )}
          <p className="sl-note">
            Is this your business? <Link href="/add-business">Claim and update this listing</Link>. Details come from the business owner and may change, so confirm hours before you visit.
          </p>
          {g && (
            <p className="sl-meta">
              Address, phone, hours and photo come from this business's Google Business Profile, shown live
              {g.mapsUrl ? <> on <a href={g.mapsUrl} target="_blank" rel="noopener nofollow">Google Maps</a></> : " from Google Maps"}.
              The owner can change them there.
            </p>
          )}
        </div>
        {(hasContact || l.acceptsRequests) && (
          <aside className="sl-aside">
            {hasContact && (
              <div className="sl-panel" style={{ display: "grid", gap: 12 }}>
                <h2 style={{ fontSize: 20 }}>Contact</h2>
                {phone && <a className="sl-btn sl-btn-primary" href={`tel:${phone.replace(/[^+\d]/g, "")}`}><Phone size={16} />{phone}</a>}
                {website && <a className="sl-btn sl-btn-ghost" href={website} target="_blank" rel="noopener nofollow">Visit website <Globe size={16} /></a>}
                {mapsUrl && <a className="sl-btn sl-btn-ghost" href={mapsUrl} target="_blank" rel="noopener">Get directions <MapPin size={16} /></a>}
                {l.email && <a href={`mailto:${l.email}`} style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><Mail size={16} />{l.email}</a>}
                {address && <span className="sl-meta">{address}</span>}
              </div>
            )}
            {l.acceptsRequests && (
              <div className="sl-panel">
                <h2 style={{ fontSize: 20, marginBottom: 12 }}>Request a call back</h2>
                <LeadForm type="business-inquiry" listingSlug={l.slug} listingName={l.name} button="Send request" />
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
