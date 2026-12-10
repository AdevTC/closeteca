// The app's entry. On Android the home-screen widget is drawn by a headless task that has to be
// registered before Expo Router starts the app (it also runs while the app is closed).
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './src/widget/task-handler';

if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);

// eslint-disable-next-line import/first -- Expo Router's entry goes last, as its docs ask.
import 'expo-router/entry';
