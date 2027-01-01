// Sahte Supabase: emulator testi gercek veriye dokunmasin.
const http = require("http");
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const id = "11111111-1111-4111-8111-111111111111", exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id, aud: "authenticated", role: "authenticated", email: "t@t.co", app_metadata: {}, user_metadata: {}, created_at: "2027-01-01T00:00:00Z" };
let p = { id, ad: null, dogum_tarihi: null, dogum_saati: null, dogum_yeri: null, cinsiyet: null, iliski: null, fal_hakki: 0, mesaj_hakki: 0, altin: 0, davet_kodu: "CADI-TEST", seri_gun: 1, bildirim_izni: false, bildirim_fal: false, bildirim_kampanya: false, yas_onay: true, kvkk_onay_at: "2027-01-01T00:00:00Z" };
http.createServer((q, r) => {
  let g = ""; q.on("data", (d) => (g += d)).on("end", () => {
    const y = q.url; console.log(q.method, y, y.includes("profiller") ? g : "");
    let c = [];
    if (y.startsWith("/auth/v1/settings")) c = { external: { email: true } };
    else if (y.startsWith("/auth/v1/token")) c = { access_token: `${b({ alg: "HS256", typ: "JWT" })}.${b({ sub: id, exp, role: "authenticated" })}.eA`, token_type: "bearer", expires_in: 86400, expires_at: exp, refresh_token: "r", user };
    else if (y.startsWith("/auth/v1/user")) c = user;
    else if (y.includes("/rpc/giris_kaydet")) c = { hediye: false };
    else if (y.includes("/rest/v1/profiller")) { if (q.method === "PATCH") p = { ...p, ...JSON.parse(g) }; c = p; }
    r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify(c));
  });
}).listen(9999);
