import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import { MotionConfig } from 'framer-motion';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('renders product identity, interactive preview tabs, and investigative disclaimer', async () => {
    render(
      <MotionConfig reducedMotion="always">
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </MotionConfig>
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /Connecting Digital Evidence/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/does not automatically determine legal guilt/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/SHA-256 Post-Intake Integrity/i)).toBeInTheDocument();

    // Verify interactive hero product preview tabs switch cleanly
    fireEvent.click(screen.getByRole('button', { name: /Timeline/i }));
    expect(await screen.findByText(/Undated slip note kept separate/i)).toBeInTheDocument();
  });
});
