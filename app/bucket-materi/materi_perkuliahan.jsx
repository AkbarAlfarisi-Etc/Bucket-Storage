import BucketView from '@/components/BucketView';

const FOLDERS = ['Modul', 'Slide_Presentasi', 'Video_Pembelajaran'];

export default function MateriPerkuliahan() {
  return <BucketView bucket="bucket-materi" defaultFolders={FOLDERS} />;
}
