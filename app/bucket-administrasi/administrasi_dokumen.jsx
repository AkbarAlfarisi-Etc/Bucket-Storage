import BucketView from '@/components/BucketView';

const FOLDERS = ['Surat_Masuk', 'Surat_Keluar', 'SK_Dekan', 'Laporan'];

export default function AdministrasiDokumen() {
  return <BucketView bucket="bucket-administrasi" defaultFolders={FOLDERS} />;
}
