import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from './Login';
import { I18nProvider } from '@/lib/i18n';
import { ThemeProvider } from '@/lib/theme';
import { AuthProvider } from '@/lib/auth';
import { ToastProvider } from '@/components/ui/toast';

function renderLogin() {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <ToastProvider>
            <MemoryRouter>
              <Login />
            </MemoryRouter>
          </ToastProvider>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe('Login screen', () => {
  it('shows the sign in form and the demo accounts', () => {
    renderLogin();
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeTruthy();
    expect(screen.getByLabelText(/email/i)).toBeTruthy();
    expect(screen.getByText('admin@clinic.demo')).toBeTruthy();
  });
});
