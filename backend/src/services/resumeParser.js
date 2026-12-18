import fs from 'node:fs/promises';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
export async function extractResumeText(path, mimeType) {
  try {
    if (mimeType === 'application/pdf') { const data = await pdf(await fs.readFile(path)); return String(data.text || '').slice(0, 100000); }
    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') { const data = await mammoth.extractRawText({ path }); return String(data.value || '').slice(0, 100000); }
  } catch (error) { console.warn('Resume text extraction failed:', error.message); }
  return '';
}
