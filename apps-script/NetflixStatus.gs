const SPREADSHEET_ID = '10Pr6-QCFxe9BoWp_B6KL0AQqr9Q2QG0kgjG9QGYZ7rs';
const STATUS_SHEET = 'Netflix Status';
const STATUS_CELL = 'A2';
const PAID_DATE_CELL = 'B2';

function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || 'status');
  if (action === 'mark_paid') return markNetflixPaid(e);
  if (action === 'status') return getNetflixStatus();
  return jsonOutput({ success: false, error: 'Unknown action' });
}

function getNetflixStatus() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getStatusSheet();
    resetIfExpired(sheet);
    const paid = Number(sheet.getRange(STATUS_CELL).getValue()) === 1 ? 1 : 0;
    const paidDate = sheet.getRange(PAID_DATE_CELL).getValue();
    return jsonOutput({
      success: true,
      paid: paid,
      paidDate: paidDate instanceof Date ? Utilities.formatDate(paidDate, Session.getScriptTimeZone(), 'yyyy-MM-dd') : ''
    });
  } finally {
    lock.releaseLock();
  }
}

function markNetflixPaid(e) {
  const expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  const supplied = String((e && e.parameter && e.parameter.password) || '');
  if (!expected || supplied !== expected) return jsonOutput({ success: false, error: 'Unauthorized' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getStatusSheet();
    sheet.getRange(STATUS_CELL).setValue(1);
    sheet.getRange(PAID_DATE_CELL).setValue(new Date()).setNumberFormat('yyyy-mm-dd');
    return jsonOutput({ success: true, paid: 1, paidDate: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd') });
  } finally {
    lock.releaseLock();
  }
}

function resetNetflixPaidStatus() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    resetIfExpired(getStatusSheet());
  } finally {
    lock.releaseLock();
  }
}

function installMonthlyResetTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === 'resetNetflixPaidStatus')
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('resetNetflixPaidStatus').timeBased().everyDays(1).atHour(3).create();
}

function getStatusSheet() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(STATUS_SHEET);
  if (!sheet) throw new Error('Netflix Status sheet not found');
  return sheet;
}

function resetIfExpired(sheet) {
  const paid = Number(sheet.getRange(STATUS_CELL).getValue());
  const paidDate = sheet.getRange(PAID_DATE_CELL).getValue();
  if (paid !== 1 || !(paidDate instanceof Date)) return;
  const expires = new Date(paidDate.getFullYear(), paidDate.getMonth() + 1, Math.min(paidDate.getDate(), new Date(paidDate.getFullYear(), paidDate.getMonth() + 2, 0).getDate()));
  if (new Date() >= expires) sheet.getRange(STATUS_CELL).setValue(0);
}

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
