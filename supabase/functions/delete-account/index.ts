// Deletes the caller's account and personal files. Refused while money is held in
// escrow or a job is in progress, so nobody can walk away from an active contract.
import { admin, caller, HttpError, json, serve } from "../_shared/util.ts";

serve(async (req) => {
  const me = await caller(req);
  const { data: active } = await admin.from("projects").select("id")
    .or(`owner_id.eq.${me.id},awarded_to.eq.${me.id}`).eq("status", "awarded").limit(1);
  if (active?.length) throw new HttpError(409, "You have a job in progress. Finish it, or contact support, before deleting your account.");

  for (const bucket of ["project-photos", "work-photos", "verification-docs"]) {
    const { data: files } = await admin.storage.from(bucket).list(me.id, { limit: 1000 });
    if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${me.id}/${f.name}`));
  }
  const { error } = await admin.auth.admin.deleteUser(me.id); // cascades to profile, projects, quotes, messages
  if (error) throw new HttpError(500, error.message);
  return json({ deleted: true });
});
