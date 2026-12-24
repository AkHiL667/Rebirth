import {
  scheduleUpload,
  flushUpload,
  cancelUpload,
  remember,
  pendingUpload,
} from "./cloud";
import { useState } from "react";
import { download, migrate } from "./storage";
import { Data } from "./model";
export default function Backup({
  data,
  restore,
}: {
  data: Data;
  restore: (d: Data) => void;
}) {
  const [status, set] = useState(""),
    [email, setEmail] = useState("");

  function load(raw: unknown) {
    const next = migrate(raw);
    if (
      confirm(
        "Restore " +
          next.items.length +
          " records? A private JSON copy of your current data will download first.",
      )
    ) {
      if (pendingUpload()) cancelUpload();
      download(data);
      restore(next);
      return true;
    }
  }
  async function cloud(action: string) {
    try {
      const { supabase: client } = await import("./lib/supabase");
      if (!client) throw Error();
      if (action === "save") {
        await scheduleUpload();
        await flushUpload(data);
        set(
          pendingUpload() ? "Queued for reconnect." : "Private backup saved.",
        );
        return;
      }
      if (action === "login") {
        const { error } = await client.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: location.origin },
        });
        if (error) throw error;
        set("Open the sign-in link in this browser.");
        return;
      }
      if (action === "logout") {
        await client.auth.signOut();
        cancelUpload();
        set("Signed out");
        return;
      }
      const {
        data: { user },
      } = await client.auth.getUser();
      if (!user) {
        set("Sign in with your email first.");
        return;
      }
      if (action === "legacy") {
        const key = prompt("Original Supabase record ID");
        if (!key) return;
        const { data: row, error } = await client
          .from("rebirth_data")
          .select("data")
          .eq("id", key)
          .single();
        if (error) throw error;
        load(row.data);
        return;
      }
      const table = client.from("rebirth_private");
      if (action === "restore") {
        const { data: row, error } = await table
          .select("data,revision")
          .eq("owner", user.id)
          .maybeSingle();
        if (error) throw error;
        if (!row) {
          set("No backup yet.");
          return;
        }
        if (load(row.data)) remember(user.id, row.revision);
        return;
      }
    } catch {
      set(
        "Could not connect or save. Check sign-in and table setup. Restore an existing backup before updating it.",
      );
    }
  }
  return (
    <section>
      <h2>Private data</h2>
      <p>
        Entries live in this browser. Backups include your journal, photos and
        locked letters in readable form.
      </p>
      <button onClick={() => download(data)}>Export JSON</button>
      <label>
        Restore file
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              load(JSON.parse(await file.text()));
            } catch {
              set("Invalid backup. Check the file.");
            }
          }}
        />
      </label>
      {import.meta.env.VITE_SUPABASE_URL && (
        <details>
          <summary>Supabase backup</summary>
          <p>Offline requests upload the latest saved data on reconnect.</p>
          {pendingUpload() && (
            <button
              onClick={() => {
                cancelUpload();
                set("Queue cleared.");
              }}
            >
              Cancel pending upload
            </button>
          )}
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {Object.entries({
            login: "Email sign-in link",
            restore: "Restore private backup",
            save: "Upload full backup",
            legacy: "Import old cloud record",
            logout: "Sign out",
          }).map(([key, label]) => (
            <button key={key} onClick={() => cloud(key)}>
              {label}
            </button>
          ))}
        </details>
      )}
      <p role="status">{status}</p>
    </section>
  );
}
