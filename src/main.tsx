import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';

const VaultEditorPage = lazy(() =>
  import('./components/vault/VaultEditorPage').then((m) => ({
    default: m.VaultEditorPage,
  }))
);

function isEditRoute(hash: string): boolean {
  const clean = (hash || '').replace(/^#/, '').split('?')[0].toLowerCase();
  return clean === 'edit' || clean === '/edit';
}

function Root() {
  const [editMode, setEditMode] = useState(() => isEditRoute(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setEditMode(isEditRoute(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (editMode) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-[var(--text-muted)]">
            Loading Vault Studio...
          </div>
        }
      >
        <VaultEditorPage />
      </Suspense>
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
