export const MESS_ROOM_SEEN_STORAGE_KEY = "umbil_mess_room_seen";
export const MESS_ROOM_SEEN_EVENT = "umbil:mess-room-seen";

export function hasSeenMessRoom(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(MESS_ROOM_SEEN_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markMessRoomSeen(): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(MESS_ROOM_SEEN_STORAGE_KEY) === "1") return;
    window.localStorage.setItem(MESS_ROOM_SEEN_STORAGE_KEY, "1");
    window.dispatchEvent(new Event(MESS_ROOM_SEEN_EVENT));
  } catch {
    return;
  }
}
