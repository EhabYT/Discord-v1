const assert = require('assert');
const path = require('path');
const { createCanvas, loadImage } = require(require.resolve('@napi-rs/canvas', {
    paths: [__dirname, path.resolve(__dirname, '../../packages/shared')],
}));
const { storageConfig, normalizeAvatar, uploadAvatar, deleteAvatar } = require(require.resolve('eb-bot-shared/services/account-avatars', {
    paths: [__dirname, path.resolve(__dirname, '../../apps/api')],
}));

(async () => {
    const old = { ...process.env };
    process.env.SUPABASE_URL = 'https://project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only-key';
    process.env.SUPABASE_AVATAR_BUCKET = 'avatars';
    assert.deepStrictEqual(storageConfig(), {
        baseUrl: 'https://project.supabase.co', serviceKey: 'test-only-key', bucket: 'avatars',
    });
    process.env.SUPABASE_URL = 'http://project.supabase.co';
    assert.strictEqual(storageConfig(), null, 'storage must require HTTPS');
    process.env.SUPABASE_URL = 'https://project.supabase.co';

    const source = createCanvas(800, 400);
    const context = source.getContext('2d');
    context.fillStyle = '#22d3ee'; context.fillRect(0, 0, 800, 400);
    const normalized = await normalizeAvatar(source.toBuffer('image/png'));
    assert(normalized.length > 100);
    const decoded = await loadImage(normalized);
    assert.strictEqual(decoded.width, 512);
    assert.strictEqual(decoded.height, 512);
    await assert.rejects(normalizeAvatar(Buffer.from('not an image')), /valid image|up to 2 MiB/);
    await assert.rejects(normalizeAvatar(Buffer.alloc(2 * 1024 * 1024 + 1)), /2 MiB/);

    const calls = [];
    const directClient = {
        async post(url, body, opts) { calls.push({ method: 'POST', url, body, opts }); return { data: { Key: 'ok' } }; },
        async delete(url, opts) { calls.push({ method: 'DELETE', url, opts }); return { data: {} }; },
    };
    const uploaded = await uploadAvatar('acct-123', normalized, directClient);
    assert.match(uploaded.objectKey, /^acct-123\/[0-9a-f-]{36}\.png$/);
    assert.strictEqual(uploaded.publicUrl, `https://project.supabase.co/storage/v1/object/public/avatars/${uploaded.objectKey.split('/').map(encodeURIComponent).join('/')}`);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].opts.headers['Content-Type'], 'image/png');
    assert.strictEqual(calls[0].opts.headers.Authorization, 'Bearer test-only-key');

    assert.strictEqual(await deleteAvatar(uploaded.objectKey, directClient), true);
    assert.strictEqual(calls[1].method, 'DELETE');
    assert.deepStrictEqual(calls[1].opts.data, { prefixes: [uploaded.objectKey] });

    // Missing bucket triggers bucket creation and retries upload once
    const retryCalls = [];
    let attempt = 0;
    const missingBucketClient = {
        async post(url, body) {
            retryCalls.push({ url, body });
            if (url.includes('/storage/v1/object/')) {
                attempt += 1;
                if (attempt === 1) {
                    const err = new Error('Bucket not found');
                    err.response = { status: 404, data: { message: 'Bucket not found' } };
                    throw err;
                }
            }
            return { data: {} };
        },
    };
    const retried = await uploadAvatar('acct-456', normalized, missingBucketClient);
    assert.match(retried.objectKey, /^acct-456\/[0-9a-f-]{36}\.png$/);
    assert.strictEqual(retryCalls.length, 3);
    assert(retryCalls[1].url.endsWith('/storage/v1/bucket'));
    assert.strictEqual(retryCalls[1].body.public, true);

    // Non-bucket upstream failures map cleanly to AVATAR_STORAGE_UNAVAILABLE
    const failingClient = {
        async post() {
            const err = new Error('Forbidden');
            err.response = { status: 403, data: { message: 'Forbidden' } };
            throw err;
        },
    };
    await assert.rejects(
        uploadAvatar('acct-789', normalized, failingClient),
        err => err.code === 'AVATAR_STORAGE_UNAVAILABLE',
    );

    for (const key of Object.keys(process.env)) if (!(key in old)) delete process.env[key];
    Object.assign(process.env, old);
    console.log('Account avatar validation tests passed.');
})().catch(err => { console.error(err); process.exit(1); });
