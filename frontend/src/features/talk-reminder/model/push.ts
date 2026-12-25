import { apiClient } from "~shared/lib/api/client";

/**
 * "ok": notifications can be turned on; "ios": Safari allows them only for a site added to the
 * home screen; "denied": the person has blocked them; "none": the browser or an http address cannot do it.
 */
export type PushSupport = "ok" | "ios" | "denied" | "none";

export function pushSupport(): PushSupport {
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return isIos && window.isSecureContext ? "ios" : "none";
  }
  return Notification.permission === "denied" ? "denied" : "ok";
}

/** The subscription this browser already has, without asking for anything */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager?.getSubscription()) ?? null;
}

const toBytes = (base64url: string) => {
  const text = atob(base64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64url.length / 4) * 4, "="));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
};

const sameBytes = (a: ArrayBuffer | null, b: Uint8Array) => {
  if (!a || a.byteLength !== b.length) return false;
  const view = new Uint8Array(a);
  return b.every((byte, i) => byte === view[i]);
};

export class PushDeniedError extends Error {}

/** Asks for permission if needed; must be called from a click */
export async function subscribeToPush(): Promise<PushSubscription> {
  if ((await Notification.requestPermission()) !== "granted") throw new PushDeniedError();
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const { publicKey } = (await apiClient.get<{ publicKey: string }>("/push/key")).data;
  const key = toBytes(publicKey);
  const existing = await registration.pushManager.getSubscription();
  if (existing) {
    // A subscription made for another key can never receive our messages
    if (sameBytes(existing.options.applicationServerKey, key)) return existing;
    await existing.unsubscribe();
  }
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}
