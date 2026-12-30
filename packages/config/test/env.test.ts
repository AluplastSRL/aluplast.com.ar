import { describe, expect, it } from 'vitest';
import { apiEnvSchema, mediaEnvSchema, parseEnv } from '../src/index.ts';

describe('parseEnv', () => {
    it('applies defaults to the API environment', () => {
        const source = { DATABASE_URL: 'postgres://user:pass@127.0.0.1:5440/db' };

        const parsed = parseEnv({ schema: apiEnvSchema, source });

        expect(parsed).toMatchObject({ PORT: 4324, HOST: '127.0.0.1', LOG_LEVEL: 'info' });
    });

    it('names invalid variables without leaking their values', () => {
        const source = { DATABASE_URL: 'mysql://user:hunter2@host/db' };

        const act = () => parseEnv({ schema: apiEnvSchema, source });

        expect(act).toThrow('Invalid environment variables: DATABASE_URL');
        expect(act).not.toThrow(/hunter2/);
    });

    it('requires a cloud name in cloudinary mode', () => {
        const source = { MEDIA_MODE: 'cloudinary' };

        const act = () => parseEnv({ schema: mediaEnvSchema, source });

        expect(act).toThrow('CLOUDINARY_CLOUD_NAME');
    });
});
