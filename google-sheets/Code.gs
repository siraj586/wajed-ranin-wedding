/**
 * Wajed & Ranin: saves RSVPs and table messages (with optional photo) to a
 * Google Sheet, puts photos in a private Google Drive folder, and emails the
 * account owner about each one.
 *
 * Setup steps: see SETUP.md. After changing this code: Deploy > Manage
 * deployments > edit > Version: New version > Deploy (the URL stays the same).
 */

const NOTIFY_EMAIL = "";
const SHEET_ID = "1fUyStPKwYHV3TX_PSBcnjuk2HhqxX69gJYyoeil_kJY";
const PHOTO_FOLDER_NAME = "Wajed & Ranin - Guest photos";

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.website) return json_({ ok: true }); // bot trap
  const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  const now = new Date();
  const name = clean_(p.name, 100);
  if (!name) return json_({ ok: false, error: "missing name" });

  if (p.type === "rsvp") {
    const attending = p.attending === "yes" ? "Accept" : "Decline";
    sheet_(ss, "RSVP", ["Time", "Name", "Answer"]).appendRow([now, name, attending]);
    notify_("RSVP: " + name + " - " + attending, name + " replied: " + attending);
    return json_({ ok: true });
  }

  if (p.type === "message") {
    const message = clean_(p.message, 2000);
    let photoUrl = "";
    if (p.photo) {
      try {
        photoUrl = savePhoto_(p.photo, p.photoType, name);
      } catch (err) {
        console.warn("Photo not saved: " + err);
        if (!message) return json_({ ok: false, error: "photo not saved" });
      }
    }
    if (!message && !photoUrl) return json_({ ok: false, error: "missing message" });
    sheet_(ss, "Messages", ["Time", "Name", "Message", "Photo"]).appendRow([now, name, message, photoUrl]);
    notify_(
      "New message from " + name + (photoUrl ? " (with photo)" : ""),
      (message || "(no message)") + "\n\n- " + name + (photoUrl ? "\n\nPhoto: " + photoUrl : "")
    );
    return json_({ ok: true });
  }

  return json_({ ok: false, error: "unknown type" });
}

function doGet() {
  return ContentService.createTextOutput("Wedding sheet is working");
}

function sheet_(ss, title, headers) {
  let sh = ss.getSheetByName(title);
  if (!sh) {
    sh = ss.insertSheet(title);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  // adds any missing header (e.g. the Photo column on an older Messages tab)
  const first = sh.getRange(1, 1, 1, headers.length);
  if (first.getValues()[0].join("|") !== headers.join("|")) first.setValues([headers]);
  first.setFontWeight("bold");
  return sh;
}

function savePhoto_(b64, type, name) {
  if (b64.length > 8000000) throw new Error("photo too large");
  if (!/^image\/(jpeg|png|webp)$/.test(type || "")) type = "image/jpeg";
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH.mm.ss");
  const safeName = name.replace(/[\\/:*?"<>|']/g, "").slice(0, 60);
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), type, stamp + " - " + safeName + "." + ext);
  return folder_().createFile(blob).getUrl();
}

function folder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("PHOTO_FOLDER_ID");
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (err) {}
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const again = props.getProperty("PHOTO_FOLDER_ID");
    if (again) return DriveApp.getFolderById(again);
    const folder = DriveApp.createFolder(PHOTO_FOLDER_NAME);
    props.setProperty("PHOTO_FOLDER_ID", folder.getId());
    return folder;
  } finally {
    lock.releaseLock();
  }
}

// trims text and stops it being read as a spreadsheet formula
function clean_(value, max) {
  let s = String(value || "").trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

// if the daily email limit is reached, the row is still saved in the sheet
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
