var ADMIN_PASSWORD = "ADMIN_PASS";
var SPREADSHEET_ID = "10Pr6-QCFxe9BoWp_B6KL0AQqr9Q2QG0kgjG9QGYZ7rs";
var STATUS_SHEET = "Netflix Status";

function doGet(e) {
  var action = e && e.parameter ? e.parameter.action || "" : "";
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  if (action === "admin_confirm") {
    if (!isValidAdminToken(e.parameter.token)) {
      return ContentService.createTextOutput("Wrong Password");
    }

    var sheet = ss.getSheets()[0];
    var data = sheet.getDataRange().getValues();
    var targetName = e.parameter.name;
    var payAmount = Math.round(parseFloat(e.parameter.pay_amount || 0) * 100);

    if (!isFinite(payAmount) || payAmount < 0) {
      return ContentService.createTextOutput("Invalid payment amount");
    }

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(targetName).trim()) {
        var b = Math.round(parseFloat(data[i][1] || 0) * 100);
        var c = Math.round(parseFloat(data[i][2] || 0) * 100);

        if (payAmount >= b) {
          payAmount -= b;
          b = 0;
          c = Math.max(0, c - payAmount);
        } else {
          b -= payAmount;
        }

        c = Math.max(0, c);

        sheet.getRange(i + 1, 2).setValue(b / 100);
        sheet.getRange(i + 1, 3).setValue(c / 100);

        return ContentService.createTextOutput("Success");
      }
    }

    return ContentService.createTextOutput("Member not found");
  }

  if (action === "status") {
    return getNetflixStatus();
  }

  var memberSheet = ss.getSheets()[0];
  var memberData = memberSheet.getDataRange().getValues();
  var members = [];

  for (var i = 1; i < memberData.length; i++) {
    var nameVal = String(memberData[i][0] || "").trim();

    if (nameVal !== "" && nameVal !== "undefined") {
      var balance = Math.max(0, Number(memberData[i][2] || 0));

      if (Number(memberData[i][2] || 0) < 0) {
        memberSheet.getRange(i + 1, 3).setValue(0);
      }

      members.push({
        name: nameVal,
        amount: Number(memberData[i][1] || 0),
        balance: balance
      });
    }
  }

  return jsonOutput({
    members: members,
    netflix: getNetflixStatusData()
  });
}

function doPost(e) {
  var action = e && e.parameter ? e.parameter.action || "" : "";
  var params = e && e.parameter ? e.parameter : {};

  if (action === "admin_login") {
    if (params.password !== ADMIN_PASSWORD) {
      return jsonOutput({ success: false, error: "รหัสผ่านไม่ถูกต้อง" });
    }
    var token = Utilities.getUuid();
    CacheService.getScriptCache().put("admin_session_" + token, "1", 21600);
    return jsonOutput({ success: true, token: token });
  }

  if (action === "admin_validate") {
    return jsonOutput({ success: isValidAdminToken(params.token) });
  }

  if (action === "mark_unpaid") {
    if (!isValidAdminToken(params.token)) {
      return jsonOutput({ success: false, error: "Unauthorized" });
    }

    var unpaidLock = LockService.getScriptLock();
    unpaidLock.waitLock(10000);

    try {
      var unpaidSheet = getStatusSheet();
      unpaidSheet.getRange("A2").setValue(0);

      return jsonOutput({
        success: true,
        paid: 0,
        paidDate: unpaidSheet.getRange("B2").getDisplayValue()
      });
    } finally {
      unpaidLock.releaseLock();
    }
  }

  if (action === "mark_paid") {
    if (!isValidAdminToken(params.token)) {
      return jsonOutput({ success: false, error: "Unauthorized" });
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);

    try {
      var sheet = getStatusSheet();
      var now = new Date();

      sheet.getRange("A2").setValue(1);
      sheet.getRange("B2").setValue(now).setNumberFormat("yyyy-mm-dd");

      return jsonOutput({
        success: true,
        paid: 1,
        paidDate: Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyy-MM-dd"),
        paidAt: now.getTime()
      });
    } finally {
      lock.releaseLock();
    }
  }

  return jsonOutput({ success: false, error: "Unknown action" });
}

function isValidAdminToken(token) {
  if (!token || typeof token !== "string") return false;
  return CacheService.getScriptCache().get("admin_session_" + token) === "1";
}

function getNetflixStatus() {
  return jsonOutput(getNetflixStatusData());
}

function getNetflixStatusData() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var sheet = getStatusSheet();
    resetIfExpired(sheet);

    var paid = Number(sheet.getRange("A2").getValue()) === 1 ? 1 : 0;
    var paidDate = sheet.getRange("B2").getValue();

    return {
      success: true,
      paid: paid,
      paidDate: paidDate instanceof Date
        ? Utilities.formatDate(paidDate, Session.getScriptTimeZone(), "yyyy-MM-dd")
        : "",
      paidAt: paidDate instanceof Date ? paidDate.getTime() : null
    };
  } finally {
    lock.releaseLock();
  }
}

function getStatusSheet() {
  var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(STATUS_SHEET);

  if (!sheet) {
    throw new Error("Netflix Status sheet not found");
  }

  return sheet;
}

function resetIfExpired(sheet) {
  var paid = Number(sheet.getRange("A2").getValue());
  var paidDate = sheet.getRange("B2").getValue();

  if (paid !== 1 || !(paidDate instanceof Date)) {
    return;
  }

  var paidParts = Utilities.formatDate(paidDate, "Asia/Bangkok", "yyyy,M,d,H,m,s").split(",").map(Number);
  var year = paidParts[0];
  var month = paidParts[1];
  var day = paidParts[2];
  var hour = paidParts[3];
  var minute = paidParts[4];
  var second = paidParts[5];
  var nextMonthLastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  var expiry = new Date(Date.UTC(year, month, Math.min(day, nextMonthLastDay), hour - 7, minute, second));

  if (new Date() >= expiry) {
    sheet.getRange("A2").setValue(0);
  }
}

function resetNetflixPaidStatus() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    resetIfExpired(getStatusSheet());
  } finally {
    lock.releaseLock();
  }
}

function installNetflixResetTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(function(trigger) {
      return trigger.getHandlerFunction() === "resetNetflixPaidStatus";
    })
    .forEach(function(trigger) {
      ScriptApp.deleteTrigger(trigger);
    });

  ScriptApp.newTrigger("resetNetflixPaidStatus")
    .timeBased()
    .everyDays(1)
    .atHour(3)
    .create();
}

function autoRolloverMonthly() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheets()[0];
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (data[i][0]) {
      var b = parseFloat(data[i][1] || 0);
      var c = Math.max(0, parseFloat(data[i][2] || 0));

      sheet.getRange(i + 1, 2).setValue(0);
      sheet.getRange(i + 1, 3).setValue(Math.max(0, Number((c + b).toFixed(2))));
    }
  }
}

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}