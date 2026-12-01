export interface Attachment {
  name: string;
  data: string;
  role?: string;
}
export const maxEvidence = 3 * 1024 * 1024;
export function readAttachments(value: unknown): Attachment[] {
  if (!Array.isArray(value) || value.length > 12) throw Error('Dozvoljeno je najviše 12 priloga.');
  const names = new Set<string>();
  let total = 0;
  return value.map((v) => {
    if (
      !v ||
      typeof v.name !== 'string' ||
      !v.name.trim() ||
      v.name.length > 150 ||
      /[\\/\x00-\x1f]/.test(v.name) ||
      ['.', '..'].includes(v.name) ||
      names.has(v.name) ||
      (v.role !== undefined && (typeof v.role !== 'string' || v.role.length>100)) ||
      typeof v.data !== 'string' ||
      v.data.length > (4 * maxEvidence) / 3 ||
      v.data.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(v.data)
    )
      throw Error('Provjeri naziv i sadržaj priloga.');
    names.add(v.name);
    total += atob(v.data).length;
    if (total > maxEvidence) throw Error('Svi prilozi zajedno mogu zauzeti do 3 MiB.');
    return { name: v.name, data: v.data, ...(v.role ? {role:v.role} : {}) };
  });
}
export async function encodeEvidence(f: File): Promise<Attachment> {
  if (f.size > maxEvidence) throw Error('Za prilog odaberi datoteku do 3 MiB.');
  const bytes = new Uint8Array(await f.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384)
    binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return { name: f.name, data: btoa(binary) };
}
