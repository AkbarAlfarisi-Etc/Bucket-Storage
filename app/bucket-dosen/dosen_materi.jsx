import BucketView from '@/components/BucketView';

const FOLDERS = ['Data_Dosen', 'RPS', 'Materi_Pengajaran'];

export default function DosenMateri() {
  return <BucketView bucket="bucket-dosen" defaultFolders={FOLDERS} />;
}
