import BucketView from '@/components/BucketView';

const FOLDERS = ['Arsip_Nilai', 'Arsip_Ijazah', 'Arsip_Kurikulum'];

export default function ArsipAkademik() {
  return <BucketView bucket="bucket-arsip" defaultFolders={FOLDERS} />;
}
