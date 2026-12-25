/**
 * FairPay for your app. Call it from a click, because browsers only allow new windows then:
 *
 *   const month = await openMonth(7);   // 7 is the number of your app
 *   if (month.open) startApp();
 *
 * It asks for the fingerprint once a month and pays your app. After that it answers at once.
 * The answer tells your page what to show. Like anything in a browser, its owner can change it.
 * If you guard something valuable, ask for a proof and let your own server check it:
 *
 *   const month = await openMonth(7, { proof: true });   // asks for the fingerprint every time
 *   // send month.proof to your server, which sends { app: 7, proof } to /api/check on this site
 */
const SITE = new URL(import.meta.url).origin;

export async function openMonth(app, { proof = false } = {}) {
  const key = `fairpay:${app}`;
  const saved = Number(localStorage.getItem(key));
  if (!proof && saved > Date.now()) return { open: true, until: new Date(saved) };

  const popup = window.open(`${SITE}/open/${app}${proof ? "?proof" : ""}`, "fairpay", "popup,width=520,height=760");
  if (!popup) throw new Error("The browser blocked the FairPay window. Call openMonth from a click.");

  return new Promise((resolve) => {
    const finish = (answer) => {
      clearInterval(timer);
      removeEventListener("message", hear);
      resolve(answer);
    };
    const hear = (e) => {
      if (e.origin !== SITE || e.source !== popup || e.data?.fairpay !== app) return;
      if (proof && !e.data.proof) return;
      localStorage.setItem(key, String(e.data.until * 1000));
      finish({ open: true, until: new Date(e.data.until * 1000), proof: e.data.proof });
    };
    // The answer can still be on its way when the window closes.
    const timer = setInterval(() => popup.closed && setTimeout(finish, 500, { open: false }), 500);
    addEventListener("message", hear);
  });
}
