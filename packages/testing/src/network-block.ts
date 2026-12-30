import { Socket } from 'node:net';

const LOCAL_HOSTS = new Set(['localhost', '::1', '::', '0.0.0.0']);

/** Returns true when the host refers to the local machine. */
export function isLocalHost({ host }: { readonly host: string }): boolean {
    return LOCAL_HOSTS.has(host) || /^(::ffff:)?127(\.\d{1,3}){3}$/.test(host);
}

interface ConnectTarget {
    readonly host?: unknown;
    readonly path?: unknown;
}

/** Extracts the remote host from any of the `Socket#connect` call shapes. */
function readHost({ args }: { readonly args: readonly unknown[] }): string | undefined {
    const first: unknown = Array.isArray(args[0]) ? args[0][0] : args[0];
    if (typeof first === 'object' && first !== null) {
        const { host, path } = first as ConnectTarget;
        if (typeof path === 'string') return undefined;
        return typeof host === 'string' ? host : 'localhost';
    }
    // Unix socket path
    if (typeof first === 'string' && Number.isNaN(Number(first))) return undefined;
    return typeof args[1] === 'string' ? args[1] : 'localhost';
}

const INSTALLED = Symbol.for('aluplast.network-block');

/** Patches TCP connections (including `fetch`) so only local hosts are reachable. */
export function installNetworkBlock(): void {
    const state = globalThis as { [INSTALLED]?: boolean };
    if (state[INSTALLED]) return;
    state[INSTALLED] = true;

    const original = Socket.prototype.connect as (this: Socket, ...args: unknown[]) => Socket;
    const guarded = function (this: Socket, ...args: unknown[]): Socket {
        const host = readHost({ args });
        if (host !== undefined && !isLocalHost({ host })) {
            throw new Error(`Network access blocked in tests: ${host}`);
        }
        return original.apply(this, args);
    };
    Socket.prototype.connect = guarded as typeof Socket.prototype.connect;
}
