import type { GarmentStatus, WeatherCondition } from '@closeteca/core';
import type { SFSymbol } from 'expo-symbols';

/** One name per concept → SF Symbol on iOS, Material Symbol on Android and web. */
export interface IconDef {
  ios: SFSymbol;
  md: string;
}

export const ICONS = {
  today: { ios: 'sun.max', md: 'sunny' },
  closet: { ios: 'hanger', md: 'checkroom' },
  scan: { ios: 'camera.viewfinder', md: 'photo_camera' },
  outfits: { ios: 'sparkles', md: 'auto_awesome' },
  social: { ios: 'person.2', md: 'group' },
  search: { ios: 'magnifyingglass', md: 'search' },
  filter: { ios: 'line.3.horizontal.decrease', md: 'filter_list' },
  sort: { ios: 'arrow.up.arrow.down', md: 'swap_vert' },
  close: { ios: 'xmark', md: 'close' },
  back: { ios: 'chevron.left', md: 'arrow_back' },
  chevron: { ios: 'chevron.right', md: 'chevron_right' },
  chevronBack: { ios: 'chevron.left', md: 'chevron_left' },
  check: { ios: 'checkmark', md: 'check' },
  plus: { ios: 'plus', md: 'add' },
  shuffle: { ios: 'shuffle', md: 'shuffle' },
  heart: { ios: 'heart', md: 'favorite_border' },
  heartFill: { ios: 'heart.fill', md: 'favorite' },
  bookmark: { ios: 'bookmark', md: 'bookmark_border' },
  bookmarkFill: { ios: 'bookmark.fill', md: 'bookmark' },
  calendar: { ios: 'calendar', md: 'calendar_month' },
  link: { ios: 'link', md: 'link' },
  tag: { ios: 'tag', md: 'sell' },
  store: { ios: 'storefront', md: 'storefront' },
  bag: { ios: 'bag', md: 'shopping_bag' },
  camera: { ios: 'camera', md: 'photo_camera' },
  gallery: { ios: 'photo.on.rectangle', md: 'photo_library' },
  flip: { ios: 'arrow.triangle.2.circlepath.camera', md: 'flip_camera_ios' },
  trash: { ios: 'trash', md: 'delete' },
  question: { ios: 'questionmark.bubble', md: 'contact_support' },
  person: { ios: 'person.crop.circle', md: 'account_circle' },
  bolt: { ios: 'bolt', md: 'bolt' },
  flame: { ios: 'flame', md: 'local_fire_department' },
  light: { ios: 'sun.min', md: 'light_mode' },
  layers: { ios: 'square.stack.3d.up', md: 'layers' },
  lock: { ios: 'lock', md: 'lock' },
  globe: { ios: 'globe', md: 'public' },
  wand: { ios: 'wand.and.stars', md: 'auto_fix_high' },
  ruler: { ios: 'ruler', md: 'straighten' },
  send: { ios: 'paperplane', md: 'send' },
  thermometer: { ios: 'thermometer.medium', md: 'thermostat' },
  handWash: { ios: 'hands.sparkles', md: 'wash' },
  dryClean: { ios: 'sparkles', md: 'dry_cleaning' },
  mail: { ios: 'envelope', md: 'mail' },
  cloud: { ios: 'checkmark.icloud', md: 'cloud_done' },
  cloudOff: { ios: 'icloud.slash', md: 'cloud_off' },
  sync: { ios: 'arrow.triangle.2.circlepath', md: 'sync' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', md: 'logout' },
  clock: { ios: 'clock', md: 'schedule' },
  comment: { ios: 'bubble.right', md: 'chat_bubble_outline' },
  share: { ios: 'square.and.arrow.up', md: 'share' },
  download: { ios: 'square.and.arrow.down', md: 'download' },
  flag: { ios: 'flag', md: 'outlined_flag' },
  block: { ios: 'hand.raised', md: 'block' },
  personAdd: { ios: 'person.badge.plus', md: 'person_add' },
  shield: { ios: 'checkmark.shield', md: 'shield' },
  undo: { ios: 'arrow.uturn.backward', md: 'undo' },
  bell: { ios: 'bell', md: 'notifications' },
  luggage: { ios: 'suitcase.rolling', md: 'luggage' },
  place: { ios: 'mappin.and.ellipse', md: 'location_on' },
  minus: { ios: 'minus', md: 'remove' },
} satisfies Record<string, IconDef>;

export type IconName = keyof typeof ICONS;

export const STATUS_ICONS: Record<GarmentStatus, IconDef> = {
  available: { ios: 'checkmark.circle', md: 'check_circle' },
  worn: { ios: 'figure.walk', md: 'directions_walk' },
  basket: { ios: 'basket', md: 'shopping_basket' },
  washing: { ios: 'washer', md: 'local_laundry_service' },
  ironing: { ios: 'flame', md: 'iron' },
  lent: { ios: 'arrow.up.forward.circle', md: 'outbound' },
  tailor: { ios: 'scissors', md: 'content_cut' },
  stored: { ios: 'archivebox', md: 'inventory_2' },
};

export const WEATHER_ICONS: Record<WeatherCondition, IconDef> = {
  clear: { ios: 'sun.max.fill', md: 'sunny' },
  cloudy: { ios: 'cloud.fill', md: 'cloud' },
  fog: { ios: 'cloud.fog.fill', md: 'foggy' },
  rain: { ios: 'cloud.rain.fill', md: 'rainy' },
  snow: { ios: 'snowflake', md: 'weather_snowy' },
  storm: { ios: 'cloud.bolt.rain.fill', md: 'thunderstorm' },
};
