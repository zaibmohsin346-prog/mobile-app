import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

async function uploadUri(bucket: string, userId: string, uri: string, mime: string, ext: string) {
  const body = await (await fetch(uri)).arrayBuffer();
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: mime });
  if (error) throw error;
  return path;
}

/** Lets the person pick photos and uploads them; resolves storage paths. */
export async function pickPhotos(bucket: 'project-photos' | 'work-photos', userId: string, max: number) {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: max, quality: 0.7 });
  if (r.canceled) return [];
  const out: string[] = [];
  for (const a of r.assets.slice(0, max)) out.push(await uploadUri(bucket, userId, a.uri, a.mimeType ?? 'image/jpeg', 'jpg'));
  return out;
}

/** Picks one PDF or image document for verification and uploads it privately. */
export async function pickDocument(userId: string) {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
  if (r.canceled) return null;
  const a = r.assets[0];
  const ext = (a.name.split('.').pop() || 'pdf').toLowerCase();
  return { path: await uploadUri('verification-docs', userId, a.uri, a.mimeType ?? 'application/pdf', ext), name: a.name };
}

/** Signed URL for a private file (valid for an hour). */
export function useSignedUrl(bucket: string, path?: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!path) { setUrl(null); return; }
    supabase.storage.from(bucket).createSignedUrl(path, 3600).then(({ data }) => { if (live) setUrl(data?.signedUrl ?? null); });
    return () => { live = false; };
  }, [bucket, path]);
  return url;
}
