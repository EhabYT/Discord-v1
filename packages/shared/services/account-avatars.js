const crypto = require('crypto');
const axios = require('axios');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

function storageConfig() {
    const baseUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
    const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const bucket = String(process.env.SUPABASE_AVATAR_BUCKET || 'avatars').trim();
    try {
        const parsed = new URL(baseUrl);
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !serviceKey || !/^[a-z0-9_-]{1,63}$/i.test(bucket)) return null;
        return { baseUrl: parsed.origin, serviceKey, bucket };
    } catch { return null; }
}

async function normalizeAvatar(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 16 || buffer.length > 2 * 1024 * 1024) {
        throw Object.assign(new Error('Avatar must be an image up to 2 MiB'), { code: 'AVATAR_INVALID' });
    }
    let image;
    try { image = await loadImage(buffer); }
    catch { throw Object.assign(new Error('Avatar is not a valid image'), { code: 'AVATAR_INVALID' }); }
    if (!image.width || !image.height || image.width > 4096 || image.height > 4096
        || image.width * image.height > 16_000_000) {
        throw Object.assign(new Error('Avatar dimensions are too large'), { code: 'AVATAR_INVALID' });
    }
    const size = Math.min(image.width, image.height);
    const sourceX = Math.floor((image.width - size) / 2);
    const sourceY = Math.floor((image.height - size) / 2);
    const canvas = createCanvas(512, 512);
    const context = canvas.getContext('2d');
    context.drawImage(image, sourceX, sourceY, size, size, 0, 0, 512, 512);
    return canvas.toBuffer('image/png');
}

function isBucketMissingError(err) {
    const status = err?.response?.status;
    const raw = JSON.stringify(err?.response?.data || err?.message || '').toLowerCase();
    return (status === 400 || status === 404) && (raw.includes('bucket') || raw.includes('not found'));
}

async function ensureAvatarBucket(config, client = axios) {
    try {
        await client.post(`${config.baseUrl}/storage/v1/bucket`, {
            id: config.bucket,
            name: config.bucket,
            public: true,
            file_size_limit: 2 * 1024 * 1024,
            allowed_mime_types: ['image/png', 'image/jpeg', 'image/webp'],
        }, {
            headers: {
                Authorization: `Bearer ${config.serviceKey}`,
                apikey: config.serviceKey,
                'Content-Type': 'application/json',
            },
            timeout: 10_000,
        });
        return true;
    } catch (err) {
        if (err?.response?.status === 409) return true;
        return false;
    }
}

async function postAvatarObject(config, encodedKey, normalizedBuffer, client = axios) {
    await client.post(`${config.baseUrl}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodedKey}`, normalizedBuffer, {
        headers: {
            Authorization: `Bearer ${config.serviceKey}`,
            apikey: config.serviceKey,
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=31536000, immutable',
            'x-upsert': 'false',
        },
        maxBodyLength: 600_000,
        timeout: 15_000,
    });
}

async function uploadAvatar(accountId, normalizedBuffer, client = axios) {
    const config = storageConfig();
    if (!config) throw Object.assign(new Error('Avatar storage is not configured'), { code: 'AVATAR_STORAGE_UNAVAILABLE' });
    const objectKey = `${accountId}/${crypto.randomUUID()}.png`;
    const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/');
    try {
        await postAvatarObject(config, encodedKey, normalizedBuffer, client);
    } catch (err) {
        if (isBucketMissingError(err) && await ensureAvatarBucket(config, client)) {
            try {
                await postAvatarObject(config, encodedKey, normalizedBuffer, client);
            } catch {
                throw Object.assign(new Error('Avatar storage is temporarily unavailable'), { code: 'AVATAR_STORAGE_UNAVAILABLE' });
            }
        } else {
            throw Object.assign(new Error('Avatar storage is temporarily unavailable'), { code: 'AVATAR_STORAGE_UNAVAILABLE' });
        }
    }
    return {
        objectKey,
        publicUrl: `${config.baseUrl}/storage/v1/object/public/${encodeURIComponent(config.bucket)}/${encodedKey}`,
    };
}

async function deleteAvatar(objectKey, client = axios) {
    const config = storageConfig();
    if (!config || !objectKey) return false;
    await client.delete(`${config.baseUrl}/storage/v1/object/${encodeURIComponent(config.bucket)}`, {
        headers: { Authorization: `Bearer ${config.serviceKey}`, apikey: config.serviceKey },
        data: { prefixes: [objectKey] },
        timeout: 10_000,
    });
    return true;
}

module.exports = { storageConfig, normalizeAvatar, uploadAvatar, deleteAvatar, ensureAvatarBucket };
