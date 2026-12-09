import { demoFriends, demoListings, type DemoFriend, type DemoListing, type Garment } from '@vaultrobe/core';

import { localToday } from './format';

let memo: { day: string; friends: DemoFriend[]; listings: DemoListing[] } | null = null;

/** Demo social graph. Replaced by Supabase queries (follows, public garments, listings) in phase 2. */
export function socialData() {
  const day = localToday();
  if (!memo || memo.day !== day) {
    const friends = demoFriends(day);
    memo = { day, friends, listings: demoListings(friends) };
  }
  return memo;
}

export function findFriend(id: string | undefined): DemoFriend | undefined {
  return socialData().friends.find((f) => f.id === id);
}

export function findListing(id: string | undefined): DemoListing | undefined {
  return socialData().listings.find((l) => l.id === id);
}

export function findFriendGarment(id: string | undefined): { friend: DemoFriend; garment: Garment } | undefined {
  for (const friend of socialData().friends) {
    const garment = friend.closet.find((g) => g.id === id);
    if (garment) return { friend, garment };
  }
  return undefined;
}
