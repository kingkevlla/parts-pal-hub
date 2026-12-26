/** Only the published, top-level web app may cache its page shell. */
export function canRegisterOfflinePages(
  production: boolean,
  hostname: string,
  framed: boolean,
  search: string,
  protocol = "https:",
): boolean {
  const host = hostname.toLowerCase();
  const managedDomain = /\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  const label = host.split(".")[0];
  const preview = managedDomain && (
    /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label) ||
    /^project--.+-dev$/.test(label)
  );
  const previewDomain = ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"]
    .some((domain) => host === domain || host.endsWith(`.${domain}`));
  return production && !framed && !preview && !previewDomain &&
    (protocol === "https:" || protocol === "http:") &&
    new URLSearchParams(search).get("sw") !== "off";
}

export async function registerOfflinePages(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const allowed = canRegisterOfflinePages(
      import.meta.env.PROD, window.location.hostname,
      window.self !== window.top, window.location.search, window.location.protocol,
    );
    if (!allowed) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.filter((registration) =>
        [registration.active, registration.waiting, registration.installing].some((worker) =>
          worker && new URL(worker.scriptURL).origin === window.location.origin &&
          new URL(worker.scriptURL).pathname === "/sw.js",
        ),
      ).map((registration) => registration.unregister()));
      return;
    }
    const { registerSW } = await import("virtual:pwa-register");
    registerSW({
      immediate: true,
      onRegisterError: (error) => console.warn("Offline page loading could not be enabled:", error),
    });
  } catch (error) {
    // A storage restriction must not prevent the online app from opening.
    console.warn("Offline page loading is unavailable in this browser:", error);
  }
}