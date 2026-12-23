'use client';
import {useEffect, useState} from 'react';
import {useRouter, usePathname, useSearchParams} from 'next/navigation';
import {renderSafeMath} from '@/lib/math';
import {db} from './AppShell';
import {chapters, type Track} from '@/data/curriculum-graph';
import {resolveChapter} from '@/lib/core';

export function Formula({value}: {value: string}) {
  return <span dir="ltr" className="math" dangerouslySetInnerHTML={{__html: renderSafeMath(value)}} />;
}

export function useActiveChapter() {
  const params = useSearchParams(), router = useRouter(), pathname = usePathname();
  const [track, ST] = useState<Track>('math'), [profileActive, PA] = useState(''), [ready, READY] = useState(false);
  useEffect(() => {
    db.profiles.toCollection().first().then((p: any) => {
      if (p?.track) ST(p.track);
      if (p?.active) PA(p.active);
      READY(true);
    }).catch(() => READY(true));
  }, []);
  const requested = params.get('chapter') || profileActive;
  const id = resolveChapter(requested, track, chapters);
  useEffect(() => {
    if (!ready) return;
    if (requested !== id && id) {
      const next = new URLSearchParams(params.toString());
      next.set('chapter', id);
      router.replace(`${pathname}?${next.toString()}`);
    }
  }, [ready, requested, id, router, pathname, params]);
  const chapter = chapters.find(c => c.id === id);
  return chapter ? {...chapter, chapterId: chapter.id} : undefined;
}
