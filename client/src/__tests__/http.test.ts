import { api, setUnauthorizedHandler } from '../api/http';

describe('api wrapper', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('logs the user out when any API call returns 401', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Please log in' }), { status: 401 })));
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await expect(api('/orders')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});
