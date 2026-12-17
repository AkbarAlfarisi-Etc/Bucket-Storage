import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export const FILES_BUCKET = 'files';

export const publicUrl = (storagePath) =>
  supabase.storage.from(FILES_BUCKET).getPublicUrl(storagePath).data.publicUrl;

export const downloadUrl = (storagePath, name) =>
  supabase.storage.from(FILES_BUCKET).getPublicUrl(storagePath, { download: name }).data.publicUrl;