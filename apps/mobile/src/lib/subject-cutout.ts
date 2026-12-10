import { requireOptionalNativeModule } from 'expo';

/** A PNG of what's in the photo with the background removed, cropped to it. */
export interface SubjectCutout {
  uri: string;
  width: number;
  height: number;
}

interface SubjectCutoutModule {
  prepare(): Promise<boolean>;
  cutOut(uri: string, maxSide: number): Promise<SubjectCutout | null>;
}

// Android only (modules/subject-cutout, ML Kit through Google Play services).
const native = requireOptionalNativeModule<SubjectCutoutModule>('SubjectCutout');

/**
 * Has Android download the cut-out model if the phone doesn't have it yet. Called when the Scan
 * tab opens, so it's ready by the time a photo is taken.
 */
export function prepareSubjectCutout(): void {
  native?.prepare().catch(() => undefined);
}

/**
 * The clothes in a photo without the background, cut out on the phone in under a second, for a
 * preview while the server reads the photo. Null where it can't be done: iOS and web for now, a
 * phone without Google Play services, or while Android downloads the model.
 */
export async function cutOutSubjects(uri: string, maxSide = 1024): Promise<SubjectCutout | null> {
  if (!native) return null;
  try {
    return await native.cutOut(uri, maxSide);
  } catch {
    return null;
  }
}
