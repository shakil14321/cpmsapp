import { describe, expect, it } from '@jest/globals';

import { applyApiPathPrefix, resolveMediaUrlFor } from '../media-url';

const LAN = { apiOrigin: 'http://192.168.1.50:8000', apiPathPrefix: '' };
const PREFIXED = { apiOrigin: 'https://poms.example.com', apiPathPrefix: '/poms' };
const WEB = { apiOrigin: '', apiPathPrefix: '' };

describe('resolveMediaUrlFor', () => {
  it('rebases an echoed loopback origin onto the configured API origin', () => {
    expect(
      resolveMediaUrlFor(
        'http://127.0.0.1:8000/api/v1/orders/7/images/3/generated-image/',
        LAN,
      ),
    ).toBe(
      'http://192.168.1.50:8000/api/v1/orders/7/images/3/generated-image/',
    );
  });

  it('rebases localhost and an unrelated LAN host', () => {
    const path = '/api/v1/orders/7/images/3/original-image/';
    expect(resolveMediaUrlFor(`http://localhost:8000${path}`, LAN)).toBe(
      `http://192.168.1.50:8000${path}`,
    );
    expect(resolveMediaUrlFor(`http://192.168.1.99:8000${path}`, LAN)).toBe(
      `http://192.168.1.50:8000${path}`,
    );
  });

  it('resolves a relative path against the configured origin', () => {
    expect(
      resolveMediaUrlFor('/api/v1/orders/7/original-image/', LAN),
    ).toBe('http://192.168.1.50:8000/api/v1/orders/7/original-image/');
  });

  it('keeps a relative path relative on a web build without an origin', () => {
    expect(resolveMediaUrlFor('/api/v1/orders/7/original-image/', WEB)).toBe(
      '/api/v1/orders/7/original-image/',
    );
    expect(
      resolveMediaUrlFor('http://localhost:8000/api/v1/orders/7/original-image/', WEB),
    ).toBe('/api/v1/orders/7/original-image/');
  });

  it('preserves an external CDN URL and its query string', () => {
    const cdn = 'https://cdn.example.com/images/card.png?token=abc&size=2';
    expect(resolveMediaUrlFor(cdn, LAN)).toBe(cdn);
    expect(resolveMediaUrlFor(cdn, PREFIXED)).toBe(cdn);
  });

  it('never rewrites non-http URLs', () => {
    const data = 'data:image/png;base64,iVBORw0KGgo=';
    expect(resolveMediaUrlFor(data, LAN)).toBe(data);
    expect(resolveMediaUrlFor('file:///tmp/card.png', LAN)).toBe(
      'file:///tmp/card.png',
    );
  });

  it('keeps the cache-busting query and escaped characters untouched', () => {
    const url =
      'http://127.0.0.1:8000/api/v1/orders/7/images/3/generated-image/?v=2026-12-08T10%3A30%3A00Z';
    expect(resolveMediaUrlFor(url, LAN)).toBe(
      'http://192.168.1.50:8000/api/v1/orders/7/images/3/generated-image/?v=2026-12-08T10%3A30%3A00Z',
    );
  });

  it('inserts a deployment path prefix exactly once', () => {
    expect(resolveMediaUrlFor('/api/v1/orders/7/original-image/', PREFIXED)).toBe(
      'https://poms.example.com/poms/api/v1/orders/7/original-image/',
    );
    expect(
      resolveMediaUrlFor(
        'https://poms.example.com/poms/api/v1/orders/7/original-image/',
        PREFIXED,
      ),
    ).toBe('https://poms.example.com/poms/api/v1/orders/7/original-image/');
  });

  it('leaves non-API paths on the API origin and external paths alone', () => {
    expect(resolveMediaUrlFor('/static/logo.png', LAN)).toBe(
      'http://192.168.1.50:8000/static/logo.png',
    );
    expect(resolveMediaUrlFor('https://other.example/static/logo.png', LAN)).toBe(
      'https://other.example/static/logo.png',
    );
  });
});

describe('applyApiPathPrefix', () => {
  it('is a no-op without a prefix', () => {
    expect(applyApiPathPrefix('/api/v1/x/', '')).toBe('/api/v1/x/');
  });

  it('does not double-prefix', () => {
    expect(applyApiPathPrefix('/poms/api/v1/x/', '/poms')).toBe('/poms/api/v1/x/');
    expect(applyApiPathPrefix('/api/v1/x/', '/poms/')).toBe('/poms/api/v1/x/');
  });
});
