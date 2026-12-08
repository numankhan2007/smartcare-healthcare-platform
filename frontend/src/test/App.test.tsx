import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

describe('SmartCare Frontend UI', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (String(url).includes('/api/v1/gateway/status')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ gateway: 'UP', services: { 'user-service': 'UP' } }),
          });
        }
        if (String(url).includes('/api/v1/doctors/specializations')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () => JSON.stringify(['Cardiologist', 'Neurologist']),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => JSON.stringify([]),
        });
      })
    );
  });

  it('renders minimal overview with voice navigator, toggleable GIF backdrop, and gateway status', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { level: 1, name: /clear guidance from symptoms/i })).toBeInTheDocument();
    expect(await screen.findByText('user-service')).toBeInTheDocument();

    const motionBtn = screen.getByRole('button', { name: /pause hero ambient waves/i });
    fireEvent.click(motionBtn);
    expect(screen.getByRole('button', { name: /play hero ambient waves/i })).toBeInTheDocument();

    expect(screen.getByLabelText(/voice or quick navigation command/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /assess symptoms/i })).toBeInTheDocument();
  });

  it('renders symptom triage form with accessible fields and severity choices', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/symptoms']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { level: 1, name: /ai symptom assessment/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/describe your symptoms/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /analyze symptoms/i })).toBeInTheDocument();
  });

  it('loads sample lab report in report analyzer and toggles password visibility on auth page', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reports']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /load sample cbc & lipid report/i }));
    const textarea = screen.getByLabelText(/or paste lab report text/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('Hemoglobin');

    fireEvent.click(screen.getByRole('link', { name: /sign in/i }));
    const pwdInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
    expect(pwdInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(pwdInput.type).toBe('text');
  });

  it('renders nearby hospital OpenStreetMap view, radar toggle, and filters', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/hospitals']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { level: 1, name: /nearby hospitals & doctors/i })).toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'Neurologist' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /openstreetmap interactive map of nearby hospitals/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /proximity radar/i }));
    expect(screen.getByRole('img', { name: /relative distance map of nearby hospitals/i })).toBeInTheDocument();
  });
});
