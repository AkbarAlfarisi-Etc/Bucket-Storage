'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { hrefOf, fmt } from '@/lib/helpers';

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [buckets, setBuckets] = useState([]);
  const [counts, setCounts] = useState({});
  const [total, setTotal] = useState(0);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(false); // menu geser di HP

  const load = useCallback(async () => {
    const { data: b } = await supabase.from('buckets').select('name').order('created_at');
    const { data: f } = await supabase.from('objects').select('bucket,size').eq('is_folder', false);
    const c = {};
    let t = 0;
    (f || []).forEach((o) => { c[o.bucket] = (c[o.bucket] || 0) + 1; t += Number(o.size || 0); });
    setBuckets(b || []); setCounts(c); setTotal(t);
  }, []);

  useEffect(() => {
    load();
    window.addEventListener('buckets-changed', load);
    return () => window.removeEventListener('buckets-changed', load);
  }, [load]);

  // Tutup menu setiap pindah halaman
  useEffect(() => { setOpen(false); }, [pathname]);

  // Tutup menu dengan tombol Escape
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function createBucket(e) {
    e.preventDefault();
    const n = name.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{2,}$/.test(n)) return setErr('Gunakan huruf kecil, angka, dan tanda hubung (min. 3 karakter).');
    const { error } = await supabase.from('buckets').insert({ name: n });
    if (error) return setErr(error.code === '23505' ? 'Nama bucket sudah dipakai.' : error.message);
    setName(''); setErr(''); setAdding(false);
    await load();
    router.push(hrefOf(n));
  }

  return (
    <>
      <div className="topbar">
        <button className="btn" onClick={() => setOpen(true)} aria-label="Buka menu" aria-expanded={open}>☰</button>
        <Link href="/" className="brand">Bucket Storage</Link>
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <aside className={`side ${open ? 'open' : ''}`}>
        <h1><Link href="/" className="brand">Bucket Storage</Link></h1>
        {adding ? (
          <form onSubmit={createBucket} className="stack">
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="nama-bucket" />
            {err && <p className="err">{err}</p>}
            <div className="row">
              <button className="btn primary" type="submit">Simpan</button>
              <button className="btn" type="button" onClick={() => { setAdding(false); setErr(''); }}>Batal</button>
            </div>
          </form>
        ) : (
          <button className="btn primary wide" onClick={() => setAdding(true)}>Buat bucket</button>
        )}
        <nav>
          <Link href="/" className={`bucket ${pathname === '/' ? 'active' : ''}`}><span>Dashboard</span></Link>
          {buckets.map((b) => (
            <Link key={b.name} href={hrefOf(b.name)} className={`bucket ${pathname === hrefOf(b.name) ? 'active' : ''}`}>
              <span>{b.name}</span><small>{counts[b.name] || 0}</small>
            </Link>
          ))}
        </nav>
        <p className="foot">Total terpakai: {fmt(total)} di {buckets.length} bucket</p>
      </aside>
    </>
  );
}