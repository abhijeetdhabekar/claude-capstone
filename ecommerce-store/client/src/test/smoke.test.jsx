import { screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import Header from '../components/Header';
import { renderWithProviders, testUser } from './utils';

describe('frontend test harness smoke', () => {
  it('shows Login for a guest', () => {
    renderWithProviders(<Header />);
    expect(screen.getByRole('link', { name: 'Login' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Logout' })).not.toBeInTheDocument();
  });

  it('shows Logout and Orders for a logged-in user', () => {
    renderWithProviders(<Header />, { user: testUser });
    expect(screen.getByRole('button', { name: 'Logout' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Orders' })).toBeInTheDocument();
  });
});
