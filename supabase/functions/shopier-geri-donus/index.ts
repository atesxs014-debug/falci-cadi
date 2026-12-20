// Eski Shopier (api_pay4) akışı kullanılmıyor; ödeme artık odeme-baslat + shopier-webhook ile.
Deno.serve(() => new Response(JSON.stringify({ hata: "Bu adres artık kullanılmıyor" }), { status: 410, headers: { "Content-Type": "application/json; charset=utf-8" } }));
