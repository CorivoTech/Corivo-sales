import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Badge, EmptyState, StatCard } from '@/components/ui/common';
import { ToastProvider } from '@/components/ui/Toast';
import { DataProvider } from '@/data/DataContext';
import { AuthProvider } from '@/auth/AuthContext';
import { Login } from '@/pages/Login';
import { useAuth } from '@/auth/AuthContext';

interface Row { id: string; name: string; status: string; }
const data: Row[] = Array.from({ length: 15 }, (_, i) => ({ id: String(i), name: `Lead ${i + 1}`, status: i % 2 ? 'New' : 'Qualified' }));
const columns: Column<Row>[] = [
  { key: 'name', header: 'Name', sortValue: (r) => r.name, render: (r) => r.name },
  { key: 'status', header: 'Status', render: (r) => <Badge>{r.status}</Badge> },
];

describe('Shared UI components', () => {
  it('renders badges, stat cards and empty states', () => {
    render(<><Badge tone="green">Qualified</Badge><StatCard label="Leads" value={12} /><EmptyState title="Nothing here" description="Try again later" /></>);
    expect(screen.getByText('Qualified')).toBeInTheDocument();
    expect(screen.getByText('Leads')).toBeInTheDocument();
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });
});

describe('DataTable', () => {
  it('renders rows and paginates', () => {
    render(<DataTable data={data} columns={columns} rowKey={(r) => r.id} pageSize={10} />);
    expect(screen.getByText('Lead 1')).toBeInTheDocument();
    expect(screen.queryByText('Lead 12')).not.toBeInTheDocument();
    expect(screen.getByText(/Showing/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Next page'));
    expect(screen.getByText('Lead 12')).toBeInTheDocument();
  });

  it('filters rows using search', async () => {
    render(<DataTable data={data} columns={columns} rowKey={(r) => r.id} searchKeys={[(r) => r.name]} searchPlaceholder="Search" />);
    await userEvent.type(screen.getByPlaceholderText('Search'), 'Lead 7');
    expect(screen.getByText('Lead 7')).toBeInTheDocument();
    expect(screen.queryByText('Lead 1')).not.toBeInTheDocument();
  });

  it('shows an empty state when no records', () => {
    render(<DataTable data={[]} columns={columns} rowKey={(r) => r.id} emptyTitle="No leads yet" />);
    expect(screen.getByText('No leads yet')).toBeInTheDocument();
  });
});

describe('Authentication flow', () => {
  beforeEach(() => localStorage.clear());

  const renderLogin = () => render(
    <MemoryRouter>
      <ToastProvider>
        <DataProvider>
          <AuthProvider>
            <Login />
          </AuthProvider>
        </DataProvider>
      </ToastProvider>
    </MemoryRouter>,
  );

  it('renders sign-in form and demo accounts', () => {
    renderLogin();
    expect(screen.getByText('Sign in to your workspace')).toBeInTheDocument();
    expect(screen.getByText(/Demo accounts/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('you@corivo.demo')).toBeInTheDocument();
  });

  it('shows an error for invalid credentials', async () => {
    renderLogin();
    await userEvent.type(screen.getByPlaceholderText('you@corivo.demo'), 'nobody@example.com');
    await userEvent.type(screen.getByPlaceholderText('••••••••'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByText(/No account found/)).toBeInTheDocument();
  });

  it('exposes password reset state', async () => {
    renderLogin();
    await userEvent.click(screen.getByText('Forgot password?'));
    expect(screen.getByText('Reset password')).toBeInTheDocument();
  });
});

describe('Permission hook', () => {
  it('reports no permissions without a user', () => {
    const Probe = () => { const { can, isAuthenticated } = useAuth(); return <span>{`${isAuthenticated}-${can('audit:view')}`}</span>; };
    render(<ToastProvider><DataProvider><AuthProvider><Probe /></AuthProvider></DataProvider></ToastProvider>);
    expect(screen.getByText('false-false')).toBeInTheDocument();
  });
});
