// @vitest-environment jsdom
import { render, screen, cleanup } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';

import App from './app';

beforeAll(() => {
  globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/setup/status')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: { available: false } }),
      } as Response;
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ data: {} }),
    } as Response;
  });
});

afterEach(() => {
  cleanup();
});

describe('App', () => {
  it('should render successfully', () => {
    const { baseElement } = render(
      <BrowserRouter>
        <App />
      </BrowserRouter>,
    );
    expect(baseElement).toBeTruthy();
  });

  it('should render the authentication gateway', async () => {
    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>,
    );
    expect(await screen.findByText(/Sign in/i)).toBeTruthy();
  });
});
