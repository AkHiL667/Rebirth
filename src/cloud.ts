import type { Data } from "./model";
const pending = "rebirth-private-upload";
const revisionKey = (owner: string) => "rebirth-private-version-" + owner;
export function remember(owner: string, revision: string) {
  localStorage.setItem(revisionKey(owner), revision);
}
export function pendingUpload() {
  try {
    return !!localStorage.getItem(pending);
  } catch {
    return false;
  }
}
export function cancelUpload() {
  localStorage.removeItem(pending);
}
export async function scheduleUpload() {
  const { supabase } = await import("./lib/supabase");
  const session = await supabase?.auth.getSession();
  const user = session?.data.session?.user;
  if (!user) throw Error("Sign in to upload");
  localStorage.setItem(pending, user.id);
}
let sending = false;
export async function flushUpload(data: Data) {
  if (sending || !pendingUpload() || !navigator.onLine) return;
  sending = true;
  try {
    const owner = localStorage.getItem(pending);
    const { supabase } = await import("./lib/supabase");
    if (!supabase || !owner) throw Error();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || user.id !== owner || localStorage.getItem(pending) !== owner)
      throw Error();
    const revision = localStorage.getItem(revisionKey(owner));
    const table = supabase.from("rebirth_private");
    const next = crypto.randomUUID();
    const payload = { owner, data, revision: next };
    const query = revision
      ? table.update(payload).eq("owner", owner).eq("revision", revision)
      : table.insert(payload);
    const { error } = await query.select("revision").single();
    if (error) throw error;
    remember(owner, next);
    cancelUpload();
  } finally {
    sending = false;
  }
}
