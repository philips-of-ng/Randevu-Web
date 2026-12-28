import React, { useState } from 'react';
import BrandPill from './BrandPill';
import DarkOutlineButton from './DarkOutlineButton';
import GlowRedButton from './GlowRedButton';
import { useNavigate } from 'react-router-dom';

export const Navbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-neutral-900/80 bg-black/85 px-4 py-3 backdrop-blur-xl sm:px-8">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <BrandPill
          onMenuToggle={() => setIsOpen((prev) => !prev)}
        />

        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/events')}
            className="cursor-pointer px-3 py-2 text-sm font-semibold text-neutral-300 transition-colors hover:text-white"
          >
            Browse events
          </button>
          <DarkOutlineButton
            label="Log in"
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                <polyline points="10 17 15 12 10 7" />
                <line x1="15" x2="3" y1="12" y2="12" />
              </svg>
            }
            onClick={() => navigate('/login')}
          />
          <DarkOutlineButton
            label="Sign Up"
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            }
            onClick={() => navigate('/onboarding')}
          />
          <GlowRedButton label="Host an Event" onClick={() => navigate('/onboarding')} />
        </div>

        <div className="flex md:hidden items-center">
          <GlowRedButton
            label="Host"
            className="!px-3 !py-1.5 !text-xs"
            onClick={() => navigate('/onboarding')}
          />
        </div>
      </nav>

      {isOpen && (
        <div className="md:hidden mt-3 pt-3 border-t border-neutral-800 flex flex-col gap-2.5">
          <DarkOutlineButton
            label="Browse events"
            className="w-full justify-center py-2.5"
            onClick={() => { navigate('/events'); setIsOpen(false); }}
          />
          <DarkOutlineButton
            label="Log in"
            className="w-full justify-center py-2.5"
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                <polyline points="10 17 15 12 10 7" />
                <line x1="15" x2="3" y1="12" y2="12" />
              </svg>
            }
            onClick={() => { navigate('/login'); setIsOpen(false); }}
          />
          <DarkOutlineButton
            label="Sign Up"
            className="w-full justify-center py-2.5"
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            }
            onClick={() => { navigate('/onboarding'); setIsOpen(false); }}
          />
        </div>
      )}
    </header>
  );
};

export default Navbar;