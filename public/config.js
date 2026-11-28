// ===== الإعدادات المشتركة بين صفحة الدعوة وصفحة الرسائل =====
window.WEDDING_CONFIG = {
  // رابط Google Apps Script (بيخلص بـ /exec). شوف SETUP.md
  // لما يكون فاضي: الـ RSVP بيرجع لـ Formspree، وصفحة الرسائل ما بتبعت.
  sheetUrl: "https://script.google.com/macros/s/AKfycbw_Mdiqis2otsOyVZFYvuyh9Kzv6r_YKveYDNd8bMrsmmiF0imvhn1D8KzRBCqT2QDMIg/exec",

  // احتياط للـ RSVP لحد ما يجهز Google Sheet
  formspreeUrl: "https://formspree.io/f/maeozdjv",
};

// بيبعت الفورم لـ Google Sheet وبيرجّع true إذا انحفظ
window.sendToSheet = async function (fields) {
  const url = window.WEDDING_CONFIG.sheetUrl;
  if (!url) throw new Error("sheetUrl not set");
  const res = await fetch(url, { method: "POST", body: new URLSearchParams(fields) });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "not saved");
  return true;
};
