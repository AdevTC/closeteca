import { EXPORT_LINK_DAYS, exportFileName, exportImagePaths, isDataExport, withImageLinks } from '@closeteca/core';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { localToday } from './format';
import { useCloset } from './store';
import { supabase } from './supabase';

/** Links are signed in batches; the storage API takes a list per request. */
const SIGN_BATCH = 100;

/**
 * "Download my data": everything the account holds, as one JSON file with a link to each
 * garment picture. Saved or shared through the system sheet on phones, downloaded on the web.
 */
export async function exportMyData(): Promise<void> {
  if (!supabase) throw new Error('no backend');
  const { data, error } = await supabase.rpc('export_my_data');
  if (error) throw error;
  if (!isDataExport(data)) throw new Error('unexpected export');

  const paths = exportImagePaths(data);
  const links: Record<string, string> = {};
  const seconds = EXPORT_LINK_DAYS * 86_400;
  for (let i = 0; i < paths.length; i += SIGN_BATCH) {
    const { data: signed, error: signError } = await supabase.storage.from('garments').createSignedUrls(paths.slice(i, i + SIGN_BATCH), seconds);
    if (signError) throw signError;
    for (const s of signed) if (s.path && s.signedUrl) links[s.path] = s.signedUrl;
  }
  const expiresAt = new Date(Date.now() + seconds * 1000).toISOString();
  const json = JSON.stringify(withImageLinks(data, links, expiresAt), null, 2);
  const name = exportFileName(useCloset.getState().profile.handle, localToday());

  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }

  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(json);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
}
