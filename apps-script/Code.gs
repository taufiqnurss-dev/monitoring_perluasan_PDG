/**
 * Backend Monitoring Perluasan PB PD ULP Pandeglang — Google Apps Script
 * Data disimpan di sheet "Data", foto & file Reksis (PDF) di folder Google Drive.
 *
 * Langkah pakai: lihat README.md di repo.
 *  1. Buat Google Sheet baru → Extensions → Apps Script → tempel file ini.
 *  2. Jalankan fungsi setup() sekali (izinkan akses).
 *  3. setup() membuat kode akses acak di Project Settings → Script Properties → TOKEN (boleh diganti).
 *  4. Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 */

const SHEET = 'Data';
const FOLDER_NAME = 'Foto Lokasi Pasang Baru';

// Urutan kolom (key dipakai halaman web, label jadi judul kolom di Sheet)
const COLS = [
  ['id', 'ID'],
  ['no', 'No.'], ['agenda', 'No Agenda'], ['register', 'No Register'], ['tglMohon', 'Tgl Mohon'],
  ['idpel', 'ID Pel'], ['nama', 'Nama'], ['upi', 'Upi Entri'], ['petugas', 'Petugas Catat'],
  ['tarifLama', 'Tarif Lama'], ['dayaLama', 'Daya Lama'], ['tarif', 'Tarif'], ['daya', 'Daya'],
  ['jenis', 'Jenis Transaksi'], ['tglBayar', 'Tgl Bayar'], ['durKerja', 'Durasi Hari Kerja'],
  ['durKalender', 'Durasi Hari Kalender'], ['kriteria', 'Kriteria TMP'], ['statusP', 'Status Permohonan'],
  ['koordinat', 'Titik Koordinat'], ['progres', 'Progres (%)'], ['fotoId', 'Foto Lokasi (ID Drive)'],
  ['fotoAt', 'Foto Diunggah'], ['updatedAt', 'Diperbarui'], ['fotos', 'Riwayat Foto Progres'],
  ['reksisId', 'Reksis (ID Drive)'], ['reksisNama', 'Reksis Nama File'], ['reksisAt', 'Reksis Diunggah']
];
const KEYS = COLS.map(c => c[0]);

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  sh.getRange(1, 1, 1000, KEYS.length).setNumberFormat('@'); // simpan semua sebagai teks (no agenda panjang aman)
  sh.getRange(1, 1, 1, KEYS.length).setValues([COLS.map(c => c[1])]).setFontWeight('bold').setBackground('#e8eef4');
  sh.getRange(1, KEYS.indexOf('koordinat') + 1, 1, 3).setBackground('#fff1a8');
  sh.setFrozenRows(1);
  if (sh.getLastRow() < 2) {
    const seed = [
      {no:'4195',agenda:'562200012610238016',register:'5622053071876',tglMohon:'2026-10-23',idpel:'562200638071',nama:'PT. VGREEN GLOBAL CHARGIN',tarif:'B2',daya:'33000',tglBayar:'2026-10-29',durKerja:'27',durKalender:'39',kriteria:'Lebih dari 24 Hari'},
      {no:'4078',agenda:'562200012611028383',register:'5622053072243',tglMohon:'2026-11-02',idpel:'562200639613',nama:'GEDUNG RPS KULINER',tarif:'S1',daya:'13200',tglBayar:'2026-11-06',durKerja:'21',durKalender:'31',kriteria:'24 Hari'},
      {no:'3953',agenda:'562200012611118562',register:'5622053072422',tglMohon:'2026-11-11',idpel:'562200640708',nama:'DAPUR MBG',tarif:'B2',daya:'13200',tglBayar:'2026-11-12',durKerja:'17',durKalender:'25',kriteria:'24 Hari'},
      {no:'3737',agenda:'562200012611259256',register:'5622054073116',tglMohon:'2026-11-25',idpel:'562200644781',nama:'KARTIM',tarif:'R1T',daya:'1300',tglBayar:'2026-11-25',durKerja:'8',durKalender:'12',kriteria:'14 Hari'}
    ].map(r => Object.assign({id: Utilities.getUuid().slice(0, 8), upi:'-', petugas:'AP2TONLINE', tarifLama:'-', dayaLama:'', jenis:'PASANG BARU', statusP:'CETAK PK', progres:'0'}, r));
    sh.getRange(2, 1, seed.length, KEYS.length).setValues(seed.map(r => KEYS.map(k => r[k] || '')));
  }
  getFolder_();
  // Buat kode akses acak bila belum ada (lihat/ubah di Project Settings → Script Properties → TOKEN)
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TOKEN')) props.setProperty('TOKEN', 'pdg-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10));
}

/* ---------- HTTP ---------- */
function doGet(e) { return handle_(e.parameter || {}); }
function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents); } catch (_) {}
  return handle_(body);
}

function handle_(p) {
  try {
    const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!token || p.token !== token) return out_({ ok: false, error: 'Kode akses salah' });
    ensureCols_();
    switch (p.action) {
      case 'list':   return out_({ ok: true, rows: list_() });
      case 'update': return locked_(() => update_(p.id, p.field, p.value));
      case 'add':    return locked_(() => add_(p.row || {}));
      case 'delete': return locked_(() => del_(p.id));
      case 'upload': return locked_(() => upload_(p.id, p.data, p.name, p.tahap));
      case 'delfoto': return locked_(() => delFoto_(p.id, p.fotoId));
      case 'reksis': return locked_(() => reksis_(p.id, p.data, p.name));
      case 'delreksis': return locked_(() => delReksis_(p.id));
      default:       return out_({ ok: false, error: 'Aksi tidak dikenal' });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return out_(Object.assign({ ok: true }, fn() || {})); } finally { lock.releaseLock(); }
}
function sheet_() { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET); }

function list_() {
  const sh = sheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, KEYS.length).getDisplayValues()
    .filter(r => r[0])
    .map(r => { const o = {}; KEYS.forEach((k, i) => o[k] = r[i]); return o; });
}
function findRow_(id) {
  const sh = sheet_(), n = sh.getLastRow() - 1;
  if (n < 1 || !id) return -1;
  const ids = sh.getRange(2, 1, n, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) if (ids[i][0] === String(id)) return i + 2;
  return -1;
}
function update_(id, field, value) {
  const c = KEYS.indexOf(field);
  if (c < 1) throw new Error('Kolom tidak valid');
  const r = findRow_(id);
  if (r < 0) throw new Error('Baris tidak ditemukan');
  const sh = sheet_();
  sh.getRange(r, c + 1).setValue(String(value == null ? '' : value));
  sh.getRange(r, KEYS.indexOf('updatedAt') + 1).setValue(new Date().toISOString());
}
function add_(row) {
  row.id = Utilities.getUuid().slice(0, 8);
  row.updatedAt = new Date().toISOString();
  sheet_().appendRow(KEYS.map(k => String(row[k] == null ? '' : row[k])));
  return { id: row.id };
}
function del_(id) {
  const r = findRow_(id);
  if (r > 0) sheet_().deleteRow(r);
}
function getFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (_) {} }
  const f = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}
// Tambah kolom baru di header bila Sheet dibuat dengan versi lama
function ensureCols_() {
  const sh = sheet_(), n = KEYS.length;
  if (sh.getRange(1, n).getDisplayValue()) return;
  const head = sh.getRange(1, 1, 1, n).getDisplayValues()[0];
  for (let c = 0; c < n; c++) {
    if (head[c]) continue;
    sh.getRange(1, c + 1).setValue(COLS[c][1]).setFontWeight('bold').setBackground('#fff1a8');
    sh.getRange(1, c + 1, sh.getMaxRows(), 1).setNumberFormat('@');
  }
}
function cell_(r, key) { return sheet_().getRange(r, KEYS.indexOf(key) + 1); }
function fotos_(r) {
  let list = [];
  try { list = JSON.parse(cell_(r, 'fotos').getDisplayValue() || '[]'); } catch (_) {}
  if (!list.length) {
    const old = cell_(r, 'fotoId').getDisplayValue();
    if (old) list.push({ id: old, at: cell_(r, 'fotoAt').getDisplayValue(), tahap: '' });
  }
  return list;
}
function saveFotos_(id, r, list) {
  const last = list[list.length - 1];
  update_(id, 'fotos', JSON.stringify(list));
  update_(id, 'fotoId', last ? last.id : '');
  update_(id, 'fotoAt', last ? last.at : '');
  return { fotoId: last ? last.id : '', fotos: JSON.stringify(list) };
}
function upload_(id, dataUrl, name, tahap) {
  const r = findRow_(id);
  if (r < 0) throw new Error('Baris tidak ditemukan');
  const m = String(dataUrl || '').match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
  if (!m) throw new Error('Format foto tidak valid');
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], (name || id) + '.jpg');
  const file = getFolder_().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const list = fotos_(r);
  list.push({ id: file.getId(), at: new Date().toISOString(), tahap: String(tahap || '') });
  return saveFotos_(id, r, list);
}
function delFoto_(id, fotoId) {
  const r = findRow_(id);
  if (r < 0) throw new Error('Baris tidak ditemukan');
  const list = fotos_(r).filter(f => f.id !== fotoId);
  try { DriveApp.getFileById(fotoId).setTrashed(true); } catch (_) {}
  return saveFotos_(id, r, list);
}

/* ---------- Reksis (Rekomendasi Sistem), biasanya PDF ---------- */
function reksis_(id, dataUrl, name) {
  const r = findRow_(id);
  if (r < 0) throw new Error('Baris tidak ditemukan');
  const m = String(dataUrl || '').match(/^data:(application\/pdf|image\/[\w+.-]+);base64,(.+)$/);
  if (!m) throw new Error('File Reksis harus PDF atau gambar');
  const fname = String(name || ('Reksis_' + id + '.pdf')).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
  const file = getFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], fname));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const old = cell_(r, 'reksisId').getDisplayValue();
  if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (_) {} }
  const at = new Date().toISOString();
  update_(id, 'reksisId', file.getId());
  update_(id, 'reksisNama', fname);
  update_(id, 'reksisAt', at);
  return { reksisId: file.getId(), reksisNama: fname, reksisAt: at };
}
function delReksis_(id) {
  const r = findRow_(id);
  if (r < 0) throw new Error('Baris tidak ditemukan');
  const old = cell_(r, 'reksisId').getDisplayValue();
  if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (_) {} }
  update_(id, 'reksisId', ''); update_(id, 'reksisNama', ''); update_(id, 'reksisAt', '');
  return { reksisId: '', reksisNama: '', reksisAt: '' };
}
