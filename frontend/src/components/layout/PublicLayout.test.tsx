import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from '../../contexts/ThemeContext';
import { AuthContext } from '../../hooks/useAuth';
import { PublicLayout } from './PublicLayout';

const unauthValue = {
  user: null,
  session: null,
  loading: false,
  isConfigured: true,
  signOut: async () => {},
};

describe('PublicLayout Navbar', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders single-line desktop nav links, compact theme switcher, and auth links', () => {
    render(
      <MotionConfig reducedMotion="always">
        <ThemeProvider>
          <AuthContext.Provider value={unauthValue}>
            <MemoryRouter initialEntries={['/']}>
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<div>Content</div>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthContext.Provider>
        </ThemeProvider>
      </MotionConfig>
    );

    const privacyLink = screen.getByRole('link', { name: 'Privacy & Integrity' });
    const signInLink = screen.getByRole('link', { name: 'Sign In' });
    const createAccountLink = screen.getByRole('link', { name: /Create Account/i });

    expect(privacyLink).toHaveClass('whitespace-nowrap');
    expect(signInLink).toHaveClass('whitespace-nowrap');
    expect(createAccountLink).toHaveClass('whitespace-nowrap');

    // Verify theme switcher buttons exist and toggle cleanly inside navbar
    const lightButtons = screen.getAllByRole('button', { name: /Light theme/i });
    fireEvent.click(lightButtons[0]);
    expect(document.documentElement.dataset.theme).toBe('light');

    // Verify mobile menu drawer opens & closes
    const menuToggle = screen.getByRole('button', { name: /Open navigation menu/i });
    fireEvent.click(menuToggle);
    expect(screen.getByRole('button', { name: /Close navigation menu/i })).toBeInTheDocument();
  });
});
