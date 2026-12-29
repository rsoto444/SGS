// Shop Local Provo GA4. Measurement ID G-6PHD8MQNCF belongs to GA4 property
// 432135666 (web stream 7637589363), the property that recorded this site
// until July 30, 2026. The ID is public (it ships in the page), so it is not a secret.

// Shared init. It is defined once, as a plain inline <script>, so it runs while
// the HTML is parsed, before React hydrates and before any effect runs.
// It queues gtag('js') and gtag('config') exactly once. Anything that sends an
// event (ConversionEvent) calls the same helper first, so js/config are always
// ahead of the event in dataLayer, whatever order the scripts finish in.
// Only the live domain reports: on Vercel preview URLs and localhost the helper
// does nothing and returns false, and gtag.js is not loaded.
// Page views after client-side <Link> clicks come from GA4 enhanced measurement
// (history events). The public gtag.js for G-6PHD8MQNCF has
// vtp_enableHistoryEvents:true and vtp_historyEvents:true (checked Dec 29, 2026).
export const GA_INIT = `window.slpGaInit = window.slpGaInit || function () {
  if (!/^(www\\.)?shoplocalprovo\\.com$/.test(location.hostname)) return false;
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) { window.gtag = function () { window.dataLayer.push(arguments); }; }
  if (!window.slpGaConfigured) {
    window.slpGaConfigured = true;
    window.gtag('js', new Date());
    window.gtag('config', 'G-6PHD8MQNCF');
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=G-6PHD8MQNCF';
    document.head.appendChild(s);
  }
  return true;
};
window.slpGaInit();`;

export default function GoogleAnalytics() {
  return <script id="ga4-init" dangerouslySetInnerHTML={{ __html: GA_INIT }} />;
}
