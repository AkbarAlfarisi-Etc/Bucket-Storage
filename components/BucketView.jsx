'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, FILES_BUCKET, publicUrl, downloadUrl } from '@/lib/supabase';
import { fmt, FIXED, hrefOf, when, EXT } from '@/lib/helpers';

const ALLOWED = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg'];
const MAX_MB = 10; // batas ukuran per file
const MAX_BYTES = MAX_MB * 1024 * 1024;
const join = (a, b) => (a ? `${a}/${b}` : b);
const notify = () => window.dispatchEvent(new Event('buckets-changed'));

export default function BucketView({ bucket, defaultFolders = [] }) {
  const router = useRouter();
  const fileRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [path, setPath] = useState('');
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [sort, setSort] = useState('name-asc');
  const [folderName, setFolderName] = useState(null);
  const [drag, setDrag] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  const [preview, setPreview] = useState(null);
  const [editing, setEditing] = useState(null); // { item, value }

  // Pastikan bucket ada; kalau belum, buat + isi folder bawaan
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('buckets').select('name').eq('name', bucket).maybeSingle();
      if (!data) {
        const { error } = await supabase.from('buckets').insert({ name: bucket });
        if (!error && defaultFolders.length) {
          await supabase.from('objects').insert(defaultFolders.map((f) => ({ bucket, path: '', name: f, is_folder: true })));
        }
        notify();
      }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bucket]);

  const load = useCallback(async () => {
    let query = supabase.from('objects').select('*').eq('bucket', bucket);
    const term = q.trim();
    if (term) query = query.ilike('name', `%${term}%`);
    if (type !== 'all') {
      query = query.eq('is_folder', false).or(EXT[type].map((e) => `name.ilike.%.${e}`).join(','));
    }
    if (!term && type === 'all') query = query.eq('path', path); // mode jelajah folder
    const { data, error } = await query.order('is_folder', { ascending: false }).order('name');
    if (error) setMsg(error.message); else setItems(data || []);
  }, [bucket, path, q, type]);

    // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (ready) load(); }, [ready, load]);

  // Pesan sukses hilang sendiri setelah 4 detik
  useEffect(() => {
    if (!ok) return;
    const t = setTimeout(() => setOk(''), 4000);
    return () => clearTimeout(t);
  }, [ok]);

  // Kata kunci kiriman dari pencarian di dashboard (#cari=...)
  useEffect(() => {
    const m = window.location.hash.match(/cari=([^&]*)/);
    if (!m) return;
    const t = setTimeout(() => setQ(decodeURIComponent(m[1])), 0);
    return () => clearTimeout(t);
  }, [bucket]);

  // Tutup preview dengan tombol Escape
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') closePreview(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function goBack() {
    if (q.trim() || type !== 'all') { setQ(''); setType('all'); return; }
    if (path) return setPath(path.split('/').slice(0, -1).join('/'));
    router.push('/');
  }

  async function openFile(it) {
    const ext = it.name.split('.').pop().toLowerCase();
    const url = publicUrl(it.storage_path);

    if (ext === 'pdf') {
      // Chrome Android tidak punya penampil PDF bawaan, pakai viewer online
      if (navigator.pdfViewerEnabled === false || /Android/i.test(navigator.userAgent)) {
        setPreview({
          name: it.name, kind: 'office', item: it,
          src: `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`,
        });
        return;
      }
      setPreview({ name: it.name, kind: 'loading', item: it });
      try {
        const blob = await (await fetch(url)).blob();
        setPreview({ name: it.name, kind: 'pdf', item: it, src: URL.createObjectURL(new Blob([blob], { type: 'application/pdf' })) });
      } catch {
        setPreview(null); setMsg('Gagal memuat PDF. Coba tombol Unduh.');
      }
    } else if (ext === 'jpg' || ext === 'jpeg') {
      setPreview({ name: it.name, kind: 'img', item: it, src: url });
    } else {
      setPreview({ name: it.name, kind: 'office', item: it, src: `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}` });
    }
  }

  function closePreview() {
    setPreview((p) => {
      if (p?.kind === 'pdf') URL.revokeObjectURL(p.src);
      return null;
    });
  }

  async function createFolder(e) {
    e.preventDefault();
    const n = folderName.trim().replace(/[\\/]/g, '_');
    if (!n) return;
    const { error } = await supabase.from('objects').insert({ bucket, path, name: n, is_folder: true });
    if (error) return setMsg(error.code === '23505' ? 'Folder dengan nama itu sudah ada.' : error.message);
    setFolderName(null); setMsg(''); setOk(`Folder "${n}" berhasil dibuat.`); load();
  }

  async function upload(fileList) {
    const files = Array.from(fileList);
    if (!files.length) return;
    setMsg(''); setOk(''); setUploading(true);
    let success = 0;
    const errors = [];

    for (const file of files) {
      const ext = file.name.split('.').pop().toLowerCase();
      if (!ALLOWED.includes(ext)) {
        errors.push(`"${file.name}" ditolak: format harus PDF, DOCX, XLSX, atau JPG.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        errors.push(`"${file.name}" ditolak: ukuran ${fmt(file.size)} melebihi batas ${MAX_MB} MB.`);
        continue;
      }
      const storage_path = `${bucket}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from(FILES_BUCKET).upload(storage_path, file, { contentType: file.type || undefined });
      if (up.error) { errors.push(`"${file.name}": ${up.error.message}`); continue; }
      const { error } = await supabase.from('objects').insert({
        bucket, path, name: file.name, is_folder: false, size: file.size, mime: file.type, storage_path,
      });
      if (error) {
        await supabase.storage.from(FILES_BUCKET).remove([storage_path]); // batalkan file yatim
        errors.push(`"${file.name}": ${error.message}`);
        continue;
      }
      success++;
    }

    setUploading(false);
    if (success) setOk(`${success} file berhasil diunggah ke ${bucket}/${path ? `${path}/` : ''}`);
    if (errors.length) setMsg(errors.join('\n'));
    load(); notify();
  }

  async function renameItem(e) {
    e.preventDefault();
    const it = editing.item;
    const n = editing.value.trim().replace(/[\\/]/g, '_');
    if (!n || n === it.name) return setEditing(null);
    if (!it.is_folder) {
      const ext = n.split('.').pop().toLowerCase();
      if (!ALLOWED.includes(ext)) return setMsg('Ekstensi file harus PDF, DOCX, XLSX, atau JPG.');
    }
    const { error } = await supabase.from('objects').update({ name: n }).eq('id', it.id);
    if (error) return setMsg(error.code === '23505' ? 'Nama itu sudah dipakai di folder ini.' : error.message);

    if (it.is_folder) {
      // pindahkan semua isi folder ke path yang baru
      const oldKey = join(it.path, it.name);
      const newKey = join(it.path, n);
      const { data } = await supabase.from('objects').select('id,path')
        .eq('bucket', bucket).or(`path.eq.${oldKey},path.like.${oldKey}/%`);
      const kids = (data || []).filter((k) => k.path === oldKey || k.path.startsWith(`${oldKey}/`));
      await Promise.all(kids.map((k) =>
        supabase.from('objects').update({ path: newKey + k.path.slice(oldKey.length) }).eq('id', k.id)));
    }
    setEditing(null); setMsg(''); setOk(`Nama diganti menjadi "${n}".`); load();
  }

  async function renameBucket() {
    const input = prompt('Nama baru bucket:', bucket);
    const n = input?.trim().toLowerCase();
    if (!n || n === bucket) return;
    if (!/^[a-z0-9][a-z0-9-]{2,}$/.test(n)) return setMsg('Gunakan huruf kecil, angka, dan tanda hubung (min. 3 karakter).');
    const { error } = await supabase.from('buckets').update({ name: n }).eq('name', bucket);
    if (error) return setMsg(error.code === '23505' ? 'Nama bucket sudah dipakai.' : error.message);
    notify();
    router.replace(hrefOf(n));
  }

  async function removeItem(it) {
    if (!confirm(`Hapus "${it.name}"${it.is_folder ? ' beserta isinya' : ''}?`)) return;
    if (it.is_folder) {
      const key = join(it.path, it.name);
      const { data: kids } = await supabase.from('objects').select('id,storage_path')
        .eq('bucket', bucket).or(`path.eq.${key},path.like.${key}/%`);
      const files = (kids || []).map((k) => k.storage_path).filter(Boolean);
      if (files.length) await supabase.storage.from(FILES_BUCKET).remove(files);
      if (kids?.length) await supabase.from('objects').delete().in('id', kids.map((k) => k.id));
    } else if (it.storage_path) {
      await supabase.storage.from(FILES_BUCKET).remove([it.storage_path]);
    }
    await supabase.from('objects').delete().eq('id', it.id);
    setMsg(''); setOk(`"${it.name}" berhasil dihapus.`);
    load(); notify();
  }

  async function deleteBucket() {
    if (!confirm(`Hapus bucket "${bucket}" beserta seluruh isinya?`)) return;
    const { data } = await supabase.from('objects').select('storage_path').eq('bucket', bucket).eq('is_folder', false);
    const files = (data || []).map((d) => d.storage_path).filter(Boolean);
    if (files.length) await supabase.storage.from(FILES_BUCKET).remove(files);
    await supabase.from('buckets').delete().eq('name', bucket);
    notify();
    router.push('/');
  }

  const sorted = [...items].sort((a, b) => {
    if (a.is_folder !== b.is_folder) return a.is_folder ? -1 : 1; // folder selalu di atas
    const [key, dir] = sort.split('-');
    let r = 0;
    if (key === 'name') r = a.name.localeCompare(b.name, 'id', { numeric: true, sensitivity: 'base' });
    else if (key === 'date') r = new Date(a.created_at) - new Date(b.created_at);
    else r = Number(a.size || 0) - Number(b.size || 0);
    return dir === 'desc' ? -r : r;
  });

  const crumbs = path ? path.split('/') : [];
  const searching = q.trim() !== '' || type !== 'all';

  return (
    <section>
      <header className="bar">
        <div className="title">
          <button className="btn" onClick={goBack}>{path || searching ? '← Kembali' : '← Dashboard'}</button>
          <h2>{bucket}</h2>
        </div>
        <div className="row">
          <input className="search" placeholder="Cari nama..." value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="filter" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter jenis file">
            <option value="all">Semua jenis</option>
            <option value="pdf">PDF</option>
            <option value="docx">DOCX</option>
            <option value="xlsx">XLSX</option>
            <option value="jpg">JPG</option>
          </select>
          <select className="filter" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan">
            <option value="name-asc">Nama A–Z</option>
            <option value="name-desc">Nama Z–A</option>
            <option value="date-desc">Terbaru</option>
            <option value="date-asc">Terlama</option>
            <option value="size-desc">Terbesar</option>
            <option value="size-asc">Terkecil</option>
          </select>
          <button className="btn" onClick={() => setFolderName('')}>Folder baru</button>
          <button className="btn primary" disabled={uploading} onClick={() => fileRef.current.click()}>
            {uploading ? 'Mengunggah...' : 'Unggah file'}
          </button>
          {!FIXED.includes(bucket) && <button className="btn" onClick={renameBucket}>Ganti nama bucket</button>}
          <button className="btn danger" onClick={deleteBucket}>Hapus bucket</button>
          <input ref={fileRef} type="file" multiple hidden accept=".pdf,.docx,.xlsx,.jpg,.jpeg"
            onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        </div>
      </header>

      <div className={`drop ${drag ? 'over' : ''} ${uploading ? 'busy' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}>
        {uploading
          ? 'Mengunggah file, mohon tunggu...'
          : <>Seret file ke sini untuk mengunggah ke <b>{bucket}/{path && `${path}/`}</b> (maks. {MAX_MB} MB per file)</>}
      </div>

      {folderName !== null && (
        <form onSubmit={createFolder} className="row pad">
          <input autoFocus value={folderName} onChange={(e) => setFolderName(e.target.value)} placeholder="Nama_Folder" />
          <button className="btn primary" type="submit">Buat folder</button>
          <button className="btn" type="button" onClick={() => setFolderName(null)}>Batal</button>
        </form>
      )}
      {ok && <p className="ok pad" role="status">{ok}</p>}
      {msg && <p className="err pad" role="alert">{msg}</p>}

      {!searching && (
        <div className="crumbs">
          <button onClick={() => setPath('')}>{bucket}</button>
          {crumbs.map((c, i) => (
            <span key={i}> / <button onClick={() => setPath(crumbs.slice(0, i + 1).join('/'))}>{c}</button></span>
          ))}
        </div>
      )}
      {searching && (
        <p className="crumbs">
          Hasil pencarian{q.trim() && <> untuk &quot;{q.trim()}&quot;</>}{type !== 'all' && <> · jenis {type.toUpperCase()}</>}: {items.length} ditemukan
        </p>
      )}

      <div className="list">
        {sorted.length === 0 && (
          <p className="empty">{searching ? 'Tidak ada yang cocok dengan kata kunci atau filter.' : 'Folder ini kosong. Unggah file atau buat folder baru.'}</p>
        )}
        {sorted.map((it) => (
          <div className="item" key={it.id}>
            {editing?.item.id === it.id ? (
              <form onSubmit={renameItem} className="row grow">
                <input autoFocus value={editing.value} onChange={(e) => setEditing({ ...editing, value: e.target.value })} />
                <button className="btn small primary" type="submit">Simpan</button>
                <button className="btn small" type="button" onClick={() => setEditing(null)}>Batal</button>
              </form>
            ) : it.is_folder ? (
              <button className="name folder" onClick={() => { setQ(''); setType('all'); setPath(join(it.path, it.name)); }}>📁 {it.name}</button>
            ) : (
              <button className="name folder" onClick={() => openFile(it)}>📄 {it.name}</button>
            )}
            <span className="meta">
              {searching && `${it.path || '/'} · `}{it.is_folder ? 'Folder' : fmt(Number(it.size))} · {when(it.created_at)}
            </span>
            {!it.is_folder && <a className="btn small" href={downloadUrl(it.storage_path, it.name)}>Unduh</a>}
            <button className="btn small" onClick={() => setEditing({ item: it, value: it.name })}>Ganti nama</button>
            <button className="btn small danger" onClick={() => removeItem(it)}>Hapus</button>
          </div>
        ))}
      </div>

      {preview && (
        <div className="modal" onClick={closePreview}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong>{preview.name}</strong>
              <div className="row">
                <a className="btn small" href={downloadUrl(preview.item.storage_path, preview.item.name)}>Unduh</a>
                <button className="btn small" onClick={closePreview}>Tutup</button>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview.kind === 'loading' && <p className="empty">Memuat...</p>}
            {preview.kind === 'img' && <img className="modal-img" src={preview.src} alt={preview.name} />}
            {(preview.kind === 'pdf' || preview.kind === 'office') && (
              <iframe className="modal-frame" src={preview.src} title={preview.name} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}