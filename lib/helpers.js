export const FIXED = ['bucket-akademik', 'bucket-dosen', 'bucket-materi', 'bucket-administrasi', 'bucket-arsip'];
export const hrefOf = (name) => (FIXED.includes(name) ? `/${name}` : `/b/${encodeURIComponent(name)}`);
export const fmt = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
export const DESC = {
  'bucket-akademik': 'Penyimpanan data mahasiswa',
  'bucket-dosen': 'Penyimpanan data dosen',
  'bucket-materi': 'Penyimpanan materi perkuliahan',
  'bucket-administrasi': 'Dokumen administrasi',
  'bucket-arsip': 'Penyimpanan arsip akademik',
};
export const when = (d) => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
export const EXT = { pdf: ['pdf'], docx: ['docx'], xlsx: ['xlsx'], jpg: ['jpg', 'jpeg'] };