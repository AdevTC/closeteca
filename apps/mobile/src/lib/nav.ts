import { router, type Href } from 'expo-router';

/** Back if there is somewhere to go back to (a deep link or a reload has no history), else home. */
export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
