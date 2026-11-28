// Uygulama tamamen tarayıcıda çalışır: sunucu tarafı render yok, tüm sayfalar
// statik dosya olarak üretilir. Böylece Cloudflare'de hiçbir Worker çalışmaz ve
// token/veri sunucuya hiç uğramaz.
export const ssr = false;
export const prerender = true;
