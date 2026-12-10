import AppTabs from '@/components/app-tabs';
import { useWaitingShare } from '@/lib/incoming-share';

export default function TabsLayout() {
  useWaitingShare();
  return <AppTabs />;
}
