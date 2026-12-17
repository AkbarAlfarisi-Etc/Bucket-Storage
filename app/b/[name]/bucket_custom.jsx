import { Suspense } from 'react';
import BucketView from '@/components/BucketView';

async function IsiBucket({ params }) {
  const { name } = await params;
  return <BucketView key={name} bucket={decodeURIComponent(name)} />;
}

export default function BucketCustom({ params }) {
  return (
    <Suspense fallback={<p className="empty">Memuat...</p>}>
      <IsiBucket params={params} />
    </Suspense>
  );
}