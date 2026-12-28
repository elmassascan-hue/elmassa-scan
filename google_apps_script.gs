// ============================================================
// مركز الماسة للأشعة - موعدي | الماسة
// كود Google Apps Script لربط التطبيق بشيت Google Sheets
// ============================================================

const SHEET_NAME = 'الحجوزات';
const RX_FOLDER_NAME = 'روشتات_مركز_الماسة';
const HEADERS = [
  'كود الحجز',
  'الاسم',
  'الموبايل',
  'الفحص',
  'السعر',
  'التاريخ',
  'الوقت',
  'الحالة',
  'ملاحظات',
  'رابط الروشتة',
  'تاريخ التسجيل'
];

function getOrCreateTab_(tabName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#0f766e').setFontColor('#ffffff');
    sheet.setRightToLeft(true);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getOrCreateSheet_() {
  return getOrCreateTab_(SHEET_NAME);
}

function getMonthTabName_(dateStr) {
  const s = String(dateStr || '').trim();
  const m = s.match(/^(\d{4}-\d{2})/);
  if (m) return m[1];
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM');
}

function findRowByCode_(sheet, code) {
  const vals = sheet.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() === code) {
      return i + 1;
    }
  }
  return -1;
}

function upsertRowInMonthTab_(rowValues, oldDateStr, newDateStr) {
  const code = String(rowValues[0] || '').trim();
  const oldTabName = oldDateStr ? getMonthTabName_(oldDateStr) : '';
  const newTabName = getMonthTabName_(newDateStr);

  if (oldTabName && oldTabName !== newTabName) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const oldSheet = ss.getSheetByName(oldTabName);
    if (oldSheet) {
      const oldIdx = findRowByCode_(oldSheet, code);
      if (oldIdx !== -1) oldSheet.deleteRow(oldIdx);
    }
  }

  const mSheet = getOrCreateTab_(newTabName);
  const existingIdx = findRowByCode_(mSheet, code);
  if (existingIdx !== -1) {
    mSheet.getRange(existingIdx, 1, 1, HEADERS.length).setValues([rowValues]);
  } else {
    mSheet.appendRow(rowValues);
  }
}

function deleteRowFromMonthTab_(code, dateStr) {
  if (!dateStr) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const mSheet = ss.getSheetByName(getMonthTabName_(dateStr));
  if (!mSheet) return;
  const idx = findRowByCode_(mSheet, code);
  if (idx !== -1) mSheet.deleteRow(idx);
}

function formatDateCell_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function formatTimeCell_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'HH:mm');
  }
  const s = String(val).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (m) return String(m[1]).padStart(2, '0') + ':' + m[2];
  return s;
}

function savePrescriptionToDrive_(dataUrl, fileName, code) {
  if (!dataUrl || String(dataUrl).indexOf('data:image') !== 0) return '';
  try {
    const parts = dataUrl.split(',');
    const mimeMatch = parts[0].match(/data:(.*?);base64/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bytes = Utilities.base64Decode(parts[1]);
    const safeName = (code || 'RX') + '_' + (fileName || 'prescription.jpg');
    const blob = Utilities.newBlob(bytes, mime, safeName);

    const folders = DriveApp.getFoldersByName(RX_FOLDER_NAME);
    const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(RX_FOLDER_NAME);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return file.getUrl();
  } catch (err) {
    return '';
  }
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function mapStatusToCode_(statusAr) {
  const s = String(statusAr || '').trim();
  if (s === 'مؤكد' || s === 'confirmed') return 'confirmed';
  if (s === 'ملغي' || s === 'cancelled') return 'cancelled';
  return 'pending';
}

function mapCodeToStatus_(code) {
  if (code === 'confirmed' || code === 'مؤكد') return 'مؤكد';
  if (code === 'cancelled' || code === 'ملغي') return 'ملغي';
  return 'قيد الانتظار';
}

// قراءة كل الحجوزات من الشيت (لإظهار لستة الريسيبشن وقفل المواعيد المحجوزة)
function doGet() {
  try {
    const sheet = getOrCreateSheet_();
    const values = sheet.getDataRange().getValues();
    const bookings = [];
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const name = String(row[1] || '').trim();
      const date = formatDateCell_(row[5]);
      const time = formatTimeCell_(row[6]);
      if (!date && !time && !name) continue;
      const code = String(row[0] || ('SH-' + (1000 + i))).trim();
      bookings.push({
        id: 'sheet-' + code + '-' + i,
        code: code,
        customerName: name || 'حجز من الشيت',
        customerPhone: String(row[2] || '').trim(),
        serviceName: String(row[3] || 'فحص أشعة').trim(),
        price: Number(row[4]) || 0,
        date: date,
        time: time,
        status: mapStatusToCode_(row[7]),
        notes: String(row[8] || '').trim(),
        prescriptionUrl: String(row[9] || '').trim(),
        createdAt: String(row[10] || '').trim(),
        fromSheet: true
      });
    }
    return jsonOut_({ ok: true, bookings: bookings });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

// إضافة أو تعديل أو إلغاء أو حذف حجز في الشيت
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const action = payload.action || 'add';
    const sheet = getOrCreateSheet_();
    const values = sheet.getDataRange().getValues();

    if (action === 'add') {
      const b = payload.booking || {};
      const targetDate = formatDateCell_(b.date);
      const targetTime = formatTimeCell_(b.time);

      // التحقق من عدم تداخل المواعيد
      for (let i = 1; i < values.length; i++) {
        const rDate = formatDateCell_(values[i][5]);
        const rTime = formatTimeCell_(values[i][6]);
        const rStatus = mapStatusToCode_(values[i][7]);
        if (targetTime && rDate === targetDate && rTime === targetTime && rStatus !== 'cancelled') {
          return jsonOut_({ ok: false, conflict: true, message: 'هذا الموعد محجوز بالفعل في شيت المركز.' });
        }
      }

      let rxUrls = [];
      if (Array.isArray(b.prescriptionImages) && b.prescriptionImages.length > 0) {
        for (let idx = 0; idx < b.prescriptionImages.length; idx++) {
          const item = b.prescriptionImages[idx];
          if (item && item.dataUrl) {
            const u = savePrescriptionToDrive_(item.dataUrl, (idx + 1) + '_' + (item.name || 'prescription.jpg'), b.code);
            if (u) rxUrls.push(u);
          }
        }
      } else if (b.prescriptionImage) {
        const u = savePrescriptionToDrive_(b.prescriptionImage, b.prescriptionName, b.code);
        if (u) rxUrls.push(u);
      }
      const rxUrl = rxUrls.join('\n');
      const row = [
        b.code || ('BK-' + Date.now().toString().slice(-4)),
        b.customerName || '',
        b.customerPhone ? "'" + String(b.customerPhone) : '',
        b.serviceName || '',
        Number(b.price) || 0,
        "'" + targetDate,
        "'" + targetTime,
        mapCodeToStatus_(b.status),
        b.notes || '',
        rxUrl,
        Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm')
      ];
      sheet.appendRow(row);
      upsertRowInMonthTab_(row, '', targetDate);
      return jsonOut_({ ok: true, prescriptionUrl: rxUrl, monthTab: getMonthTabName_(targetDate) });
    }

    // البحث عن الصف بالكود
    const code = String(payload.code || '').trim();
    let rowIdx = -1;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0] || '').trim() === code) {
        rowIdx = i + 1;
        break;
      }
    }
    if (rowIdx === -1) {
      return jsonOut_({ ok: false, message: 'لم يتم العثور على الحجز في الشيت.' });
    }

    const oldDateForMonth = formatDateCell_(values[rowIdx - 1][5]);

    if (action === 'updateStatus') {
      sheet.getRange(rowIdx, 8).setValue(mapCodeToStatus_(payload.status));
      if (typeof payload.notes === 'string') {
        sheet.getRange(rowIdx, 9).setValue(payload.notes);
      }
      const updatedRow = sheet.getRange(rowIdx, 1, 1, HEADERS.length).getValues()[0];
      updatedRow[5] = "'" + formatDateCell_(updatedRow[5]);
      updatedRow[6] = "'" + formatTimeCell_(updatedRow[6]);
      upsertRowInMonthTab_(updatedRow, oldDateForMonth, oldDateForMonth);
      return jsonOut_({ ok: true });
    }

    if (action === 'reschedule') {
      const newDateStr = formatDateCell_(payload.date);
      sheet.getRange(rowIdx, 6).setValue("'" + newDateStr);
      sheet.getRange(rowIdx, 7).setValue("'" + formatTimeCell_(payload.time));
      if (payload.status) {
        sheet.getRange(rowIdx, 8).setValue(mapCodeToStatus_(payload.status));
      }
      if (typeof payload.notes === 'string') {
        sheet.getRange(rowIdx, 9).setValue(payload.notes);
      }
      const updatedRow = sheet.getRange(rowIdx, 1, 1, HEADERS.length).getValues()[0];
      updatedRow[5] = "'" + formatDateCell_(updatedRow[5]);
      updatedRow[6] = "'" + formatTimeCell_(updatedRow[6]);
      upsertRowInMonthTab_(updatedRow, oldDateForMonth, newDateStr);
      return jsonOut_({ ok: true });
    }

    if (action === 'delete') {
      sheet.deleteRow(rowIdx);
      deleteRowFromMonthTab_(code, oldDateForMonth);
      return jsonOut_({ ok: true });
    }

    return jsonOut_({ ok: false, message: 'عملية غير مدعومة.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
