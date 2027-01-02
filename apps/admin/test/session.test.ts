import { describe, expect, it } from 'vitest';
import { panelUserSchema } from '../src/features/session/session.ts';

describe('the signed-in user', () => {
    it('enters with a newer API that names a permission this panel does not know', () => {
        const user = {
            id: '6f9d3c1e-7a42-4b8d-9c55-1f0e2d3c4b5a',
            name: 'Prueba',
            email: 'prueba@example.com',
            role: 'comercial',
            permissions: ['orders:read', 'future:read']
        };

        expect(panelUserSchema.parse(user).permissions).toEqual(['orders:read']);
    });
});
