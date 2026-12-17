'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase, downloadUrl } from '@/lib/supabase';
import { hrefOf, fmt, when, FIXED, DESC, EXT } from '@/lib/helpers';

export default function DashboardUtama() {
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [results, setResults] = useState(null);

  useEffect(() => {
    (async () => {
      const { data: b } = await supabase.from('buckets').select('name').order('created_at');
      const { data: o } = await supabase.from('objects')
        .select('bucket,path,name,size,is_folder,created_at');
      setData({ buckets: (b || []).map((x) => x.name), objects: o || [] });
    })();
  }, []);

  const active = q.trim() !== '' || type !== 'all';

  // Pencarian ke seluruh bucket (ditunda 300 ms supaya tidak query tiap ketikan)
  useEffect(() => {
    const term = q.trim();
    if (!term && type === 'all') return;
    const t = setTimeout(async () => {
      let query = supabase.from('objects')
        .select('bucket,path,name,size,is_folder,created_at,storage_path');
      if (term) query = query.ilike('name', `%${term}%`);
      if (type !== 'all') {
        query = query.eq('is_folder', false).or(EXT[type].map((e) => `name.ilike.%.${e}`).join(','));
      }
      const { data: r } = await query.order('name').limit(100);
      setResults(r || []);
    }, 300);
    return () => clearTimeout(t);
  }, [q, type]);

  if (!data) return <p className="empty">Memuat...</p>;

  const names = [...FIXED, ...data.buckets.filter((n) => !FIXED.includes(n))];
  const stat = {};
  names.forEach((n) => { stat[n] = { files: 0, folders: 0, size: 0 }; });
  data.objects.forEach((x) => {
    const s = stat[x.bucket];
    if (!s) return;
    if (x.is_folder) s.folders++; else { s.files++; s.size += Number(x.size || 0); }
  });

  const totalFiles = names.reduce((a, n) => a + stat[n].files, 0);
  const totalFolders = names.reduce((a, n) => a + stat[n].folders, 0);
  const totalSize = names.reduce((a, n) => a + stat[n].size, 0);
  const recent = data.objects.filter((x) => !x.is_folder)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6);

  return (
    <section>
      <div className="dash-hero">
        <h2>Dashboard</h2>
        <p>Pusat penyimpanan dokumen akademik: data mahasiswa, dosen, materi, administrasi, dan arsip.</p>
      </div>

      <div className="dash-search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari file atau folder di semua bucket..." aria-label="Cari di semua bucket" />
        <select className="filter" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter jenis file">
          <option value="all">Semua jenis</option>
          <option value="pdf">PDF</option>
          <option value="docx">DOCX</option>
          <option value="xlsx">XLSX</option>
          <option value="jpg">JPG</option>
        </select>
        {active && <button className="btn" onClick={() => { setQ(''); setType('all'); setResults(null); }}>Hapus pencarian</button>}
      </div>

      {active ? (
        <>
          <h3 className="dash-title">
            Hasil pencarian{q.trim() && <> untuk &quot;{q.trim()}&quot;</>}{type !== 'all' && <> · {type.toUpperCase()}</>}: {results ? results.length : '...'} ditemukan di semua bucket
          </h3>
          <div className="list">
            {results && results.length === 0 && <p className="empty">Tidak ada yang cocok dengan kata kunci atau filter.</p>}
            {(results || []).map((r, i) => (
              <div className="item" key={i}>
                <Link className="name" href={`${hrefOf(r.bucket)}#cari=${encodeURIComponent(r.name)}`}>
                  {r.is_folder ? '📁' : '📄'} {r.name}
                </Link>
                <span className="meta">
                  {r.bucket}{r.path ? ` / ${r.path}` : ''} · {r.is_folder ? 'Folder' : fmt(Number(r.size))} · {when(r.created_at)}
                </span>
                {!r.is_folder && <a className="btn small" href={downloadUrl(r.storage_path, r.name)}>Unduh</a>}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="dash-stats">
            <div><b>{names.length}</b><span>Bucket</span></div>
            <div><b>{totalFolders}</b><span>Folder</span></div>
            <div><b>{totalFiles}</b><span>File</span></div>
            <div><b>{fmt(totalSize)}</b><span>Terpakai</span></div>
          </div>

          <h3 className="dash-title">Bucket</h3>
          <div className="dash-grid">
            {names.map((n) => {
              const s = stat[n];
              const pct = totalSize ? Math.round((s.size / totalSize) * 100) : 0;
              return (
                <Link key={n} href={hrefOf(n)} className="dash-card">
                  <div className="dash-badge">{n.replace('bucket-', '').slice(0, 2).toUpperCase()}</div>
                  <div className="dash-info">
                    <strong>{n}</strong>
                    <small>{DESC[n] || 'Bucket kustom'}</small>
                    <div className="dash-bar"><i style={{ width: `${pct}%` }} /></div>
                    <span>{s.folders} folder · {s.files} file · {fmt(s.size)}</span>
                  </div>
                </Link>
              );
            })}
          </div>

          <h3 className="dash-title">File terbaru</h3>
          <div className="list">
            {recent.length === 0 && <p className="empty">Belum ada file. Buka salah satu bucket lalu unggah file.</p>}
            {recent.map((r, i) => (
              <Link key={i} href={hrefOf(r.bucket)} className="item dash-recent">
                <span className="name">📄 {r.name}</span>
                <span className="meta">{r.bucket}{r.path ? ` / ${r.path}` : ''}</span>
                <span className="meta">{when(r.created_at)}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}