import BucketView from '@/components/BucketView';

const FOLDERS = ['Data_Mahasiswa', 'Data_Nilai', 'Kartu_Rencana_Studi', 'Transkrip_Nilai'];

export default function AkademikMahasiswa() {
  return <BucketView bucket="bucket-akademik" defaultFolders={FOLDERS} />;
}
