import * as DocumentPicker from 'expo-document-picker';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from '../../lib/upload';
import type { PickedFile } from '../../types';
import { formatBytes } from './result';

export function toPickedFile(asset: DocumentPicker.DocumentPickerAsset): PickedFile {
  const size = typeof asset.size === 'number' && Number.isFinite(asset.size) && asset.size >= 0 ? asset.size : undefined;
  return {
    uri: asset.uri,
    name: asset.name,
    mimeType: asset.mimeType || undefined,
    size,
    file: asset.file,
  };
}

/** Um arquivo só, de qualquer tipo. `null` quando a pessoa fecha o seletor. */
export async function pickFile(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    multiple: false,
    copyToCacheDirectory: true,
    // Na web, sem isso o seletor lê o arquivo inteiro para base64 antes de devolver.
    base64: false,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) return null;
  return toPickedFile(result.assets[0]);
}

/** Acima do limite do app: mensagem; tamanho desconhecido passa (o servidor decide). */
export function tooLargeMessage(file: PickedFile): string | null {
  if (file.size === undefined || file.size <= MAX_UPLOAD_BYTES) return null;
  return `"${file.name}" tem ${formatBytes(file.size)}. O app analisa arquivos de até ${MAX_UPLOAD_MB} MB.`;
}
