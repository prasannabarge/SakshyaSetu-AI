import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from './ThemeContext';
import { ThemeSwitcher } from '../components/common/ThemeSwitcher';

describe('ThemeProvider & ThemeSwitcher', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('dark');
  });

  it('defaults to dark neon theme and persists switching across Light, System, and Dark', () => {
    render(
      <MotionConfig reducedMotion="always">
        <ThemeProvider>
          <ThemeSwitcher idSuffix="test" />
        </ThemeProvider>
      </MotionConfig>
    );

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Switch to Light
    fireEvent.click(screen.getByRole('button', { name: /Light theme/i }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('sakshyasetu-theme')).toBe('light');

    // Switch to System (mocked dark matchMedia)
    fireEvent.click(screen.getByRole('button', { name: /System theme/i }));
    expect(window.localStorage.getItem('sakshyasetu-theme')).toBe('system');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
