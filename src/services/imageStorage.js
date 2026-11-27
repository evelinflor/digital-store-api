const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { appUrl, uploadDir } = require('../config/env');

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB por imagem
const MEDIA_PREFIX = `${appUrl}/media/`;

// Os primeiros bytes de um arquivo identificam o seu formato real.
function detectExtension(buffer) {
  const startsWith = (bytes) => buffer.subarray(0, bytes.length).equals(Buffer.from(bytes));
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith([0xff, 0xd8, 0xff])) return 'jpg';
  if (
    buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
    buffer.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

const TYPES = { 'image/png': 'png', 'image/jpg': 'jpg', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/**
 * Converte o texto base64 em bytes e confere se é mesmo uma imagem aceita.
 * @returns {{buffer: Buffer, extension: string} | {error: string}}
 */
function decodeImage(content, type) {
  if (typeof content !== 'string' || !content) return { error: 'content é obrigatório (base64)' };
  if (type !== undefined && !Object.hasOwn(TYPES, type)) {
    return { error: `type deve ser um destes: ${Object.keys(TYPES).join(', ')}` };
  }

  // Aceita também o formato "data:image/png;base64,....".
  const base64 = content.replace(/^data:[\w/+.-]+;base64,/, '').replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return { error: 'content não é um base64 válido' };

  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_BYTES) return { error: 'a imagem passa de 5 MB' };

  const extension = detectExtension(buffer);
  if (!extension) return { error: 'content não é uma imagem PNG, JPEG ou WEBP' };
  if (type !== undefined && TYPES[type] !== extension) {
    return { error: 'type não corresponde ao conteúdo da imagem' };
  }
  return { buffer, extension };
}

const isUrl = (text) => /^https?:\/\//i.test(text);

/** Endereço público de uma imagem a partir do caminho salvo no banco. */
const toPublicUrl = (storedPath) => (isUrl(storedPath) ? storedPath : `${MEDIA_PREFIX}${storedPath}`);

/** Grava a imagem no disco e devolve o caminho relativo. */
async function save(productId, { buffer, extension }) {
  const relativePath = `products/${productId}/${crypto.randomUUID()}.${extension}`;
  const fullPath = path.join(uploadDir, relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return relativePath;
}

/** Apaga arquivos salvos. URLs externas e caminhos fora da pasta são ignorados. */
async function removeFiles(storedPaths) {
  await Promise.all(
    storedPaths
      .filter((storedPath) => !isUrl(storedPath))
      .map(async (storedPath) => {
        const fullPath = path.resolve(uploadDir, storedPath);
        if (!fullPath.startsWith(uploadDir + path.sep)) return;
        try {
          await fs.rm(fullPath, { force: true });
        } catch (error) {
          // O registro já foi removido do banco: apenas avisa no log.
          console.error(`Não foi possível apagar ${storedPath}:`, error.message);
        }
      }),
  );
}

module.exports = { MEDIA_PREFIX, decodeImage, isUrl, toPublicUrl, save, removeFiles };
