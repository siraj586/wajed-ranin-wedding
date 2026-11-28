/**
 * Wajed & Ranin — بيحفظ ردود الـ RSVP ورسائل الطاولات بـ Google Sheet
 * وبيبعت إيميل لصاحب الحساب عن كل وحدة.
 *
 * طريقة التركيب مشروحة بملف SETUP.md.
 */

// الإيميل اللي بتوصله الإشعارات. إذا فاضي، بيروح لصاحب الحساب.
const NOTIFY_EMAIL = "";

// رقم الجدول (من رابطه: docs.google.com/spreadsheets/d/<هون>/edit)
const SHEET_ID = "1fUyStPKwYHV3TX_PSBcnjuk2HhqxX69gJYyoeil_kJY";

function doPost(e) {
  const p = (e && e.parameter) || {};

  // فخ للـ bots: خانة مخفية، البشر ما بيعبّوها
  if (p.website) return json_({ ok: true });

  const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  const now = new Date();
  const name = clean_(p.name, 100);

  if (!name) return json_({ ok: false, error: "missing name" });

  if (p.type === "rsvp") {
    const attending = p.attending === "yes" ? "Accept" : "Decline";
    sheet_(ss, "RSVP", ["Time", "Name", "Answer"]).appendRow([now, name, attending]);
    notify_("RSVP: " + name + " — " + attending, name + " replied: " + attending);
    return json_({ ok: true });
  }

  if (p.type === "message") {
    const message = clean_(p.message, 2000);
    if (!message) return json_({ ok: false, error: "missing message" });
    sheet_(ss, "Messages", ["Time", "Name", "Message"]).appendRow([now, name, message]);
    notify_("💌 New message from " + name, message + "\n\n— " + name);
    return json_({ ok: true });
  }

  return json_({ ok: false, error: "unknown type" });
}

// لتجربة إنه الرابط شغّال من المتصفح
function doGet() {
  return ContentService.createTextOutput("Wedding sheet is working ✔");
}

function sheet_(ss, title, headers) {
  let sh = ss.getSheetByName(title);
  if (!sh) {
    sh = ss.insertSheet(title);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  }
  return sh;
}

// بينضّف النص وبيمنع إنه حدا يكتب معادلة بالجدول (متل =...)
function clean_(value, max) {
  let s = String(value || "").trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

// إذا خلص حد الإيميلات اليومي، الرسالة بتضل محفوظة بالجدول
function notify_(subject, body) {
  try {
    const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
    MailApp.sendEmail(to, subject, body);
  } catch (err) {
    console.warn("Email not sent: " + err);
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
