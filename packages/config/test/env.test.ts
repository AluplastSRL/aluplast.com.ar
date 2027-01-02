import { describe, expect, it } from 'vitest';
import {
    adminEnvSchema,
    apiEnvSchema,
    mediaEnvSchema,
    parseEnv,
    webEnvSchema
} from '../src/index.ts';

const required = {
    AUTH_SECRET: 'x'.repeat(32),
    API_URL: 'http://localhost:4324',
    ADMIN_URL: 'http://localhost:4323',
    WEB_URL: 'http://localhost:4321',
    DESIGN_URL: 'http://localhost:4322'
};

describe('parseEnv', () => {
    it('applies defaults to the API environment', () => {
        const source = { ...required, DATABASE_URL: 'postgres://user:pass@127.0.0.1:5440/db' };

        const parsed = parseEnv({ schema: apiEnvSchema, source });

        expect(parsed).toMatchObject({ PORT: 4324, HOST: '127.0.0.1', LOG_LEVEL: 'info' });
    });

    it('requires the address of the API in the panel', () => {
        const parse = (source: Record<string, string>) => () =>
            parseEnv({ schema: adminEnvSchema, source });

        expect(parse({ API_URL: 'https://api.example.com' })()).toEqual({
            API_URL: 'https://api.example.com'
        });
        expect(parse({})).toThrow('API_URL');
        expect(parse({ API_URL: 'javascript:alert(1)' })).toThrow('API_URL');
    });

    it('requires the addresses that the institutional site uses', () => {
        const source = {
            API_URL: 'https://api.example.com',
            DESIGN_URL: 'https://d.example.com',
            WEB_URL: 'https://www.example.com'
        };

        expect(parseEnv({ schema: webEnvSchema, source })).toEqual({
            ...source,
            ALLOW_INDEXING: false,
            API_CACHE_SECONDS: 60
        });
        expect(() => parseEnv({ schema: webEnvSchema, source: {} })).toThrow(
            'API_URL, DESIGN_URL, WEB_URL'
        );
    });

    it('takes out the final slash of an address and rejects a path', () => {
        const parse = (API_URL: string) =>
            parseEnv({ schema: adminEnvSchema, source: { API_URL } }).API_URL;

        expect(parse('https://api.example.com/')).toBe('https://api.example.com');
        expect(() => parse('https://example.com/api')).toThrow('API_URL');
        expect(() => parse('https://user:pass@example.com')).toThrow('API_URL');
    });

    it('requires a long key for the sites', () => {
        const source = { ...required, DATABASE_URL: 'postgres://user:pass@127.0.0.1:5440/db' };
        const parse = (SITE_KEY: string) => () =>
            parseEnv({ schema: apiEnvSchema, source: { ...source, SITE_KEY } });

        expect(parse('k'.repeat(32))().SITE_KEY).toHaveLength(32);
        expect(parse('short')).toThrow('SITE_KEY');
        expect(parse(`${'k'.repeat(32)} `)).toThrow('SITE_KEY');
    });

    it('does not let the site take its visits out of every limit', () => {
        const source = { ...required, SITE_KEY: 'k'.repeat(32) };
        const parse = (values = {}) =>
            parseEnv({ schema: webEnvSchema, source: { ...source, ...values } });

        expect(() => parse()).toThrow('CLIENT_IP_HEADER');
        expect(parse({ CLIENT_IP_HEADER: 'x-real-ip' }).CLIENT_IP_HEADER).toBe('x-real-ip');
    });

    it('reads the recipients as a list and rejects invalid addresses', () => {
        const source = { ...required, DATABASE_URL: 'postgres://user:pass@127.0.0.1:5440/db' };
        const parse = (ORDER_NOTIFICATION_EMAILS?: string) =>
            parseEnv({ schema: apiEnvSchema, source: { ...source, ORDER_NOTIFICATION_EMAILS } });

        expect(parse().ORDER_NOTIFICATION_EMAILS).toEqual([]);
        expect(parse('a@example.com, b@example.com').ORDER_NOTIFICATION_EMAILS).toEqual([
            'a@example.com',
            'b@example.com'
        ]);
        expect(() => parse('a@example.com,b')).toThrow('ORDER_NOTIFICATION_EMAILS');
    });

    it('names invalid variables without leaking their values', () => {
        const source = { ...required, DATABASE_URL: 'mysql://user:hunter2@host/db' };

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
