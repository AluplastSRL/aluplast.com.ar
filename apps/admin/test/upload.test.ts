import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { uploadMedia } from '../src/features/media/media.api.ts';
import * as client from '../src/lib/api-client.ts';

vi.mock('../src/lib/api-client.ts');

/** Request of the browser that the test moves forward by hand. */
class FakeRequest {
    static last: FakeRequest;
    upload: { onprogress?: (event: { loaded: number; total: number }) => void } = {};
    onabort?: () => void;
    onloadend?: () => void;
    open = vi.fn();
    send = vi.fn();
    abort = vi.fn(() => {
        this.onabort?.();
        this.onloadend?.();
    });
    constructor() {
        FakeRequest.last = this;
    }
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('XMLHttpRequest', FakeRequest);
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('an upload can take long, but not stay still', async () => {
    vi.mocked(client.apiRequest).mockResolvedValue({
        media: { id: 'a' },
        upload: { method: 'PUT', url: 'http://localhost:4324/x', fields: {} }
    });
    const upload = uploadMedia({
        file: new File(['x'], 'foto.png', { type: 'image/png' }),
        kind: 'image',
        altText: null,
        onProgress: () => undefined,
        signal: new AbortController().signal
    });
    const result = expect(upload).rejects.toMatchObject({ code: 'network' });
    await vi.advanceTimersByTimeAsync(0);
    const request = FakeRequest.last;

    for (let minute = 1; minute <= 5; minute += 1) {
        await vi.advanceTimersByTimeAsync(50_000);
        request.upload.onprogress?.({ loaded: minute, total: 10 });
    }
    const early = request.abort.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);

    expect(early).toBe(0);
    expect(request.abort).toHaveBeenCalledOnce();
    await result;
});
