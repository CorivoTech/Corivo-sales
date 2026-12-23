import { ApiError } from '../lib/http.mjs';
import { getAdminClient } from '../lib/supabase.mjs';

const BUCKET = 'corivo-documents';
const ALLOWED_MIME = new Set([
  'application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);
const MAX_BYTES = 20 * 1024 * 1024;

export function validateFile({ fileName, mimeType, sizeBytes }) {
  if (!fileName || typeof fileName !== 'string' || fileName.length > 255 || /[\\/]/.test(fileName)) {
    throw new ApiError(400, 'Invalid file name', 'INVALID_FILE_NAME');
  }
  if (!ALLOWED_MIME.has(mimeType)) throw new ApiError(400, 'File type not allowed', 'INVALID_FILE_TYPE');
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_BYTES) {
    throw new ApiError(400, 'File must be between 1 byte and 20 MB', 'INVALID_FILE_SIZE');
  }
}

export function buildStoragePath(orgId, fileId, fileName) {
  const safe = fileName.replace(/[^A-Za-z0-9._-]/g, '_');
  return `${orgId}/${fileId}/${safe}`;
}

export async function uploadFile(config, { orgId, userId, buffer, fileName, mimeType, sizeBytes, entity, entityId }) {
  validateFile({ fileName, mimeType, sizeBytes });
  const admin = getAdminClient(config);
  const fileId = crypto.randomUUID();
  const storagePath = buildStoragePath(orgId, fileId, fileName);
  const { error: upErr } = await admin.storage.from(BUCKET).upload(storagePath, buffer, {
    contentType: mimeType, upsert: false,
  });
  if (upErr) throw new ApiError(502, `Storage upload failed: ${upErr.message}`, 'UPLOAD_FAILED');
  const { data, error: dbErr } = await admin.from('attachments').insert({
    id: fileId, organization_id: orgId, entity, entity_id: entityId,
    storage_path: storagePath, file_name: fileName, mime_type: mimeType,
    size_bytes: sizeBytes, uploaded_by: userId,
  }).select().single();
  if (dbErr) {
    await admin.storage.from(BUCKET).remove([storagePath]);
    throw new ApiError(500, 'Failed to record attachment metadata', 'METADATA_FAILED');
  }
  return data;
}

export async function signedDownloadUrl(config, { attachmentId, orgId, userId, isAdmin }) {
  const admin = getAdminClient(config);
  const { data, error } = await admin.from('attachments').select('*').eq('id', attachmentId).eq('organization_id', orgId).single();
  if (error || !data) throw new ApiError(404, 'Attachment not found', 'NOT_FOUND');
  if (!isAdmin && data.uploaded_by !== userId) throw new ApiError(403, 'Access denied', 'FORBIDDEN');
  const { data: signed, error: sErr } = await admin.storage.from(BUCKET).createSignedUrl(data.storage_path, 120);
  if (sErr) throw new ApiError(502, 'Unable to generate download URL', 'SIGN_FAILED');
  return { attachment: data, url: signed.signedUrl, expiresInSeconds: 120 };
}

export async function deleteFile(config, { attachmentId, orgId, userId, isAdmin }) {
  const admin = getAdminClient(config);
  const { data, error } = await admin.from('attachments').select('*').eq('id', attachmentId).eq('organization_id', orgId).single();
  if (error || !data) throw new ApiError(404, 'Attachment not found', 'NOT_FOUND');
  if (!isAdmin && data.uploaded_by !== userId) throw new ApiError(403, 'Access denied', 'FORBIDDEN');
  await admin.storage.from(BUCKET).remove([data.storage_path]);
  await admin.from('attachments').delete().eq('id', data.id);
  return { deleted: true };
}
